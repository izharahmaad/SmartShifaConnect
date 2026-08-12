// src/screens/admin/ManageDoctorsScreen.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, Animated, TextInput,
  Platform, StatusBar, Alert, Dimensions,
  Easing, RefreshControl,
} from 'react-native';
import { Ionicons }         from '@expo/vector-icons';
import { LinearGradient }   from 'expo-linear-gradient';
import { useTheme }         from '../../context/ThemeContext';
import { GlassmorphicCard } from '../../components/GlassmorphicCard';
import { db }               from '../../firebase/config';
import {
  collection, onSnapshot, doc,
  updateDoc, deleteDoc, query, orderBy,
} from 'firebase/firestore';

const { width: SW, height: SH } = Dimensions.get('window');
const IS_IOS   = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;
const TAB_H    = IS_IOS ? 90 : 70;

// ══════════════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════════════
type DoctorStatus = 'active' | 'pending' | 'suspended';

interface DoctorRaw {
  fullName?:        string;
  name?:            string;
  email?:           string;
  phone?:           string;
  phoneNumber?:     string;
  contactNumber?:   string;
  specialty?:       string;
  specialization?:  string;
  experience?:      number;
  experienceYears?: number;
  fee?:             number;
  consultationFee?: number;
  rating?:          number;
  avgRating?:       number;
  status?:          DoctorStatus;
  isVerified?:      boolean;
  licenseNumber?:   string;
  qualification?:   string;
  patients?:        number;
  createdAt?:       any;
}

interface Doctor extends DoctorRaw {
  id:          string;
  _name:       string;
  _phone:      string;
  _specialty:  string;
  _fee:        number;
  _experience: number;
  _rating:     number;
  _status:     DoctorStatus;
}

// ✅ BULLETPROOF resolver — || instead of ?? catches null/undefined/NaN/""
function resolveDoctor(id: string, raw: DoctorRaw): Doctor {
  const _name      = String(raw.fullName || raw.name || 'Unknown Doctor');
  const _phone     = String(raw.phone || raw.phoneNumber || raw.contactNumber || '—');
  const _specialty = String(raw.specialty || raw.specialization || 'General');
  const _fee       = Number(raw.fee || raw.consultationFee || 0);
  const _experience= Number(raw.experience || raw.experienceYears || 0);
  const _rating    = Number(raw.rating || raw.avgRating || 0);  // ✅ || catches null too

  let _status: DoctorStatus = raw.status || 'pending';
  if (!raw.status && raw.isVerified === true)  _status = 'active';
  if (!raw.status && raw.isVerified === false) _status = 'pending';

  return { id, ...raw, _name, _phone, _specialty, _fee, _experience, _rating, _status };
}

// safe number display helpers
const safeFixed  = (n: any, d = 1) => Number(n || 0).toFixed(d);
const safeLocale = (n: any)        => Number(n || 0).toLocaleString();

// ══════════════════════════════════════════════════════════════════════
// CONFIG
// ══════════════════════════════════════════════════════════════════════
const STATUS_CFG: Record<DoctorStatus, {
  color: string; bg: string; icon: string; label: string; gradient: [string, string];
}> = {
  active:    { color: '#10B981', bg: '#10B98118', icon: 'checkmark-circle', label: 'Active',    gradient: ['#10B981', '#059669'] },
  pending:   { color: '#F59E0B', bg: '#F59E0B18', icon: 'time',             label: 'Pending',   gradient: ['#F59E0B', '#D97706'] },
  suspended: { color: '#EF4444', bg: '#EF444418', icon: 'ban',              label: 'Suspended', gradient: ['#EF4444', '#DC2626'] },
};

const FILTERS: Array<'all' | DoctorStatus> = ['all', 'active', 'pending', 'suspended'];

