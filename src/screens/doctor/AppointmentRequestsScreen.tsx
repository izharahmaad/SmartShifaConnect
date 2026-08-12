// src/screens/doctor/AppointmentRequestsScreen.tsx
import React, {
  useState, useEffect, useMemo, useRef,
} from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, Alert, Animated,
  Easing, TextInput, Dimensions,
  Platform, StatusBar, ScrollView,
} from 'react-native';
import { Ionicons }         from '@expo/vector-icons';
import { LinearGradient }   from 'expo-linear-gradient';
import { useTheme }         from '../../context/ThemeContext';
import { useAuth }          from '../../context/AuthContext';
import { GlassmorphicCard } from '../../components/GlassmorphicCard';
import { db }               from '../../firebase/config';
import {
  collection, query, where,
  onSnapshot, doc, updateDoc, Timestamp,
} from 'firebase/firestore';

// ── Layout ─────────────────────────────────────────
const { width: SW, height: SH } = Dimensions.get('window');
const PAD      = 16;
const GAP      = 12;
const STAT_W   = (SW - PAD * 2 - GAP * 2) / 3;
const IS_IOS   = Platform.OS === 'ios';
const STATUS_H = Platform.OS === 'android'
  ? StatusBar.currentHeight ?? 24 : 50;

// ── Types ──────────────────────────────────────────
type AptStatus = 'pending'|'confirmed'|'cancelled'|'completed';
type FilterTab = 'all'|'pending'|'confirmed';

interface Appointment {
  id:          string;
  patientName: string;
  patientId:   string;
  date:        string;
  time:        string;
  type:        string;
  symptoms?:   string;
  fee:         number;
  status:      AptStatus;
  createdAt:   Date;
  updatedAt?:  Date;
}

const STATUS_META: Record<AptStatus,{color:string; bgColor:string; icon:string; label:string}> = {
  pending:   { color:'#F59E0B', bgColor:'rgba(245,158,11,0.15)', icon:'time-outline',          label:'Pending'   },
  confirmed: { color:'#10B981', bgColor:'rgba(16,185,129,0.15)', icon:'checkmark-circle',      label:'Confirmed' },
  cancelled: { color:'#EF4444', bgColor:'rgba(239,68,68,0.15)',  icon:'close-circle',          label:'Cancelled' },
  completed: { color:'#6366F1', bgColor:'rgba(99,102,241,0.15)', icon:'checkmark-done-circle', label:'Completed' },
};

// ── Animated counter ───────────────────────────────
function useCount(target: number) {
  const [n, setN] = useState(0);
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, {
      toValue: target, duration: 800,
      easing: Easing.out(Easing.exp), useNativeDriver: false,
    }).start();
    const id = a.addListener(({ value }) => setN(Math.round(value)));
    return () => a.removeListener(id);
  }, [target]);
  return n;
}

// ══════════════════════════════════════════════════
// BACK BUTTON
// ══════════════════════════════════════════════════
const BackButton: React.FC<{ navigation: any }> = ({ navigation }) => {
  const sc = useRef(new Animated.Value(1)).current;
  if (!navigation?.canGoBack()) return null;
  return (
    <Animated.View style={{ transform: [{ scale: sc }] }}>
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        onPressIn={() =>
          Animated.spring(sc, { toValue: 0.88, useNativeDriver: true, speed: 50 }).start()
        }
        onPressOut={() =>
          Animated.spring(sc, { toValue: 1, useNativeDriver: true, speed: 20 }).start()
        }
        activeOpacity={1}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={bk.btn}
      >
        <Ionicons name="arrow-back" size={20} color="#FFF" />
      </TouchableOpacity>
    </Animated.View>
  );
};
const bk = StyleSheet.create({
  btn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center', justifyContent: 'center',
  },
});

