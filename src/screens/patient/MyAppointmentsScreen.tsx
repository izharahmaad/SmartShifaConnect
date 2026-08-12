// src/screens/patient/MyAppointmentsScreen.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, Animated, Platform,
  StatusBar, Dimensions, Easing, Alert,
  RefreshControl,
} from 'react-native';
import { LinearGradient }   from 'expo-linear-gradient';
import { Ionicons }         from '@expo/vector-icons';
import { useTheme }         from '../../context/ThemeContext';
import { useAuth }          from '../../context/AuthContext';
import { db }               from '../../firebase/config';
import {
  collection, query, where,
  onSnapshot, updateDoc, doc, limit,
} from 'firebase/firestore';

const { width: SW, height: SH } = Dimensions.get('window');
const IS_IOS   = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

// ══════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════
type TabType = 'upcoming' | 'completed' | 'cancelled';

interface AppointmentRaw {
  doctorName?:  string;
  doctorId?:    string;
  patientId?:   string;
  specialty?:   string;
  date?:        string;
  displayDate?: string;
  time?:        string;
  status?:      string;
  type?:        string;
  fee?:         number;
  symptoms?:    string;
  rated?:       boolean;
  createdAt?:   any;
}
interface Appointment extends AppointmentRaw {
  id:          string;
  _doctorName: string;
  _specialty:  string;
  _date:       string;
  _time:       string;
  _status:     string;
  _type:       string;
  _fee:        number;
}

// ══════════════════════════════════════════════════
// RESOLVER
// ══════════════════════════════════════════════════
function resolveAppt(id: string, raw: AppointmentRaw): Appointment {
  const _status = String(raw?.status || 'pending').toLowerCase().trim();
  return {
    id, ...raw,
    _doctorName: String(raw?.doctorName  || 'Doctor'),
    _specialty:  String(raw?.specialty   || 'General'),
    _date:       String(raw?.displayDate || raw?.date || '—'),
    _time:       String(raw?.time        || '—'),
    _status,
    _type:       String(raw?.type        || 'In-Person'),
    _fee:        Number(raw?.fee         || 0),
  };
}

const safeLocale = (n: any) => Number(n || 0).toLocaleString();

// ══════════════════════════════════════════════════
// STATUS CONFIG
// ══════════════════════════════════════════════════
const STATUS_CFG: Record<string, {
  color: string; bg: string; icon: string; label: string; gradient: [string, string];
}> = {
  upcoming:  { color: '#6366F1', bg: '#6366F118', icon: 'time',                 label: 'Upcoming',  gradient: ['#6366F1', '#4F46E5'] },
  pending:   { color: '#F59E0B', bg: '#F59E0B18', icon: 'hourglass-outline',    label: 'Pending',   gradient: ['#F59E0B', '#D97706'] },
  confirmed: { color: '#10B981', bg: '#10B98118', icon: 'checkmark-circle',     label: 'Confirmed', gradient: ['#10B981', '#059669'] },
  completed: { color: '#06B6D4', bg: '#06B6D418', icon: 'checkmark-done-circle',label: 'Completed', gradient: ['#06B6D4', '#0891B2'] },
  cancelled: { color: '#EF4444', bg: '#EF444418', icon: 'close-circle',         label: 'Cancelled', gradient: ['#EF4444', '#DC2626'] },
};

function getCfg(status: string) {
  return STATUS_CFG[status] ?? STATUS_CFG.pending;
}

const TABS: Array<{ key: TabType; label: string; icon: string }> = [
  { key: 'upcoming',  label: 'Upcoming',  icon: 'time-outline'          },
  { key: 'completed', label: 'Completed', icon: 'checkmark-done-circle' },
  { key: 'cancelled', label: 'Cancelled', icon: 'close-circle-outline'  },
];

function matchesTab(appt: Appointment, tab: TabType): boolean {
  const s = appt._status;
  if (tab === 'upcoming')  return s === 'upcoming' || s === 'pending' || s === 'confirmed';
  if (tab === 'completed') return s === 'completed';
  if (tab === 'cancelled') return s === 'cancelled';
  return false;
}