// ══════════════════════════════════════════════════════════════════════
// SKELETON
// ══════════════════════════════════════════════════════════════════════
const Skeleton: React.FC<{ colors: any }> = ({ colors }) => {
  const pulse = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1,   duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 750, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return (
    <Animated.View style={{ opacity: pulse, flex: 1, backgroundColor: colors.background }}>
      <View style={[SK.hdr, { backgroundColor: colors.primary }]} />
      <View style={{ padding: 16, gap: 14 }}>
        <View style={[SK.filter, { backgroundColor: colors.surface }]} />
        {[1, 2, 3].map(i => <View key={i} style={[SK.card, { backgroundColor: colors.surface }]} />)}
      </View>
    </Animated.View>
  );
};
const SK = StyleSheet.create({
  hdr:    { height: STATUS_H + 160, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  filter: { height: 44, borderRadius: 14 },
  card:   { height: 230, borderRadius: 24 },
});

// ══════════════════════════════════════════════════════════════════════
// HEADER STAT CHIP
// ══════════════════════════════════════════════════════════════════════
const StatChip: React.FC<{
  icon: string; label: string; value: string | number; color: string;
}> = ({ icon, label, value, color }) => (
  <View style={[HC.chip, { backgroundColor: 'rgba(255,255,255,0.13)' }]}>
    <View style={[HC.icon, { backgroundColor: color + '33' }]}>
      <Ionicons name={icon as any} size={13} color="#FFF" />
    </View>
    <View>
      <Text style={HC.val}>{value}</Text>
      <Text style={HC.lbl}>{label}</Text>
    </View>
  </View>
);
const HC = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16 },
  icon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  val:  { color: '#FFF', fontSize: 15, fontWeight: '800' },
  lbl:  { color: 'rgba(255,255,255,0.6)', fontSize: 9, fontWeight: '500', marginTop: 1 },
});

// ══════════════════════════════════════════════════════════════════════
// DETAIL ROW
// ══════════════════════════════════════════════════════════════════════
const DetailRow: React.FC<{
  icon: string; label: string; value: string; color: string; colors: any;
}> = ({ icon, label, value, color, colors }) => (
  <View style={DR.row}>
    <View style={[DR.iconBox, { backgroundColor: color + '18' }]}>
      <Ionicons name={icon as any} size={11} color={color} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={[DR.label, { color: colors.textTertiary }]}>{label}</Text>
      <Text style={[DR.value, { color: colors.text }]} numberOfLines={1}>
        {String(value || '—')}
      </Text>
    </View>
  </View>
);
const DR = StyleSheet.create({
  row:     { flexDirection: 'row', alignItems: 'center', gap: 9 },
  iconBox: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  label:   { fontSize: 9, fontWeight: '700', letterSpacing: 0.5, marginBottom: 2 },
  value:   { fontSize: 12, fontWeight: '700' },
});