// ══════════════════════════════════════════════════
// PROFESSIONAL STAT CARD - Clean, no shadows
// ══════════════════════════════════════════════════
const StatChip: React.FC<{
  icon: string; color: string; label: string; value: number;
}> = ({ icon, color, label, value }) => {
  const disp = useCount(value);
  return (
    <View style={[chip.wrap, { borderColor: color + '40' }]}>
      <LinearGradient
        colors={[color + '25', color + '08']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={chip.gradientBg}
      >
        <View style={[chip.iconCircle, { backgroundColor: color + '20' }]}>
          <Ionicons name={icon as any} size={16} color={color} />
        </View>
        <Text style={[chip.val, { color: color }]}>{disp}</Text>
        <Text style={chip.lbl}>{label}</Text>
      </LinearGradient>
    </View>
  );
};
const chip = StyleSheet.create({
  wrap: {
    width: STAT_W, 
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    // ✅ NO SHADOWS - clean flat design
    ...(!IS_IOS ? { elevation: 0 } : {}),
  },
  gradientBg: {
    paddingVertical: 14, 
    alignItems: 'center', 
    gap: 6,
  },
  iconCircle: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 2,
  },
  val: { 
    fontSize: 22, 
    fontWeight: '800', 
    letterSpacing: -0.5,
  },
  lbl: { 
    color: 'rgba(255,255,255,0.85)', 
    fontSize: 11, 
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});

// ══════════════════════════════════════════════════
// FILTER TAB - Clean flat design, no shadows
// ══════════════════════════════════════════════════
const FilterTabBtn: React.FC<{
  label: string; active: boolean;
  onPress: () => void; color: string; colors: any;
}> = ({ label, active, onPress, color, colors }) => (
  <TouchableOpacity
    onPress={onPress}
    style={[
      ft.tab,
      active && { 
        backgroundColor: color,
        borderColor: color,
      },
      !active && { 
        backgroundColor: 'transparent',
        borderWidth: 1,
        borderColor: colors.border,
      }
    ]}
    activeOpacity={0.85}
  >
    <Text style={[
      ft.lbl, 
      { color: active ? '#FFF' : colors.textSecondary }
    ]}>
      {label}
    </Text>
  </TouchableOpacity>
);
const ft = StyleSheet.create({
  tab: { 
    paddingHorizontal: 16, 
    paddingVertical: 8, 
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    // ✅ NO SHADOWS
    ...(!IS_IOS ? { elevation: 0 } : {}),
  },
  lbl: { fontSize: 13, fontWeight: '700' },
});

// ══════════════════════════════════════════════════
// APPOINTMENT CARD - Clean flat design, no shadows
// ══════════════════════════════════════════════════
const AptCard: React.FC<{
  item:       Appointment;
  colors:     any;
  onConfirm:  (id: string) => void;
  onCancel:   (id: string) => void;
  onComplete: (id: string) => void;
}> = ({ item, colors, onConfirm, onCancel, onComplete }) => {
  const [expanded, setExpanded] = useState(false);
  const expandAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim  = useRef(new Animated.Value(1)).current;

  const toggle = () => {
    setExpanded(e => !e);
    Animated.spring(expandAnim, {
      toValue: expanded ? 0 : 1,
      tension: 60, friction: 10, useNativeDriver: false,
    }).start();
  };

  const pressIn  = () =>
    Animated.spring(scaleAnim, { toValue: .98, useNativeDriver: true, speed: 50 }).start();
  const pressOut = () =>
    Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, speed: 20 }).start();

  const meta     = STATUS_META[item.status];
  const initials = item.patientName.split(' ')
    .map(w => w[0]).slice(0, 2).join('').toUpperCase();

  const expandH = expandAnim.interpolate({
    inputRange: [0, 1], outputRange: [0, item.symptoms ? 280 : 220],
  });
  const expandOp = expandAnim.interpolate({
    inputRange: [0, 0.5, 1], outputRange: [0, 0, 1],
  });
  const chevronRot = expandAnim.interpolate({
    inputRange: [0, 1], outputRange: ['0deg', '180deg'],
  });

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }], marginBottom: GAP }}>
      <TouchableOpacity
        onPress={toggle}
        onPressIn={pressIn}
        onPressOut={pressOut}
        activeOpacity={1}
      >
        {/* ✅ FIXED: Wrap GlassmorphicCard in View with border style instead of passing style prop */}
        <View style={[card.outerWrap, { borderColor: colors.border }]}>
          <GlassmorphicCard>
            <View style={card.innerContainer}>
              {/* Status Indicator Strip */}
              <View style={[card.strip, { backgroundColor: meta.color }]} />
              
              <View style={card.content}>
                {/* ── HEADER SECTION ── */}
                <View style={card.header}>
                  {/* Patient Avatar & Info */}
                  <View style={card.patientSection}>
                    <View style={[card.avatar, { backgroundColor: meta.bgColor, borderColor: meta.color + '40' }]}>
                      <Text style={[card.avatarTxt, { color: meta.color }]}>{initials}</Text>
                    </View>
                    <View style={card.patientInfo}>
                      <Text style={[card.patientName, { color: colors.text }]} numberOfLines={1}>
                        {item.patientName}
                      </Text>
                      <View style={card.idRow}>
                        <Ionicons name="person-outline" size={10} color={colors.textTertiary} />
                        <Text style={[card.idText, { color: colors.textTertiary }]}>
                          ID: {item.patientId.slice(0, 8)}...
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Status Badge */}
                  <View style={[card.statusBadge, { backgroundColor: meta.bgColor, borderColor: meta.color + '30' }]}>
                    <View style={[card.statusDot, { backgroundColor: meta.color }]} />
                    <Text style={[card.statusText, { color: meta.color }]}>
                      {meta.label}
                    </Text>
                  </View>
                </View>

                {/* ── APPOINTMENT DETAILS GRID ── */}
                <View style={card.detailsGrid}>
                  <View style={card.detailItem}>
                    <View style={[card.detailIconBox, { backgroundColor: colors.primary + '10' }]}>
                      <Ionicons name="calendar-outline" size={14} color={colors.primary} />
                    </View>
                    <View>
                      <Text style={[card.detailLabel, { color: colors.textTertiary }]}>Date</Text>
                      <Text style={[card.detailValue, { color: colors.text }]}>{item.date}</Text>
                    </View>
                  </View>

                  <View style={card.detailItem}>
                    <View style={[card.detailIconBox, { backgroundColor: colors.primary + '10' }]}>
                      <Ionicons name="time-outline" size={14} color={colors.primary} />
                    </View>
                    <View>
                      <Text style={[card.detailLabel, { color: colors.textTertiary }]}>Time</Text>
                      <Text style={[card.detailValue, { color: colors.text }]}>{item.time}</Text>
                    </View>
                  </View>

                  <View style={card.detailItem}>
                    <View style={[card.detailIconBox, { backgroundColor: colors.primary + '10' }]}>
                      <Ionicons name="medical-outline" size={14} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[card.detailLabel, { color: colors.textTertiary }]}>Type</Text>
                      <Text style={[card.detailValue, { color: colors.text }]} numberOfLines={1}>{item.type}</Text>
                    </View>
                  </View>

                  <View style={card.detailItem}>
                    <View style={[card.detailIconBox, { backgroundColor: colors.primary + '10' }]}>
                      <Ionicons name="cash-outline" size={14} color={colors.primary} />
                    </View>
                    <View>
                      <Text style={[card.detailLabel, { color: colors.textTertiary }]}>Fee</Text>
                      <Text style={[card.detailValue, { color: colors.text, fontWeight: '800' }]}>Rs. {item.fee}</Text>
                    </View>
                  </View>
                </View>

                {/* ── EXPANDABLE SECTION ── */}
                <Animated.View style={[card.expandWrap, { height: expandH, opacity: expandOp }]}>
                  <View style={[card.divider, { backgroundColor: colors.border }]} />
                  
                  {/* Symptoms Section */}
                  <View style={card.symptomsSection}>
                    <View style={card.sectionHeader}>
                      <Ionicons name="document-text-outline" size={14} color={colors.textSecondary} />
                      <Text style={[card.sectionTitle, { color: colors.textSecondary }]}>
                        Symptoms & Notes
                      </Text>
                    </View>
                    <View style={[card.symptomsBox, { backgroundColor: colors.surfaceAlt || colors.surface, borderColor: colors.border }]}>
                      <Text style={[card.symptomsText, { color: colors.text }]}>
                        {item.symptoms || 'No symptoms or notes provided by patient.'}
                      </Text>
                    </View>
                  </View>

                  {/* Timestamps */}
                  <View style={card.timestamps}>
                    <View style={card.timestampItem}>
                      <Ionicons name="create-outline" size={12} color={colors.textTertiary} />
                      <Text style={[card.timestampText, { color: colors.textTertiary }]}>
                        Requested: {item.createdAt.toLocaleDateString()} {item.createdAt.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                      </Text>
                    </View>
                    {item.updatedAt && (
                      <View style={card.timestampItem}>
                        <Ionicons name="refresh-outline" size={12} color={colors.textTertiary} />
                        <Text style={[card.timestampText, { color: colors.textTertiary }]}>
                          Updated: {item.updatedAt.toLocaleDateString()} {item.updatedAt.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Action Buttons */}
                  <View style={card.actions}>
                    {item.status === 'pending' && (
                      <>
                        <TouchableOpacity
                          style={[card.actionBtn, { backgroundColor: '#10B981' }]}
                          onPress={() => onConfirm(item.id)}
                          activeOpacity={0.85}
                        >
                          <Ionicons name="checkmark-circle-outline" size={18} color="#FFF" />
                          <Text style={card.actionBtnText}>Confirm</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[card.actionBtn, { backgroundColor: '#EF4444' }]}
                          onPress={() => onCancel(item.id)}
                          activeOpacity={0.85}
                        >
                          <Ionicons name="close-circle-outline" size={18} color="#FFF" />
                          <Text style={card.actionBtnText}>Decline</Text>
                        </TouchableOpacity>
                      </>
                    )}
                    {item.status === 'confirmed' && (
                      <>
                        <TouchableOpacity
                          style={[card.actionBtn, { backgroundColor: '#6366F1', flex: 1 }]}
                          onPress={() => onComplete(item.id)}
                          activeOpacity={0.85}
                        >
                          <Ionicons name="checkmark-done-circle-outline" size={18} color="#FFF" />
                          <Text style={card.actionBtnText}>Mark Complete</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[card.actionBtn, { backgroundColor: '#EF4444' }]}
                          onPress={() => onCancel(item.id)}
                          activeOpacity={0.85}
                        >
                          <Ionicons name="close-circle-outline" size={18} color="#FFF" />
                          <Text style={card.actionBtnText}>Cancel</Text>
                        </TouchableOpacity>
                      </>
                    )}
                    {item.status === 'completed' && (
                      <View style={[card.completedBadge, { backgroundColor: '#6366F1' + '15', borderColor: '#6366F1' + '30' }]}>
                        <Ionicons name="checkmark-done-circle" size={18} color="#6366F1" />
                        <Text style={[card.completedText, { color: '#6366F1' }]}>Completed</Text>
                      </View>
                    )}
                  </View>
                </Animated.View>

                {/* ── EXPAND HINT ── */}
                <View style={card.expandHint}>
                  <Text style={[card.expandText, { color: colors.textTertiary }]}>
                    {expanded ? 'Tap to collapse' : 'Tap for details & actions'}
                  </Text>
                  <Animated.View style={{ transform: [{ rotate: chevronRot }] }}>
                    <Ionicons name="chevron-down" size={18} color={colors.textTertiary} />
                  </Animated.View>
                </View>
              </View>
            </View>
          </GlassmorphicCard>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const card = StyleSheet.create({
  // ✅ FIXED: Added outer wrapper for border styling
  outerWrap: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    ...(!IS_IOS ? { elevation: 0 } : {}),
  },
  // ✅ FIXED: Inner container for layout
  innerContainer: {
    flexDirection: 'row',
  },
  strip: { 
    width: 4, 
    borderTopLeftRadius: 20, 
    borderBottomLeftRadius: 20,
  },
  content: { 
    flex: 1, 
    padding: 14,
  },
  
  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  patientSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  avatar: { 
    width: 44, 
    height: 44, 
    borderRadius: 22, 
    alignItems: 'center', 
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  avatarTxt: { 
    fontSize: 16, 
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  patientInfo: {
    flex: 1,
  },
  patientName: { 
    fontSize: 16, 
    fontWeight: '700',
    marginBottom: 2,
  },
  idRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  idText: {
    fontSize: 10,
    fontWeight: '500',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },

  // Details Grid
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 10,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: '45%',
    flex: 1,
  },
  detailIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 1,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  detailValue: {
    fontSize: 12,
    fontWeight: '700',
  },

  // Expandable
  expandWrap: {
    overflow: 'hidden',
  },
  divider: {
    height: 1,
    marginVertical: 12,
    opacity: 0.5,
  },

  // Symptoms
  symptomsSection: {
    marginBottom: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  symptomsBox: {
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
  },
  symptomsText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },

  // Timestamps
  timestamps: {
    gap: 4,
    marginBottom: 12,
  },
  timestampItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  timestampText: {
    fontSize: 10,
    fontWeight: '500',
  },

  // Actions
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    flex: 1,
    // ✅ NO SHADOWS
    ...(!IS_IOS ? { elevation: 0 } : {}),
  },
  actionBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
  },
  completedText: {
    fontSize: 13,
    fontWeight: '700',
  },

  // Expand Hint
  expandHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  expandText: {
    fontSize: 11,
    fontWeight: '600',
  },
});