// ══════════════════════════════════════════════════
// SKELETON
// ══════════════════════════════════════════════════
const Skeleton: React.FC<{ colors: any }> = ({ colors }) => {
  const pulse = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1,   duration: 750, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0.4, duration: 750, useNativeDriver: true }),
    ])).start();
  }, []);
  return (
    <Animated.View style={{ opacity: pulse, flex: 1, backgroundColor: colors.background }}>
      <View style={[SK.hdr, { backgroundColor: colors.primary }]} />
      <View style={{ padding: 16, gap: 14 }}>
        <View style={[SK.tabs, { backgroundColor: colors.surface }]} />
        {[1, 2, 3].map(i => (
          <View key={i} style={[SK.card, { backgroundColor: colors.surface }]} />
        ))}
      </View>
    </Animated.View>
  );
};
const SK = StyleSheet.create({
  hdr:  { height: STATUS_H + 130, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  tabs: { height: 48, borderRadius: 16 },
  card: { height: 180, borderRadius: 22 },
});

// ══════════════════════════════════════════════════
// TYPE ICON
// ══════════════════════════════════════════════════
function typeIcon(type: string): string {
  const t = String(type || '').toLowerCase();
  if (t.includes('video')) return 'videocam';
  if (t.includes('chat'))  return 'chatbubble-ellipses';
  return 'person';
}

// ══════════════════════════════════════════════════
// APPOINTMENT CARD - ✅ FIXED: Added onRate prop
// ══════════════════════════════════════════════════
const AppointmentCard: React.FC<{
  appt:         Appointment;
  colors:       any;
  index:        number;
  onCancel:     () => void;
  onReschedule: () => void;
  onView:       () => void;
  onRate:       () => void;  // ✅ ADDED
}> = ({ appt, colors, index, onCancel, onReschedule, onView, onRate }) => {
  const fadeA  = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(28)).current;
  const cfg    = getCfg(appt._status);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA, {
        toValue: 1, duration: 370,
        delay: Math.min(index * 70, 400),
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(slideA, {
        toValue: 0, tension: 55, friction: 10,
        delay: Math.min(index * 70, 400),
        useNativeDriver: true,
      } as any),
    ]).start();
  }, []);

  const initials = (appt._doctorName || 'DR')
    .split(' ').slice(0, 2)
    .map((w: string) => (w && w[0] ? w[0].toUpperCase() : ''))
    .join('') || 'DR';

  const isUpcoming =
    appt._status === 'upcoming' ||
    appt._status === 'pending'  ||
    appt._status === 'confirmed';

  const isCompleted = appt._status === 'completed';
  const canRate     = isCompleted && !appt.rated;

  return (
    <Animated.View style={[C.wrap, { opacity: fadeA, transform: [{ translateY: slideA }] }]}>
      <TouchableOpacity onPress={onView} activeOpacity={0.92}>
        <View style={C.card}>

          {/* ── LEFT GRADIENT PANEL ── */}
          <LinearGradient
            colors={cfg.gradient}
            start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }}
            style={C.left}
          >
            <View style={C.leftGlow} />

            <View style={[C.statusBadge, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
              <Ionicons name={cfg.icon as any} size={9} color="#FFF" />
              <Text style={C.statusTxt}>{cfg.label.toUpperCase()}</Text>
            </View>

            <View style={C.avatarRing}>
              <View style={C.avatar}>
                <Text style={C.avatarTxt}>{initials}</Text>
              </View>
            </View>

            <Text style={C.docName} numberOfLines={2}>{appt._doctorName}</Text>

            <View style={C.specPill}>
              <Ionicons name="medical" size={8} color="rgba(255,255,255,0.85)" />
              <Text style={C.specTxt} numberOfLines={1}>{appt._specialty}</Text>
            </View>

            <View style={C.typePill}>
              <Ionicons name={typeIcon(appt._type) as any} size={9} color="rgba(255,255,255,0.8)" />
              <Text style={C.typeTxt} numberOfLines={1}>{appt._type}</Text>
            </View>

            {/* Rated badge */}
            {isCompleted && appt.rated && (
              <View style={[C.ratedBadge, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
                <Ionicons name="star" size={9} color="#FCD34D" />
                <Text style={C.ratedTxt}>Rated</Text>
              </View>
            )}
          </LinearGradient>

          {/* ── RIGHT PANEL ── */}
          <View style={[C.right, { backgroundColor: colors.card ?? colors.surface }]}>
            <Text style={[C.sectionLbl, { color: colors.textTertiary }]}>APPOINTMENT</Text>

            {/* Date */}
            <View style={C.detailRow}>
              <View style={[C.detailIcon, { backgroundColor: '#6366F118' }]}>
                <Ionicons name="calendar-outline" size={12} color="#6366F1" />
              </View>
              <View>
                <Text style={[C.detailLbl, { color: colors.textTertiary }]}>DATE</Text>
                <Text style={[C.detailVal, { color: colors.text }]}>{appt._date}</Text>
              </View>
            </View>

            {/* Time */}
            <View style={C.detailRow}>
              <View style={[C.detailIcon, { backgroundColor: '#10B98118' }]}>
                <Ionicons name="time-outline" size={12} color="#10B981" />
              </View>
              <View>
                <Text style={[C.detailLbl, { color: colors.textTertiary }]}>TIME</Text>
                <Text style={[C.detailVal, { color: colors.text }]}>{appt._time}</Text>
              </View>
            </View>

            {/* Fee */}
            <View style={C.detailRow}>
              <View style={[C.detailIcon, { backgroundColor: '#F59E0B18' }]}>
                <Ionicons name="cash-outline" size={12} color="#F59E0B" />
              </View>
              <View>
                <Text style={[C.detailLbl, { color: colors.textTertiary }]}>FEE</Text>
                <Text style={[C.detailVal, { color: colors.text }]}>
                  Rs.{safeLocale(appt._fee)}
                </Text>
              </View>
            </View>

            {/* Symptoms preview */}
            {!!appt.symptoms && (
              <View style={C.detailRow}>
                <View style={[C.detailIcon, { backgroundColor: '#8B5CF618' }]}>
                  <Ionicons name="document-text-outline" size={12} color="#8B5CF6" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[C.detailLbl, { color: colors.textTertiary }]}>SYMPTOMS</Text>
                  <Text style={[C.detailVal, { color: colors.text }]} numberOfLines={1}>
                    {String(appt.symptoms)}
                  </Text>
                </View>
              </View>
            )}

            <View style={[C.divider, { backgroundColor: colors.border }]} />

            {/* Actions */}
            <View style={C.actions}>
              {isUpcoming ? (
                <>
                  <TouchableOpacity
                    style={[C.btn, { backgroundColor: '#EF444414', borderColor: '#EF444440' }]}
                    onPress={onCancel}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="close-circle" size={12} color="#EF4444" />
                    <Text style={[C.btnTxt, { color: '#EF4444' }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[C.btn, {
                      backgroundColor: colors.primary + '14',
                      borderColor:     colors.primary + '40',
                    }]}
                    onPress={onReschedule}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="refresh-circle" size={12} color={colors.primary} />
                    <Text style={[C.btnTxt, { color: colors.primary }]}>Reschedule</Text>
                  </TouchableOpacity>
                </>
              ) : isCompleted && canRate ? (
                <>
                  {/* ✅ FIXED: Use onRate instead of onView */}
                  <TouchableOpacity
                    style={[C.btn, { backgroundColor: '#F59E0B14', borderColor: '#F59E0B40' }]}
                    onPress={onRate}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="star-outline" size={12} color="#F59E0B" />
                    <Text style={[C.btnTxt, { color: '#F59E0B' }]}>Rate</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[C.btn, { backgroundColor: '#06B6D414', borderColor: '#06B6D440' }]}
                    onPress={onView}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="eye-outline" size={12} color="#06B6D4" />
                    <Text style={[C.btnTxt, { color: '#06B6D4' }]}>Details</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity
                  style={[C.btn, {
                    backgroundColor: '#06B6D414',
                    borderColor: '#06B6D440',
                    flex: 1,
                  }]}
                  onPress={onView}
                  activeOpacity={0.8}
                >
                  <Ionicons name="eye-outline" size={12} color="#06B6D4" />
                  <Text style={[C.btnTxt, { color: '#06B6D4' }]}>View Details</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const C = StyleSheet.create({
  wrap: { marginBottom: 14 },
  card: { flexDirection: 'row', borderRadius: 22, overflow: 'hidden' },
  left: {
    width: SW * 0.36, paddingVertical: 14, paddingHorizontal: 12,
    alignItems: 'center', gap: 7, overflow: 'hidden', position: 'relative',
  },
  leftGlow:   { position: 'absolute', width: 90, height: 90, borderRadius: 45, backgroundColor: 'rgba(255,255,255,0.1)', top: -20, right: -20 },
  statusBadge:{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, alignSelf: 'flex-start' },
  statusTxt:  { color: '#FFF', fontSize: 7, fontWeight: '900', letterSpacing: 0.5 },
  avatarRing: { width: 56, height: 56, borderRadius: 18, borderWidth: 2, borderColor: 'rgba(255,255,255,0.45)', padding: 3, marginTop: 2 },
  avatar:     { flex: 1, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  avatarTxt:  { color: '#FFF', fontSize: 16, fontWeight: '900' },
  docName:    { color: '#FFF', fontSize: 11, fontWeight: '800', textAlign: 'center', lineHeight: 15 },
  specPill:   { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: 'rgba(255,255,255,0.17)', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, maxWidth: '100%' },
  specTxt:    { color: 'rgba(255,255,255,0.9)', fontSize: 8, fontWeight: '700' },
  typePill:   { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, maxWidth: '100%' },
  typeTxt:    { color: 'rgba(255,255,255,0.75)', fontSize: 8, fontWeight: '600' },
  ratedBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  ratedTxt:   { color: '#FCD34D', fontSize: 8, fontWeight: '700' },
  right:      { flex: 1, padding: 12, justifyContent: 'space-between', gap: 8 },
  sectionLbl: { fontSize: 8, fontWeight: '900', letterSpacing: 1.2 },
  detailRow:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailIcon: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  detailLbl:  { fontSize: 8, fontWeight: '700', letterSpacing: 0.4, marginBottom: 1 },
  detailVal:  { fontSize: 12, fontWeight: '800' },
  divider:    { height: StyleSheet.hairlineWidth },
  actions:    { flexDirection: 'row', gap: 6 },
  btn:        { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 7, borderRadius: 10, borderWidth: 1.2 },
  btnTxt:     { fontSize: 10, fontWeight: '800' },
});

// ══════════════════════════════════════════════════
// EMPTY STATE
// ══════════════════════════════════════════════════
const EmptyView: React.FC<{
  tab: TabType; colors: any; onBook: () => void;
}> = ({ tab, colors, onBook }) => {
  const cfg = {
    upcoming:  { icon: 'calendar-outline',     title: 'No upcoming appointments',  sub: 'Book a doctor to get started'         },
    completed: { icon: 'checkmark-done-circle', title: 'No completed appointments', sub: 'Your completed visits will appear here'},
    cancelled: { icon: 'close-circle-outline',  title: 'No cancelled appointments', sub: "You haven't cancelled any appointments"},
  }[tab];
  return (
    <View style={EV.wrap}>
      <LinearGradient
        colors={[colors.primary + '20', colors.primary + '06']}
        style={EV.iconWrap}
      >
        <Ionicons name={cfg.icon as any} size={46} color={colors.primary} />
      </LinearGradient>
      <Text style={[EV.title, { color: colors.text }]}>{cfg.title}</Text>
      <Text style={[EV.sub,   { color: colors.textSecondary }]}>{cfg.sub}</Text>
      {tab === 'upcoming' && (
        <TouchableOpacity
          style={[EV.btn, { backgroundColor: colors.primary }]}
          onPress={onBook}
          activeOpacity={0.88}
        >
          <Ionicons name="add-circle-outline" size={16} color="#FFF" />
          <Text style={EV.btnTxt}>Book Appointment</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};
const EV = StyleSheet.create({
  wrap:    { alignItems: 'center', paddingTop: SH * 0.1, gap: 12, paddingHorizontal: 40 },
  iconWrap:{ width: 100, height: 100, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  title:   { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  sub:     { fontSize: 13, textAlign: 'center', lineHeight: 20 },
  btn:     { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 16, marginTop: 6 },
  btnTxt:  { color: '#FFF', fontSize: 14, fontWeight: '900' },
});

// ══════════════════════════════════════════════════
// MAIN SCREEN - ✅ FIXED: Added handleRate function
// ══════════════════════════════════════════════════
export const MyAppointmentsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme() as any;
  const { user }   = useAuth()  as any;

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [activeTab,    setActiveTab]    = useState<TabType>('upcoming');
  const [loading,      setLoading]      = useState(true);
  const [refreshing,   setRefreshing]   = useState(false);

  const fadeA  = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(20)).current;
  const hScale = useRef(new Animated.Value(0.97)).current;
  const pulseA = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(pulseA, { toValue: 1.7, duration: 900, useNativeDriver: true }),
      Animated.timing(pulseA, { toValue: 1,   duration: 900, useNativeDriver: true }),
    ])).start();
  }, []);

  useEffect(() => {
    if (!loading) {
      Animated.parallel([
        Animated.timing(fadeA,  { toValue: 1, duration: 400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(slideA, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
        Animated.spring(hScale, { toValue: 1, tension: 60, friction: 9,  useNativeDriver: true }),
      ]).start();
    }
  }, [loading]);

  const switchTab = (tab: TabType) => {
    setActiveTab(tab);
    slideA.setValue(12);
    fadeA.setValue(0.4);
    Animated.parallel([
      Animated.timing(fadeA,  { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(slideA, { toValue: 0, tension: 70, friction: 11, useNativeDriver: true }),
    ]).start();
  };

  // Real-time listener
  useEffect(() => {
    if (!user?.uid) return;
    const unsub = onSnapshot(
      query(
        collection(db, 'appointments'),
        where('patientId', '==', user.uid),
        limit(50),
      ),
      snap => {
        const list = snap.docs.map(d => resolveAppt(d.id, d.data() as AppointmentRaw));
        list.sort((a, b) => {
          const ta = (a as any).createdAt?.toDate?.()?.getTime?.() ?? 0;
          const tb = (b as any).createdAt?.toDate?.()?.getTime?.() ?? 0;
          return tb - ta;
        });
        setAppointments(list);
        setLoading(false);
        setRefreshing(false);
      },
      err => {
        console.warn('MyAppointments:', err.message);
        setLoading(false);
        setRefreshing(false);
      }
    );
    return unsub;
  }, [user?.uid]);

  const handleCancel = useCallback((appt: Appointment) => {
    Alert.alert(
      'Cancel Appointment',
      `Cancel appointment with ${appt._doctorName} on ${appt._date} at ${appt._time}?`,
      [
        { text: 'Keep It', style: 'cancel' },
        {
          text: 'Cancel Appointment', style: 'destructive',
          onPress: async () => {
            try {
              await updateDoc(doc(db, 'appointments', appt.id), { status: 'cancelled' });
            } catch (e: any) {
              Alert.alert('Error', String(e?.message ?? 'Failed to cancel'));
            }
          },
        },
      ]
    );
  }, []);

  const handleReschedule = useCallback((appt: Appointment) => {
    navigation.navigate('BookAppointment', {
      doctor: {
        id:         String(appt.doctorId   ?? ''),
        _name:      appt._doctorName,
        _specialty: appt._specialty,
        _fee:       appt._fee,
      },
    });
  }, [navigation]);

  // ✅ ADDED: Handle rate navigation - passes complete doctor object and appointment context
  const handleRate = useCallback((appt: Appointment) => {
    navigation.navigate('DoctorDetail', {
      doctorId: appt.doctorId,
      doctor: {
        id: appt.doctorId,
        _name: appt._doctorName,
        _specialty: appt._specialty,
        _fee: appt._fee,
      },
      mode: 'rate',              // Flag to open rating modal
      appointmentId: appt.id,    // Required by security rules
    });
  }, [navigation]);

  // ✅ typed counts — no 'pending' key issue
  const counts: Record<TabType, number> = {
    upcoming:  appointments.filter(a => matchesTab(a, 'upcoming')).length,
    completed: appointments.filter(a => matchesTab(a, 'completed')).length,
    cancelled: appointments.filter(a => matchesTab(a, 'cancelled')).length,
  };

  const filtered = appointments.filter(a => matchesTab(a, activeTab));

  if (loading) return <Skeleton colors={colors} />;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>

      {/* ══ HEADER ══ */}
      <Animated.View style={{ transform: [{ scale: hScale }] }}>
        <LinearGradient
          colors={[colors.primary ?? '#6366F1', (colors.primaryDark ?? colors.primary ?? '#6366F1') + 'BB']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.glow1} pointerEvents="none" />
          <View style={S.glow2} pointerEvents="none" />

          <View style={S.hRow}>
            <View style={{ flex: 1 }}>
              <View style={S.liveBadge}>
                <Animated.View style={[S.liveDot, { transform: [{ scale: pulseA }] }]} />
                <Text style={S.liveTxt}>Live Updates</Text>
              </View>
              <Text style={S.hTitle}>My Appointments</Text>
              <Text style={S.hSub}>{appointments.length} total appointment{appointments.length !== 1 ? 's' : ''}</Text>
            </View>
            <TouchableOpacity
              style={S.circBtn}
              onPress={() => navigation.navigate('SearchDoctor')}
            >
              <Ionicons name="add" size={22} color="#FFF" />
            </TouchableOpacity>
          </View>

          <View style={S.statsRow}>
            {[
              { label: 'Upcoming',  val: counts.upcoming,  color: '#A5B4FC' },
              { label: 'Completed', val: counts.completed, color: '#6EE7B7' },
              { label: 'Cancelled', val: counts.cancelled, color: '#FCA5A5' },
            ].map((s, i) => (
              <View key={i} style={[S.statChip, { backgroundColor: 'rgba(255,255,255,0.13)' }]}>
                <Text style={[S.statVal, { color: s.color }]}>{s.val}</Text>
                <Text style={S.statLbl}>{s.label}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ══ TABS ══ */}
      <View style={[S.tabBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        {TABS.map(tab => {
          const active = activeTab === tab.key;
          // ✅ getCfg uses tab.key directly — all valid STATUS_CFG keys
          const cfg    = getCfg(tab.key);
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => switchTab(tab.key)}
              activeOpacity={0.8}
              style={[S.tabItem, {
                backgroundColor:   active ? cfg.color + '18' : 'transparent',
                borderBottomColor: active ? cfg.color        : 'transparent',
              }]}
            >
              <Ionicons
                name={tab.icon as any}
                size={14}
                color={active ? cfg.color : colors.textTertiary}
              />
              <Text style={[S.tabTxt, {
                color:      active ? cfg.color : colors.textSecondary,
                fontWeight: active ? '800'     : '600',
              }]}>
                {tab.label}
              </Text>
              {/* ✅ counts[tab.key] is now always valid */}
              {counts[tab.key] > 0 && (
                <View style={[S.tabBubble, {
                  backgroundColor: active ? cfg.color : colors.border,
                }]}>
                  <Text style={S.tabBubbleTxt}>{counts[tab.key]}</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ══ LIST ══ */}
      <Animated.View style={[S.listWrap, { opacity: fadeA, transform: [{ translateY: slideA }] }]}>
        <FlatList
          data={filtered}
          keyExtractor={item => item.id}
          contentContainerStyle={[S.list, { paddingBottom: 100 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => setRefreshing(true)}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          renderItem={({ item, index }) => (
            <AppointmentCard
              appt={item}
              colors={colors}
              index={index}
              onCancel={()      => handleCancel(item)}
              onReschedule={()  => handleReschedule(item)}
              onView={()        => {
                navigation.navigate('AppointmentDetail', { appointment: item });
              }}
              onRate={()        => handleRate(item)}  // ✅ ADDED
            />
          )}
          ListEmptyComponent={
            <EmptyView
              tab={activeTab}
              colors={colors}
              onBook={() => navigation.navigate('SearchDoctor')}
            />
          }
        />
      </Animated.View>
    </View>
  );
};

// ══════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════
const S = StyleSheet.create({
  root: { flex: 1 },
  hdr: {
    paddingTop: STATUS_H + 12, paddingHorizontal: 18,
    paddingBottom: 22, borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32, overflow: 'hidden', gap: 16,
  },
  glow1: { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.07)', top: -70,  right: -50 },
  glow2: { position: 'absolute', width: 130, height: 130, borderRadius: 65,  backgroundColor: 'rgba(255,255,255,0.04)', bottom: -30, left: -40 },

  hRow:     { flexDirection: 'row', alignItems: 'flex-start' },
  liveBadge:{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  liveDot:  { width: 7, height: 7, borderRadius: 4, backgroundColor: '#4ADE80' },
  liveTxt:  { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '600' },
  hTitle:   { color: '#FFF', fontSize: 24, fontWeight: '900', letterSpacing: -0.4 },
  hSub:     { color: 'rgba(255,255,255,0.65)', fontSize: 12, marginTop: 3 },
  circBtn:  { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.28)', alignItems: 'center', justifyContent: 'center' },

  statsRow: { flexDirection: 'row', gap: 10 },
  statChip: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 14 },
  statVal:  { fontSize: 20, fontWeight: '900' },
  statLbl:  { color: 'rgba(255,255,255,0.6)', fontSize: 9, fontWeight: '600' },

  tabBar:   { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  tabItem:  { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 12, borderBottomWidth: 2.5 },
  tabTxt:   { fontSize: 12 },
  tabBubble:   { minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  tabBubbleTxt:{ color: '#FFF', fontSize: 9, fontWeight: '800' },

  listWrap: { flex: 1 },
  list:     { padding: 16 },
});