// ══════════════════════════════════════════════════════════════════════
// DOCTOR CARD
// ══════════════════════════════════════════════════════════════════════
const DoctorCard: React.FC<{
  doctor:    Doctor;
  colors:    any;
  index:     number;
  onApprove: () => void;
  onSuspend: () => void;
  onDelete:  () => void;
}> = ({ doctor, colors, index, onApprove, onSuspend, onDelete }) => {
  const fadeA  = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(28)).current;
  const cfg    = STATUS_CFG[doctor._status] ?? STATUS_CFG.pending;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA, {
        toValue: 1, duration: 380,
        delay: Math.min(index * 70, 420),
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(slideA, {
        toValue: 0, tension: 55, friction: 10,
        delay: Math.min(index * 70, 420),
        useNativeDriver: true,
      } as any),
    ]).start();
  }, []);

  // ✅ Safe initials
  const initials = (doctor._name || 'DR')
    .split(' ')
    .slice(0, 2)
    .map(w => (w && w[0] ? w[0].toUpperCase() : ''))
    .join('') || 'DR';

  // ✅ Safe stars — Number() + || 0 prevents NaN
  const stars = Math.min(5, Math.max(0, Math.round(Number(doctor._rating) || 0)));

  return (
    <Animated.View style={[C.wrap, { opacity: fadeA, transform: [{ translateY: slideA }] }]}>
      <View style={[
        C.card,
        IS_IOS
          ? { shadowColor: cfg.color, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.18, shadowRadius: 16 }
          : { elevation: 4 },
      ]}>

        {/* ══ LEFT PANEL ══ */}
        <LinearGradient
          colors={cfg.gradient}
          start={{ x: 0, y: 0 }} end={{ x: 0.5, y: 1 }}
          style={C.left}
        >
          <View style={C.leftGlow} />

          {/* Status badge */}
          <View style={[C.statusBadge, { backgroundColor: 'rgba(255,255,255,0.22)' }]}>
            <Ionicons name={cfg.icon as any} size={10} color="#FFF" />
            <Text style={C.statusTxt}>{cfg.label.toUpperCase()}</Text>
          </View>

          {/* Avatar */}
          <View style={C.avatarRing}>
            <View style={C.avatar}>
              <Text style={C.avatarTxt}>{initials}</Text>
            </View>
          </View>

          {/* Name */}
          <Text style={C.doctorName} numberOfLines={2}>
            Dr. {doctor._name}
          </Text>

          {/* Specialty */}
          <View style={C.specialtyPill}>
            <Ionicons name="medical" size={9} color="rgba(255,255,255,0.85)" />
            <Text style={C.specialtyTxt} numberOfLines={1}>
              {doctor._specialty}
            </Text>
          </View>

          {/* Stars ✅ safeFixed used */}
          <View style={C.starsRow}>
            {[1,2,3,4,5].map(s => (
              <Ionicons
                key={s}
                name={s <= stars ? 'star' : 'star-outline'}
                size={12} color="#FFF"
              />
            ))}
            <Text style={C.ratingNum}>{safeFixed(doctor._rating)}</Text>
          </View>

          {/* Fee ✅ safeLocale used */}
          <View style={[C.feeBadge, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
            <Ionicons name="cash-outline" size={11} color="rgba(255,255,255,0.85)" />
            <Text style={C.feeTxt}>Rs.{safeLocale(doctor._fee)}</Text>
          </View>

          {/* Experience */}
          <View style={C.expRow}>
            <Ionicons name="time-outline" size={10} color="rgba(255,255,255,0.7)" />
            <Text style={C.expTxt}>{Number(doctor._experience) || 0} yrs exp</Text>
          </View>
        </LinearGradient>

        {/* ══ RIGHT PANEL ══ */}
        <View style={[C.right, { backgroundColor: colors.card ?? colors.surface }]}>

          <Text style={[C.sectionTitle, { color: colors.textTertiary }]}>DOCTOR INFO</Text>

          <View style={C.details}>
            <DetailRow
              icon="mail-outline"
              label="EMAIL"
              value={String(doctor.email || '—')}
              color="#6366F1"
              colors={colors}
            />
            <DetailRow
              icon="call-outline"
              label="PHONE"
              value={String(doctor._phone || '—')}
              color="#06B6D4"
              colors={colors}
            />
            <DetailRow
              icon="ribbon-outline"
              label="QUALIFICATION"
              value={String(doctor.qualification || '—')}
              color="#8B5CF6"
              colors={colors}
            />
            <DetailRow
              icon="card-outline"
              label="LICENSE NO."
              value={doctor.licenseNumber ? `#${doctor.licenseNumber}` : '—'}
              color="#F59E0B"
              colors={colors}
            />
            <DetailRow
              icon="people-outline"
              label="PATIENTS"
              value={doctor.patients != null ? String(doctor.patients) : '—'}
              color="#10B981"
              colors={colors}
            />
          </View>

          {/* Divider */}
          <View style={[C.divider, { backgroundColor: colors.border }]} />

          {/* Actions */}
          <View style={C.actions}>
            {doctor._status !== 'active' && (
              <TouchableOpacity
                style={[C.btn, { backgroundColor: '#10B98114', borderColor: '#10B98145' }]}
                onPress={onApprove}
                activeOpacity={0.8}
              >
                <Ionicons name="checkmark-circle" size={13} color="#10B981" />
                <Text style={[C.btnTxt, { color: '#10B981' }]}>Approve</Text>
              </TouchableOpacity>
            )}
            {doctor._status === 'active' && (
              <View style={[C.verifiedTag, { backgroundColor: '#10B98110' }]}>
                <Ionicons name="shield-checkmark" size={11} color="#10B981" />
                <Text style={[C.verifiedTxt, { color: '#10B981' }]}>Verified</Text>
              </View>
            )}
            {doctor._status !== 'suspended' && (
              <TouchableOpacity
                style={[C.btn, { backgroundColor: '#F59E0B14', borderColor: '#F59E0B45' }]}
                onPress={onSuspend}
                activeOpacity={0.8}
              >
                <Ionicons name="pause-circle" size={13} color="#F59E0B" />
                <Text style={[C.btnTxt, { color: '#F59E0B' }]}>Suspend</Text>
              </TouchableOpacity>
            )}
            {doctor._status === 'suspended' && (
              <TouchableOpacity
                style={[C.btn, { backgroundColor: '#10B98114', borderColor: '#10B98145' }]}
                onPress={onApprove}
                activeOpacity={0.8}
              >
                <Ionicons name="refresh-circle" size={13} color="#10B981" />
                <Text style={[C.btnTxt, { color: '#10B981' }]}>Restore</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[C.btn, C.deleteBtn, { backgroundColor: '#EF444414', borderColor: '#EF444445' }]}
              onPress={onDelete}
              activeOpacity={0.8}
            >
              <Ionicons name="trash" size={13} color="#EF4444" />
              <Text style={[C.btnTxt, { color: '#EF4444' }]}>Delete</Text>
            </TouchableOpacity>
          </View>

        </View>
      </View>
    </Animated.View>
  );
};

const C = StyleSheet.create({
  wrap: { marginBottom: 16 },
  card: { flexDirection: 'row', borderRadius: 24, overflow: 'hidden' },

  // LEFT
  left: {
    width: SW * 0.38,
    paddingVertical: 16, paddingHorizontal: 14,
    alignItems: 'center', gap: 8,
    overflow: 'hidden', position: 'relative',
  },
  leftGlow: {
    position: 'absolute', width: 110, height: 110, borderRadius: 55,
    backgroundColor: 'rgba(255,255,255,0.1)', top: -25, right: -25,
  },
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 10, alignSelf: 'flex-start',
  },
  statusTxt:    { color: '#FFF', fontSize: 8, fontWeight: '900', letterSpacing: 0.6 },
  avatarRing:   {
    width: 70, height: 70, borderRadius: 35,
    borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.5)',
    padding: 3, marginTop: 4,
  },
  avatar: {
    flex: 1, borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center', justifyContent: 'center',
  },
  avatarTxt:    { color: '#FFF', fontSize: 20, fontWeight: '900' },
  doctorName:   { color: '#FFF', fontSize: 12, fontWeight: '800', textAlign: 'center', lineHeight: 17 },
  specialtyPill:{
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 10, maxWidth: '100%',
  },
  specialtyTxt: { color: 'rgba(255,255,255,0.92)', fontSize: 9, fontWeight: '700' },
  starsRow:     { flexDirection: 'row', alignItems: 'center', gap: 2 },
  ratingNum:    { color: '#FFF', fontSize: 10, fontWeight: '800', marginLeft: 3 },
  feeBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12,
  },
  feeTxt:  { color: '#FFF', fontSize: 13, fontWeight: '900' },
  expRow:  { flexDirection: 'row', alignItems: 'center', gap: 4 },
  expTxt:  { color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: '600' },

  // RIGHT
  right:        { flex: 1, padding: 14, justifyContent: 'space-between' },
  sectionTitle: { fontSize: 9, fontWeight: '900', letterSpacing: 1.2, marginBottom: 10 },
  details:      { gap: 9, flex: 1 },
  divider:      { height: StyleSheet.hairlineWidth, marginVertical: 10 },
  actions:      { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  btn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 10, borderWidth: 1.2,
  },
  deleteBtn:   { marginLeft: 'auto' },
  btnTxt:      { fontSize: 11, fontWeight: '800' },
  verifiedTag: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 9, paddingVertical: 6, borderRadius: 10,
  },
  verifiedTxt: { fontSize: 11, fontWeight: '700' },
});