// ══════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════
export const AppointmentRequestsScreen: React.FC<{
  navigation?: any;
}> = ({ navigation }) => {
  const { colors } = useTheme();
  const { user }   = useAuth();

  const [requests, setRequests] = useState<Appointment[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [filter,   setFilter]   = useState<FilterTab>('all');
  const [search,   setSearch]   = useState('');

  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;
  const hScale    = useRef(new Animated.Value(0.95)).current;

  // Entry animation
  useEffect(() => {
    if (!loading) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1, duration: 500,
          easing: Easing.out(Easing.quad), useNativeDriver: true,
        }),
        Animated.spring(slideAnim, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
        Animated.spring(hScale,    { toValue: 1, tension: 60, friction: 9,  useNativeDriver: true }),
      ]).start();
    }
  }, [loading]);

  // ── Real-time Firestore ────────────────────────
  useEffect(() => {
    if (!user?.uid) return;
    const q = query(
      collection(db, 'appointments'),
      where('doctorId', '==', user.uid),
      where('status', 'in', ['pending', 'confirmed'])
    );
    const unsub = onSnapshot(q,
      snap => {
        const list: Appointment[] = snap.docs.map(d => {
          const x = d.data() as any;
          return {
            id:          d.id,
            patientName: x.patientName,
            patientId:   x.patientId,
            date:        x.date,
            time:        x.time,
            type:        x.type,
            symptoms:    x.symptoms,
            fee:         x.fee,
            status:      x.status,
            createdAt:   x.createdAt?.toDate?.() ?? new Date(),
            updatedAt:   x.updatedAt?.toDate?.(),
          };
        });
        list.sort((a, b) => {
          if (a.status !== b.status) return a.status === 'pending' ? -1 : 1;
          return b.createdAt.getTime() - a.createdAt.getTime();
        });
        setRequests(list);
        setLoading(false);
      },
      err => {
        console.error(err);
        setLoading(false);
        Alert.alert('Error', 'Failed to load requests');
      }
    );
    return unsub;
  }, [user?.uid]);

  // ── Stats ──────────────────────────────────────
  const pendingCount   = useMemo(() => requests.filter(r => r.status === 'pending').length,   [requests]);
  const confirmedCount = useMemo(() => requests.filter(r => r.status === 'confirmed').length, [requests]);
  const totalCount     = requests.length;

  // ── Search + Filter ────────────────────────────
  const filtered = useMemo(() => {
    let out = requests;
    if (filter !== 'all') out = out.filter(r => r.status === filter);
    if (search.trim()) {
      const q = search.toLowerCase();
      out = out.filter(r =>
        r.patientName.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q) ||
        r.date.toLowerCase().includes(q)
      );
    }
    return out;
  }, [requests, filter, search]);

  // ── Actions ────────────────────────────────────
  const handleConfirm = async (id: string) => {
    try {
      await updateDoc(doc(db, 'appointments', id), {
        status: 'confirmed', updatedAt: Timestamp.now(),
      });
    } catch { Alert.alert('Error', 'Failed to confirm'); }
  };

  const handleCancel = (id: string) => {
    Alert.alert('Cancel Appointment', 'Are you sure?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes', style: 'destructive',
        onPress: async () => {
          try {
            await updateDoc(doc(db, 'appointments', id), {
              status: 'cancelled', updatedAt: Timestamp.now(),
            });
          } catch { Alert.alert('Error', 'Failed to cancel'); }
        },
      },
    ]);
  };

  const handleComplete = (id: string) => {
    Alert.alert('Mark as Completed', 'Mark this appointment as completed?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes',
        onPress: async () => {
          try {
            await updateDoc(doc(db, 'appointments', id), {
              status: 'completed', updatedAt: Timestamp.now(),
            });
          } catch { Alert.alert('Error', 'Failed to mark complete'); }
        },
      },
    ]);
  };

  const capColor =
    pendingCount > 10 ? '#F87171' :
    pendingCount > 5  ? '#FBBF24' : '#4ADE80';

  return (
    <View style={[S.container, { backgroundColor: colors.background }]}>

      {/* ════════ GRADIENT HEADER ════════ */}
      <Animated.View style={{ transform: [{ scale: hScale }] }}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark ?? colors.primary + 'DD', colors.primary + 'BB']}
          start={{ x: 0, y: 0 }} 
          end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          {/* Decorative circles */}
          <View style={S.decorCircle1} pointerEvents="none" />
          <View style={S.decorCircle2} pointerEvents="none" />

          {/* Header Row */}
          <View style={S.hR1}>
            <BackButton navigation={navigation} />
            <View style={{ flex: 1 }}>
              <Text style={S.hTitle}>Appointment Requests</Text>
              <Text style={S.hSub}>Manage patient bookings in real-time</Text>
            </View>
            <View style={S.hIconCircle}>
              <Ionicons name="notifications-outline" size={22} color="#FFF" />
              {pendingCount > 0 && (
                <View style={S.hBadge}>
                  <Text style={S.hBadgeTxt}>
                    {pendingCount > 9 ? '9+' : pendingCount}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Stats Row - Professional Clean Design */}
          <View style={S.hStatsRow}>
            <StatChip icon="time-outline"    color="#F59E0B" label="Pending"   value={pendingCount}   />
            <StatChip icon="checkmark-circle" color="#10B981" label="Confirmed" value={confirmedCount} />
            <StatChip icon="calendar-outline" color="#6366F1" label="Total"     value={totalCount}     />
          </View>

          {/* Progress Indicator */}
          <View style={S.progressSection}>
            <View style={S.progressBarBg}>
              <View style={[
                S.progressBarFill, 
                { 
                  width: totalCount ? `${Math.round((pendingCount / totalCount) * 100)}%` : '0%',
                  backgroundColor: capColor,
                }
              ]} />
            </View>
            <View style={S.progressLabels}>
              <Text style={S.progressText}>
                {totalCount ? `${Math.round((pendingCount / totalCount) * 100)}%` : '0%'} pending review
              </Text>
              <Text style={S.progressCount}>
                {pendingCount} of {totalCount}
              </Text>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ════════ SEARCH + FILTERS ════════ */}
      <Animated.View style={[
        S.controlsWrap,
        { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
      ]}>
        <View style={[S.searchContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={S.searchIconBox}>
            <Ionicons name="search" size={18} color={colors.primary} />
          </View>
          <TextInput
            style={[S.searchInput, { color: colors.text }]}
            placeholder="Search by patient name, type, or date..."
            placeholderTextColor={colors.textTertiary}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity 
              onPress={() => setSearch('')}
              style={S.clearBtn}
            >
              <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={S.filterScroll}
        >
          {([
            { key: 'all',       label: 'All',             count: totalCount,       color: '#6366F1' },
            { key: 'pending',   label: 'Pending',         count: pendingCount,     color: '#F59E0B' },
            { key: 'confirmed', label: 'Confirmed',       count: confirmedCount,   color: '#10B981' },
          ] as { key: FilterTab; label: string; count: number; color: string }[]).map(tab => (
            <FilterTabBtn
              key={tab.key}
              label={`${tab.label} (${tab.count})`}
              active={filter === tab.key}
              onPress={() => setFilter(tab.key)}
              color={tab.color}
              colors={colors}
            />
          ))}
        </ScrollView>
      </Animated.View>

      {/* ════════ LIST ════════ */}
      {loading ? (
        <View style={S.loader}>
          <View style={[S.loaderCircle, { borderColor: colors.primary }]}>
            <Ionicons name="calendar" size={32} color={colors.primary} />
          </View>
          <Text style={[S.loaderTxt, { color: colors.textSecondary }]}>
            Loading appointment requests...
          </Text>
        </View>
      ) : (
        <Animated.View style={[
          { flex: 1 },
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
        ]}>
          <FlatList
            data={filtered}
            keyExtractor={item => item.id}
            contentContainerStyle={S.list}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <AptCard
                item={item}
                colors={colors}
                onConfirm={handleConfirm}
                onCancel={handleCancel}
                onComplete={handleComplete}
              />
            )}
            ListEmptyComponent={
              <View style={S.empty}>
                <View style={[S.emptyIcon, { backgroundColor: colors.primary + '10' }]}>
                  <Ionicons
                    name={search ? 'search' : 'checkmark-done-circle'}
                    size={48}
                    color={colors.primary}
                  />
                </View>
                <Text style={[S.emptyTitle, { color: colors.text }]}>
                  {search ? 'No matching results' : 'No active requests'}
                </Text>
                <Text style={[S.emptySub, { color: colors.textSecondary }]}>
                  {search
                    ? `Try adjusting your search for "${search}"`
                    : 'All appointments have been handled. Great job!'}
                </Text>
                {search && (
                  <TouchableOpacity 
                    style={[S.clearSearchBtn, { backgroundColor: colors.primary }]}
                    onPress={() => setSearch('')}
                  >
                    <Text style={S.clearSearchText}>Clear Search</Text>
                  </TouchableOpacity>
                )}
              </View>
            }
          />
        </Animated.View>
      )}
    </View>
  );
};

// ══════════════════════════════════════════════════
// STYLES - Clean flat design, no messy shadows
// ══════════════════════════════════════════════════
const S = StyleSheet.create({
  container: { 
    flex: 1,
  },

  // Header
  hdr: {
    paddingTop: STATUS_H + 12, 
    paddingHorizontal: PAD,
    paddingBottom: PAD + 8,
    borderBottomLeftRadius: 28, 
    borderBottomRightRadius: 28,
    overflow: 'hidden',
    // ✅ NO SHADOWS on header
    ...(!IS_IOS ? { elevation: 0 } : {}),
  },
  decorCircle1: {
    position: 'absolute', 
    width: 250, 
    height: 250, 
    borderRadius: 125,
    backgroundColor: 'rgba(255,255,255,0.04)', 
    top: -100, 
    right: -80,
  },
  decorCircle2: {
    position: 'absolute', 
    width: 150, 
    height: 150, 
    borderRadius: 75,
    backgroundColor: 'rgba(255,255,255,0.06)', 
    bottom: -40, 
    left: -40,
  },
  hR1: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 12,
  },
  hTitle: { 
    color: '#FFF', 
    fontSize: 22, 
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  hSub: { 
    color: 'rgba(255,255,255,0.75)', 
    fontSize: 13, 
    marginTop: 4,
    fontWeight: '500',
  },
  hIconCircle: {
    width: 44, 
    height: 44, 
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1.5, 
    borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center', 
    justifyContent: 'center',
    position: 'relative',
  },
  hBadge: {
    position: 'absolute', 
    top: -4, 
    right: -4,
    minWidth: 20, 
    height: 20, 
    borderRadius: 10,
    backgroundColor: '#EF4444', 
    alignItems: 'center',
    justifyContent: 'center', 
    borderWidth: 2.5,
    borderColor: '#FFF', 
    paddingHorizontal: 4,
  },
  hBadgeTxt: { 
    color: '#FFF', 
    fontSize: 10, 
    fontWeight: '800',
  },
  hStatsRow: { 
    flexDirection: 'row', 
    gap: GAP, 
    marginTop: 20,
  },
  
  // Progress Section
  progressSection: {
    marginTop: 16,
  },
  progressBarBg: {
    height: 4, 
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
    overflow: 'hidden',
  },
  progressBarFill: { 
    height: 4, 
    borderRadius: 2,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  progressText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    fontWeight: '600',
  },
  progressCount: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    fontWeight: '700',
  },

  // Controls
  controlsWrap: { 
    paddingHorizontal: PAD, 
    paddingTop: PAD, 
    gap: 12,
  },
  searchContainer: {
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 10,
    paddingHorizontal: 12, 
    paddingVertical: 12, 
    borderRadius: 14,
    borderWidth: 1,
    // ✅ NO SHADOWS
    ...(!IS_IOS ? { elevation: 0 } : {}),
  },
  searchIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.03)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInput: { 
    flex: 1, 
    fontSize: 15, 
    padding: 0,
    fontWeight: '500',
  },
  clearBtn: {
    padding: 4,
  },
  filterScroll: {
    paddingRight: PAD,
    gap: 8,
  },

  // List
  list: { 
    paddingHorizontal: PAD, 
    paddingTop: 16, 
    paddingBottom: 100,
  },

  // Loader
  loader: { 
    flex: 1, 
    alignItems: 'center', 
    justifyContent: 'center', 
    gap: 16,
  },
  loaderCircle: { 
    width: 72, 
    height: 72, 
    borderRadius: 36, 
    borderWidth: 2, 
    alignItems: 'center', 
    justifyContent: 'center',
    borderStyle: 'dashed',
  },
  loaderTxt: { 
    fontSize: 15,
    fontWeight: '500',
  },

  // Empty State
  empty: { 
    alignItems: 'center', 
    justifyContent: 'center', 
    paddingTop: 80, 
    gap: 16,
  },
  emptyIcon: { 
    width: 90, 
    height: 90, 
    borderRadius: 45, 
    alignItems: 'center', 
    justifyContent: 'center',
  },
  emptyTitle: { 
    fontSize: 18, 
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  emptySub: { 
    fontSize: 14, 
    textAlign: 'center', 
    paddingHorizontal: 40,
    lineHeight: 20,
    fontWeight: '500',
  },
  clearSearchBtn: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    // ✅ NO SHADOWS
    ...(!IS_IOS ? { elevation: 0 } : {}),
  },
  clearSearchText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
});