// ══════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════════
export const ManageDoctorsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme() as any;

  const [doctors,    setDoctors]    = useState<Doctor[]>([]);
  const [search,     setSearch]     = useState('');
  const [filter,     setFilter]     = useState<'all' | DoctorStatus>('all');
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fadeA  = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(24)).current;
  const hScale = useRef(new Animated.Value(0.97)).current;
  const pulseA = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseA, { toValue: 1.8, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseA, { toValue: 1,   duration: 900, useNativeDriver: true }),
      ])
    ).start();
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

  useEffect(() => {
    const q = query(collection(db, 'doctors'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      snap => {
        setDoctors(snap.docs.map(d => resolveDoctor(d.id, d.data() as DoctorRaw)));
        setLoading(false);
        setRefreshing(false);
      },
      err => {
        console.error('ManageDoctors:', err);
        setLoading(false);
        setRefreshing(false);
      }
    );
    return unsub;
  }, []);

  const handleApprove = useCallback((doctor: Doctor) =>
    Alert.alert('Approve Doctor', `Approve Dr. ${doctor._name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Approve',
        onPress: () => updateDoc(doc(db, 'doctors', doctor.id), {
          status: 'active', isVerified: true,
        }),
      },
    ]), []);

  const handleSuspend = useCallback((doctor: Doctor) =>
    Alert.alert('Suspend Doctor', `Suspend Dr. ${doctor._name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Suspend', style: 'destructive',
        onPress: () => updateDoc(doc(db, 'doctors', doctor.id), {
          status: 'suspended', isVerified: false,
        }),
      },
    ]), []);

  const handleDelete = useCallback((doctor: Doctor) =>
    Alert.alert(
      'Delete Doctor',
      `Permanently delete Dr. ${doctor._name}?\n\nThis cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: () => deleteDoc(doc(db, 'doctors', doctor.id)),
        },
      ]
    ), []);

  // ✅ Every field safe — no raw field access in filter
  const filtered = doctors.filter(d => {
    const q = search.toLowerCase();
    const matchSearch =
      (d._name      || '').toLowerCase().includes(q) ||
      (d.email      || '').toLowerCase().includes(q) ||
      (d._specialty || '').toLowerCase().includes(q) ||
      (d._phone     || '').toLowerCase().includes(q);
    return matchSearch && (filter === 'all' || d._status === filter);
  });

  const counts = {
    all:       doctors.length,
    active:    doctors.filter(d => d._status === 'active').length,
    pending:   doctors.filter(d => d._status === 'pending').length,
    suspended: doctors.filter(d => d._status === 'suspended').length,
  };

  if (loading) return <Skeleton colors={colors} />;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>

      {/* ══ HEADER ══ */}
      <Animated.View style={{ transform: [{ scale: hScale }] }}>
        <LinearGradient
          colors={[colors.primary ?? '#6366F1', colors.primaryDark ?? (colors.primary ?? '#6366F1') + 'BB']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.glow1} pointerEvents="none" />
          <View style={S.glow2} pointerEvents="none" />

          <View style={S.hRow}>
            <TouchableOpacity style={S.backBtn} onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={S.hTitle}>Manage Doctors</Text>
              <View style={S.hSubRow}>
                <Animated.View style={[S.liveDot, { transform: [{ scale: pulseA }] }]} />
                <Text style={S.hSub}>Live · {doctors.length} registered</Text>
              </View>
            </View>
            {counts.pending > 0 && (
              <View style={S.pendingBadge}>
                <Ionicons name="time" size={12} color="#FFF" />
                <Text style={S.pendingTxt}>{counts.pending} pending</Text>
              </View>
            )}
          </View>

          <View style={S.statsRow}>
            <StatChip icon="checkmark-circle" label="Active"    value={counts.active}    color="#10B981" />
            <StatChip icon="time"             label="Pending"   value={counts.pending}   color="#F59E0B" />
            <StatChip icon="ban"              label="Suspended" value={counts.suspended} color="#EF4444" />
          </View>

          <View style={S.searchBar}>
            <Ionicons name="search-outline" size={16} color="rgba(255,255,255,0.7)" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search name, email, specialty…"
              placeholderTextColor="rgba(255,255,255,0.45)"
              style={S.searchInput}
            />
            {search.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearch('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={16} color="rgba(255,255,255,0.7)" />
              </TouchableOpacity>
            )}
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ══ FILTER CHIPS ══ */}
      <View style={[S.filterRow, {
        backgroundColor: colors.surface,
        borderBottomColor: colors.border,
      }]}>
        {FILTERS.map(f => {
          const active = filter === f;
          const cfg    = f === 'all' ? null : STATUS_CFG[f];
          const col    = cfg?.color ?? colors.primary;
          return (
            <TouchableOpacity
              key={f}
              onPress={() => setFilter(f)}
              activeOpacity={0.8}
              style={[S.filterChip, {
                backgroundColor: active ? col + '18' : 'transparent',
                borderColor:     active ? col        : colors.border,
              }]}
            >
              <Ionicons
                name={(cfg?.icon ?? 'apps') as any}
                size={12}
                color={active ? col : colors.textTertiary}
              />
              <Text style={[S.filterTxt, { color: active ? col : colors.textSecondary }]}>
                {f === 'all' ? 'All' : cfg!.label}
              </Text>
              <View style={[S.countBubble, { backgroundColor: active ? col : colors.border + 'AA' }]}>
                <Text style={S.countTxt}>{counts[f]}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ══ LIST ══ */}
      <Animated.View style={[S.listWrap, { opacity: fadeA, transform: [{ translateY: slideA }] }]}>
        <FlatList
          data={filtered}
          keyExtractor={item => item.id}
          contentContainerStyle={[S.list, { paddingBottom: TAB_H + 24 }]}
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
            <DoctorCard
              doctor={item}
              colors={colors}
              index={index}
              onApprove={() => handleApprove(item)}
              onSuspend={() => handleSuspend(item)}
              onDelete={() => handleDelete(item)}
            />
          )}
          ListEmptyComponent={
            <View style={S.empty}>
              <LinearGradient
                colors={[colors.primary + '20', colors.primary + '06']}
                style={S.emptyIcon}
              >
                <Ionicons name="medkit-outline" size={44} color={colors.primary} />
              </LinearGradient>
              <Text style={[S.emptyTitle, { color: colors.text }]}>
                {search ? 'No results found' : 'No doctors yet'}
              </Text>
              <Text style={[S.emptySub, { color: colors.textSecondary }]}>
                {search
                  ? `No doctors match "${search}"`
                  : 'Registered doctors will appear here'}
              </Text>
            </View>
          }
        />
      </Animated.View>
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════════
// SCREEN STYLES
// ══════════════════════════════════════════════════════════════════════
const S = StyleSheet.create({
  root: { flex: 1 },
  hdr: {
    paddingTop: STATUS_H + 12, paddingHorizontal: 18, paddingBottom: 20,
    borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden',
    ...(IS_IOS
      ? { shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.2, shadowRadius: 18 }
      : { elevation: 0 }),
  },
  glow1: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.07)', top: -80, right: -60 },
  glow2: { position: 'absolute', width: 140, height: 140, borderRadius: 70,  backgroundColor: 'rgba(255,255,255,0.04)', bottom: -30, left: -40 },
  hRow:    { flexDirection: 'row', alignItems: 'center' },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center', justifyContent: 'center',
  },
  hTitle:  { color: '#FFF', fontSize: 20, fontWeight: '900', letterSpacing: -0.3 },
  hSubRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  hSub:    { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#4ADE80' },
  pendingBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#F59E0B', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20,
  },
  pendingTxt:  { color: '#FFF', fontSize: 11, fontWeight: '800' },
  statsRow:    { flexDirection: 'row', gap: 8, marginTop: 16, marginBottom: 12 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 14, paddingVertical: 11, borderRadius: 16,
  },
  searchInput: { flex: 1, color: '#FFF', fontSize: 14, fontWeight: '500' },
  filterRow: {
    flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 10,
    gap: 8, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  filterChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, borderWidth: 1,
  },
  filterTxt:   { fontSize: 12, fontWeight: '700' },
  countBubble: { minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  countTxt:    { color: '#FFF', fontSize: 9, fontWeight: '800' },
  listWrap:    { flex: 1 },
  list:        { padding: 16 },
  empty:       { alignItems: 'center', paddingTop: SH * 0.12, gap: 14 },
  emptyIcon:   { width: 100, height: 100, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  emptyTitle:  { fontSize: 18, fontWeight: '800' },
  emptySub:    { fontSize: 13, textAlign: 'center', paddingHorizontal: 40 },
});
