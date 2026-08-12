// src/screens/admin/AdminDashboardScreen.tsx
import React, {
  useEffect, useState, useRef, useMemo, useCallback,
} from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Animated, Easing, Platform, StatusBar, Dimensions,
  RefreshControl, Image,
} from 'react-native';
import { Ionicons }         from '@expo/vector-icons';
import { LinearGradient }   from 'expo-linear-gradient';
import { useTheme }         from '../../context/ThemeContext';
import { useAuth }          from '../../context/AuthContext';
import { GlassmorphicCard } from '../../components/GlassmorphicCard';
import { db }               from '../../firebase/config';
import {
  collection, onSnapshot, query,
  where, orderBy, limit, Timestamp, doc,
} from 'firebase/firestore';

// ── Layout ──────────────────────────────────────────────────────────────
const { width: SW }  = Dimensions.get('window');
const STATUS_H       = Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 50;
const TAB_H          = Platform.OS === 'ios' ? 90 : 70;
const IS_IOS         = Platform.OS === 'ios';
const CARD_W         = (SW - 48 - 10) / 2;

// ── Types ───────────────────────────────────────────────────────────────
interface Stats {
  totalUsers: number;        totalDoctors: number;
  totalPatients: number;     totalAppointments: number;
  pendingCount: number;      completedCount: number;
  monthlyRevenue: number;    cancelledCount: number;
}
interface Activity {
  id: string; action: string; user: string;
  time: string; color: string; icon: string;
  ms: number; status: string; fee: number;
  doctorName: string; patientName: string;
  dateLabel: string; type: string;
}
interface ChartBar { day: string; amount: number; }

// ── Constants ────────────────────────────────────────────────────────────
const DAYS    = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const CHART_H = 80;
const FILTERS = [
  { key: 'all',       label: 'All',       color: '#6366F1' },
  { key: 'pending',   label: 'Pending',   color: '#F59E0B' },
  { key: 'confirmed', label: 'Confirmed', color: '#6366F1' },
  { key: 'completed', label: 'Completed', color: '#10B981' },
  { key: 'cancelled', label: 'Cancelled', color: '#EF4444' },
] as const;
type FilterKey = typeof FILTERS[number]['key'];

const STATUS_META: Record<string, { color: string; icon: string; action: string; bg: string }> = {
  completed: { color: '#10B981', icon: 'checkmark-circle',      action: 'Appointment completed',   bg: '#10B98116' },
  confirmed: { color: '#6366F1', icon: 'checkmark-done-circle', action: 'Appointment confirmed',   bg: '#6366F116' },
  pending:   { color: '#F59E0B', icon: 'time',                  action: 'New appointment request', bg: '#F59E0B16' },
  cancelled: { color: '#EF4444', icon: 'close-circle',          action: 'Appointment cancelled',   bg: '#EF444416' },
};

// ── Helpers ──────────────────────────────────────────────────────────────
const timeAgo = (d: Date): string => {
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60)    return 'Just now';
  if (s < 3600)  return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const fmtRev = (n: number) =>
  n >= 1000000 ? `Rs.${(n / 1000000).toFixed(1)}M`
  : n >= 100000 ? `Rs.${(n / 100000).toFixed(1)}L`
  : n >= 1000   ? `Rs.${(n / 1000).toFixed(1)}k`
  : `Rs.${n.toLocaleString()}`;

const getGreeting = (): { text: string; icon: string } => {
  const h = new Date().getHours();
  if (h >= 5  && h < 12) return { text: 'Good morning',   icon: 'sunny-outline'       };
  if (h >= 12 && h < 17) return { text: 'Good afternoon', icon: 'partly-sunny-outline' };
  if (h >= 17 && h < 21) return { text: 'Good evening',   icon: 'moon-outline'        };
  return                         { text: 'Good night',     icon: 'moon'                };
};

const flatCard = (base: object): object =>
  StyleSheet.flatten([base, IS_IOS ? {} : { elevation: 0, shadowColor: 'transparent' }]);

// ── Animated counter hook ────────────────────────────────────────────────
function useAnimCount(target: number) {
  const [n, setN] = useState(0);
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: target, duration: 900,
      easing: Easing.out(Easing.exp), useNativeDriver: false,
    }).start();
    const id = anim.addListener(({ value }) => setN(Math.round(value)));
    return () => anim.removeListener(id);
  }, [target]);
  return n;
}

// ══════════════════════════════════════════════════════════════════════
// ADMIN AVATAR
// ══════════════════════════════════════════════════════════════════════
const AdminAvatar: React.FC<{
  url: string | null; initials: string; size: number;
}> = ({ url, initials, size }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  if (url && !failed) {
    return (
      <Image
        key={url}
        source={{ uri: url }}
        style={{
          width: size, height: size, borderRadius: size / 2,
          borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.5)',
        }}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <View style={{
      width: size, height: size, borderRadius: size / 2,
      backgroundColor: 'rgba(255,255,255,0.22)',
      borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.5)',
      alignItems: 'center', justifyContent: 'center',
    }}>
      <Text style={{ color: '#FFF', fontSize: size * 0.36, fontWeight: '800' }}>
        {initials}
      </Text>
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════════
// SKELETON
// ══════════════════════════════════════════════════════════════════════
const Skeleton: React.FC<{ colors: any }> = ({ colors }) => {
  const pulse = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1,    duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return (
    <Animated.View style={{ opacity: pulse, flex: 1 }}>
      <View style={[sk.hdr, { backgroundColor: colors.primary }]} />
      <View style={{ padding: 16, gap: 12 }}>
        {[100, 100, 130, 60, 80, 80, 80, 80, 80].map((h, i) => (
          <View key={i} style={[sk.block, { height: h, backgroundColor: colors.surface }]} />
        ))}
      </View>
    </Animated.View>
  );
};
const sk = StyleSheet.create({
  hdr:   { height: STATUS_H + 200, borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  block: { borderRadius: 16 },
});

// ══════════════════════════════════════════════════════════════════════
// REVENUE CHART
// ══════════════════════════════════════════════════════════════════════
const RevenueChart: React.FC<{ data: ChartBar[]; colors: any }> = ({ data, colors }) => {
  const max      = Math.max(...data.map(d => d.amount), 1);
  const anims    = useRef(data.map(() => new Animated.Value(0))).current;
  const todayIdx = new Date().getDay();
  useEffect(() => {
    anims.forEach(a => a.setValue(0));
    Animated.stagger(55, data.map((d, i) =>
      Animated.spring(anims[i], {
        toValue: d.amount / max, tension: 55, friction: 9, useNativeDriver: false,
      })
    )).start();
  }, [data]);
  return (
    <View style={rc.root}>
      {data.map((d, i) => {
        const isToday = i === todayIdx;
        const h = anims[i].interpolate({ inputRange: [0, 1], outputRange: [0, CHART_H] });
        return (
          <View key={i} style={rc.col}>
            {d.amount > 0 && (
              <Text style={[rc.amt, { color: isToday ? colors.primary : colors.textTertiary }]}>
                {d.amount >= 1000 ? `${Math.round(d.amount / 1000)}k` : d.amount}
              </Text>
            )}
            <View style={[rc.track, { backgroundColor: colors.primary + '12', height: CHART_H }]}>
              <Animated.View style={{ height: h, width: '100%', borderRadius: 8, overflow: 'hidden' }}>
                <LinearGradient
                  colors={isToday
                    ? [colors.primary, colors.primary + 'BB']
                    : [colors.primary + '66', colors.primary + '22']}
                  start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }}
                  style={StyleSheet.absoluteFillObject}
                />
              </Animated.View>
            </View>
            <Text style={[rc.lbl, {
              color:      isToday ? colors.primary : colors.textTertiary,
              fontWeight: isToday ? '800' : '500',
            }]}>{d.day[0]}</Text>
            {isToday && <View style={[rc.dot, { backgroundColor: colors.primary }]} />}
          </View>
        );
      })}
    </View>
  );
};
const rc = StyleSheet.create({
  root:  { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: CHART_H + 36 },
  col:   { flex: 1, alignItems: 'center', gap: 4 },
  track: { width: '80%', borderRadius: 8, justifyContent: 'flex-end', overflow: 'hidden' },
  amt:   { fontSize: 8, fontWeight: '700' },
  lbl:   { fontSize: 10 },
  dot:   { width: 4, height: 4, borderRadius: 2 },
});

// ══════════════════════════════════════════════════════════════════════
// STAT CARD
// ══════════════════════════════════════════════════════════════════════
const StatCard: React.FC<{
  icon: string; color: string; label: string;
  value: number; colors: any; onPress?: () => void;
}> = ({ icon, color, label, value, colors, onPress }) => {
  const count  = useAnimCount(value);
  const scale  = useRef(new Animated.Value(1)).current;
  const fadeA  = useRef(new Animated.Value(0)).current;
  const scaleA = useRef(new Animated.Value(0.92)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA,  { toValue: 1, duration: 350, useNativeDriver: true }),
      Animated.spring(scaleA, { toValue: 1, tension: 60, friction: 9, useNativeDriver: true } as any),
    ]).start();
  }, []);
  const cardStyle = flatCard(scc.card);
  return (
    <Animated.View style={[{ width: CARD_W }, { opacity: fadeA, transform: [{ scale: scaleA }] }]}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <TouchableOpacity
          onPress={onPress}
          onPressIn={() =>
            Animated.spring(scale, { toValue: 0.95, useNativeDriver: true, speed: 50 }).start()
          }
          onPressOut={() =>
            Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20 }).start()
          }
          activeOpacity={1}
        >
          <GlassmorphicCard style={cardStyle}>
            <View style={scc.topRow}>
              <View style={[scc.iconWrap, { backgroundColor: color + '16' }]}>
                <Ionicons name={icon as any} size={18} color={color} />
              </View>
              <View style={[scc.livePill, { backgroundColor: color + '12' }]}>
                <View style={[scc.liveDot, { backgroundColor: color }]} />
                <Text style={[scc.liveTxt, { color }]}>LIVE</Text>
              </View>
            </View>
            <Text style={[scc.val, { color: colors.text }]}>
              {count.toLocaleString()}
            </Text>
            <Text style={[scc.lbl, { color: colors.textSecondary }]} numberOfLines={1}>
              {label}
            </Text>
            <View style={[scc.accentBar, { backgroundColor: color + '30' }]}>
              <View style={[scc.accentFill, { backgroundColor: color }]} />
            </View>
          </GlassmorphicCard>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
};
const scc = StyleSheet.create({
  card:       { padding: 14, gap: 8, overflow: 'hidden' },
  topRow:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconWrap:   { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  livePill:   { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 20 },
  liveDot:    { width: 4, height: 4, borderRadius: 2 },
  liveTxt:    { fontSize: 8, fontWeight: '800', letterSpacing: 0.8 },
  val:        { fontSize: 22, fontWeight: '800', letterSpacing: -0.5, marginTop: 2 },
  lbl:        { fontSize: 11, fontWeight: '600', letterSpacing: 0.1 },
  accentBar:  { height: 3, borderRadius: 2, marginTop: 4, overflow: 'hidden' },
  accentFill: { width: '35%', height: '100%', borderRadius: 2 },
});

// ══════════════════════════════════════════════════════════════════════
// QUICK ACTION
// ══════════════════════════════════════════════════════════════════════
const QuickAction: React.FC<{
  icon: string; color: string; label: string;
  sublabel: string; badge?: number;
  onPress: () => void; colors: any;
}> = ({ icon, color, label, sublabel, badge, onPress, colors }) => {
  const scale = useRef(new Animated.Value(1)).current;
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={() =>
          Animated.spring(scale, { toValue: 0.96, useNativeDriver: true, speed: 50 }).start()
        }
        onPressOut={() =>
          Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20 }).start()
        }
        activeOpacity={1}
        style={[qac.btn, {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          ...(IS_IOS
            ? { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 }
            : { elevation: 0 }),
        }]}
      >
        <View style={[qac.iconWrap, { backgroundColor: color + '14' }]}>
          <Ionicons name={icon as any} size={22} color={color} />
          {badge != null && badge > 0 && (
            <View style={qac.badge}>
              <Text style={qac.badgeTxt}>{badge > 99 ? '99+' : badge}</Text>
            </View>
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[qac.label, { color: colors.text }]}>{label}</Text>
          <Text style={[qac.sub,   { color: colors.textSecondary }]}>{sublabel}</Text>
        </View>
        <View style={[qac.arrow, { backgroundColor: color + '12' }]}>
          <Ionicons name="chevron-forward" size={14} color={color} />
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};
const qac = StyleSheet.create({
  btn:      { flexDirection: 'row', alignItems: 'center', borderRadius: 18, padding: 13, gap: 12, marginBottom: 10, borderWidth: 1 },
  iconWrap: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  badge:    { position: 'absolute', top: -4, right: -4, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFF', paddingHorizontal: 2 },
  badgeTxt: { color: '#FFF', fontSize: 8, fontWeight: '700' },
  label:    { fontSize: 14, fontWeight: '700' },
  sub:      { fontSize: 12, marginTop: 2 },
  arrow:    { width: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});

// ══════════════════════════════════════════════════════════════════════
// ACTIVITY ROW
// ══════════════════════════════════════════════════════════════════════
const ActivityRow: React.FC<{
  item: Activity; index: number;
  colors: any; isLast: boolean;
}> = ({ item, index, colors, isLast }) => {
  const meta   = STATUS_META[item.status] ?? STATUS_META.pending;
  const slideA = useRef(new Animated.Value(30)).current;
  const fadeA  = useRef(new Animated.Value(0)).current;
  const scale  = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const delay = index * 45;
    Animated.parallel([
      Animated.timing(fadeA,  { toValue: 1, duration: 300, delay, useNativeDriver: true }),
      Animated.spring(slideA, { toValue: 0, tension: 65, friction: 11, delay, useNativeDriver: true } as any),
    ]).start();
  }, []);
  return (
    <Animated.View style={{ opacity: fadeA, transform: [{ translateX: slideA }, { scale }] }}>
      <TouchableOpacity
        activeOpacity={0.92}
        onPressIn={() =>
          Animated.spring(scale, { toValue: 0.985, useNativeDriver: true, speed: 50 }).start()
        }
        onPressOut={() =>
          Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20 }).start()
        }
        style={[ar.row, { backgroundColor: colors.surface }]}
      >
        <View style={[ar.strip, { backgroundColor: meta.color }]} />
        <View style={[ar.iconWrap, { backgroundColor: meta.bg }]}>
          <Ionicons name={meta.icon as any} size={20} color={meta.color} />
        </View>
        <View style={ar.body}>
          <View style={ar.topRow}>
            <Text style={[ar.action, { color: colors.text }]} numberOfLines={1}>{item.action}</Text>
            <View style={[ar.statusPill, { backgroundColor: meta.bg }]}>
              <Text style={[ar.statusTxt, { color: meta.color }]}>
                {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
              </Text>
            </View>
          </View>
          <View style={ar.midRow}>
            <View style={ar.nameChip}>
              <Ionicons name="person-outline" size={11} color={colors.textTertiary} />
              <Text style={[ar.nameChipTxt, { color: colors.textSecondary }]} numberOfLines={1}>
                {item.patientName}
              </Text>
            </View>
            <Text style={[ar.separator, { color: colors.border }]}>·</Text>
            <View style={ar.nameChip}>
              <Ionicons name="medkit-outline" size={11} color={colors.textTertiary} />
              <Text style={[ar.nameChipTxt, { color: colors.textSecondary }]} numberOfLines={1}>
                {item.doctorName}
              </Text>
            </View>
          </View>
          <View style={ar.bottomRow}>
            <View style={ar.infoChip}>
              <Ionicons name="calendar-outline" size={10} color={colors.textTertiary} />
              <Text style={[ar.infoTxt, { color: colors.textTertiary }]}>{item.dateLabel}</Text>
            </View>
            {!!item.type && (
              <View style={ar.infoChip}>
                <Ionicons name="videocam-outline" size={10} color={colors.textTertiary} />
                <Text style={[ar.infoTxt, { color: colors.textTertiary }]}>{item.type}</Text>
              </View>
            )}
            {item.fee > 0 && (
              <View style={ar.feePill}>
                <Text style={ar.feeTxt}>Rs. {item.fee.toLocaleString()}</Text>
              </View>
            )}
            <Text style={[ar.time, { color: colors.textTertiary }]}>{item.time}</Text>
          </View>
        </View>
      </TouchableOpacity>
      {!isLast && (
        <View style={[ar.divider, { backgroundColor: colors.border, marginLeft: 76 }]} />
      )}
    </Animated.View>
  );
};
const ar = StyleSheet.create({
  row:         { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingRight: 14 },
  strip:       { width: 4, alignSelf: 'stretch', borderRadius: 2, marginRight: 12 },
  iconWrap:    { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginRight: 12 },
  body:        { flex: 1, gap: 5 },
  topRow:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  action:      { flex: 1, fontSize: 14, fontWeight: '700' },
  statusPill:  { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  statusTxt:   { fontSize: 10, fontWeight: '700' },
  midRow:      { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nameChip:    { flexDirection: 'row', alignItems: 'center', gap: 3 },
  nameChipTxt: { fontSize: 12, fontWeight: '500', maxWidth: SW * 0.25 },
  separator:   { fontSize: 14, fontWeight: '700' },
  bottomRow:   { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  infoChip:    { flexDirection: 'row', alignItems: 'center', gap: 3 },
  infoTxt:     { fontSize: 10, fontWeight: '500' },
  feePill:     { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, backgroundColor: '#10B98114' },
  feeTxt:      { color: '#10B981', fontSize: 10, fontWeight: '800' },
  time:        { fontSize: 10, fontWeight: '500', marginLeft: 'auto' as any },
  divider:     { height: StyleSheet.hairlineWidth },
});

// ══════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════════
export const AdminDashboardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors }                  = useTheme() as any;
  const { user, registerScreenCleanup } = useAuth() as any;

  const greeting = getGreeting();

  const [profileName,  setProfileName]  = useState<string>(user?.fullName ?? 'Admin');
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  const [stats,        setStats]        = useState<Stats>({
    totalUsers: 0, totalDoctors: 0, totalPatients: 0, totalAppointments: 0,
    pendingCount: 0, completedCount: 0, monthlyRevenue: 0, cancelledCount: 0,
  });
  const [activities,   setActivities]   = useState<Activity[]>([]);
  const [chartData,    setChartData]    = useState<ChartBar[]>(DAYS.map(d => ({ day: d, amount: 0 })));
  const [unread,       setUnread]       = useState(0);
  const [loading,      setLoading]      = useState(true);
  const [refreshing,   setRefreshing]   = useState(false);
  const [actFilter,    setActFilter]    = useState<FilterKey>('all');

  const fadeA  = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(24)).current;
  const hScale = useRef(new Animated.Value(0.97)).current;
  const pulseA = useRef(new Animated.Value(1)).current;

  // ── Entry animation ──────────────────────────────────────────────
  useEffect(() => {
    if (!loading) {
      Animated.parallel([
        Animated.timing(fadeA,  { toValue: 1, duration: 440, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(slideA, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
        Animated.spring(hScale, { toValue: 1, tension: 60, friction: 9,  useNativeDriver: true }),
      ]).start();
    }
  }, [loading]);

  // ── Live dot pulse ───────────────────────────────────────────────
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseA, { toValue: 1.8, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseA, { toValue: 1,   duration: 900, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  // ══════════════════════════════════════════════════════════════════
  // ✅ FIXED LISTENERS — useRef-based, properly torn down on logout
  // ══════════════════════════════════════════════════════════════════
  const subsRef = useRef<(() => void)[]>([]);

  // ── Kill all active listeners ────────────────────────────────────
  const cleanupListeners = useCallback(() => {
    subsRef.current.forEach(unsub => {
      try { unsub(); } catch (_) {}
    });
    subsRef.current = [];
  }, []);

  // ── Silently swallow permission errors during logout ─────────────
  const safeErr = useCallback((label: string) => (err: any) => {
    if (err?.code === 'permission-denied' || err?.code === 'unauthenticated') return;
    console.error(`Dashboard [${label}]:`, err);
    setLoading(false);
    setRefreshing(false);
  }, []);

  // ── Build all 4 listeners ────────────────────────────────────────
  const setupListeners = useCallback(() => {
    if (!user?.uid) { setLoading(false); return; }

    cleanupListeners();
    const subs: (() => void)[] = [];

    // 0. Admin profile (name + photo)
    subs.push(
      onSnapshot(
        doc(db, 'users', user.uid),
        snap => {
          if (!snap.exists()) return;
          const d = snap.data() as any;
          if (d.fullName)            setProfileName(d.fullName);
          if (d.photoURL !== undefined) setProfilePhoto(d.photoURL || null);
        },
        safeErr('profile'),
      )
    );

    // 1. Users collection
    subs.push(
      onSnapshot(
        collection(db, 'users'),
        snap => {
          let doctors = 0, patients = 0;
          snap.forEach(s => {
            const r = (s.data() as any).role;
            if (r === 'doctor')  doctors++;
            if (r === 'patient') patients++;
          });
          setStats(prev => ({
            ...prev,
            totalUsers:    snap.size,
            totalDoctors:  doctors,
            totalPatients: patients,
          }));
          setLoading(false);
        },
        safeErr('users'),
      )
    );

    // 2. Appointments (100 latest)
    subs.push(
      onSnapshot(
        query(collection(db, 'appointments'), orderBy('createdAt', 'desc'), limit(100)),
        snap => {
          let pending = 0, completed = 0, cancelled = 0, revenue = 0;
          const bars: ChartBar[] = DAYS.map(d => ({ day: d, amount: 0 }));
          const now = new Date();

          const feed: Activity[] = snap.docs.map(d => {
            const x    = d.data() as any;
            const meta = STATUS_META[x.status] ?? STATUS_META.pending;
            const ts: Timestamp | null = x.createdAt ?? null;
            const jsDate = ts?.toDate?.() ?? (x.date ? new Date(x.date) : new Date());

            if (x.status === 'pending')   pending++;
            if (x.status === 'cancelled') cancelled++;
            if (x.status === 'completed') {
              completed++;
              if (
                jsDate.getMonth()    === now.getMonth() &&
                jsDate.getFullYear() === now.getFullYear()
              ) revenue += x.fee || 0;
              bars[jsDate.getDay()].amount += x.fee || 0;
            }

            return {
              id:          d.id,
              action:      meta.action,
              user:        `${x.patientName || 'Patient'} with ${x.doctorName || 'Doctor'}`,
              time:        timeAgo(jsDate),
              color:       meta.color,
              icon:        meta.icon,
              ms:          jsDate.getTime(),
              status:      x.status || 'pending',
              fee:         x.fee    || 0,
              doctorName:  x.doctorName  || 'Unknown Doctor',
              patientName: x.patientName || 'Unknown Patient',
              dateLabel:   x.date || jsDate.toLocaleDateString('en-US', {
                month: 'short', day: 'numeric', year: 'numeric',
              }),
              type: x.type || '',
            };
          }).sort((a, b) => b.ms - a.ms);

          setStats(prev => ({
            ...prev,
            totalAppointments: snap.size,
            pendingCount:      pending,
            completedCount:    completed,
            cancelledCount:    cancelled,
            monthlyRevenue:    revenue,
          }));
          setChartData(bars);
          setActivities(feed);
          setLoading(false);
          setRefreshing(false);
        },
        safeErr('appointments'),
      )
    );

    // 3. Unread notifications
    subs.push(
      onSnapshot(
        query(
          collection(db, 'notifications'),
          where('userId', '==', user.uid),
          where('read',   '==', false),
        ),
        snap => setUnread(snap.size),
        safeErr('notifications'),
      )
    );

    subsRef.current = subs;
  }, [user?.uid, cleanupListeners, safeErr]);

  // ── Mount / uid change: setup + register cleanup with AuthContext ─
  useEffect(() => {
    setupListeners();

    // ✅ Tell AuthContext to kill these before signing out
    registerScreenCleanup?.(cleanupListeners);

    return () => {
      cleanupListeners();
      registerScreenCleanup?.(null);
    };
  }, [user?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Pull-to-refresh ──────────────────────────────────────────────
  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setupListeners();
  }, [setupListeners]);

  // ── Derived ──────────────────────────────────────────────────────
  const filteredActivities = useMemo(() =>
    actFilter === 'all'
      ? activities
      : activities.filter(a => a.status === actFilter),
    [activities, actFilter]
  );
  const filterCounts = useMemo(() => ({
    all:       activities.length,
    pending:   activities.filter(a => a.status === 'pending').length,
    confirmed: activities.filter(a => a.status === 'confirmed').length,
    completed: activities.filter(a => a.status === 'completed').length,
    cancelled: activities.filter(a => a.status === 'cancelled').length,
  }), [activities]);

  const initials = profileName
    .split(' ').map((w: string) => w[0] ?? '').slice(0, 2).join('').toUpperCase() || 'A';

  // ── Guards ───────────────────────────────────────────────────────
  if (user?.role !== 'admin') {
    return (
      <View style={[S.center, { backgroundColor: colors.background }]}>
        <View style={[S.guardIcon, { backgroundColor: '#EF444414' }]}>
          <Ionicons name="lock-closed" size={36} color="#EF4444" />
        </View>
        <Text style={[S.guardTitle, { color: colors.text }]}>Access Denied</Text>
        <Text style={[S.guardSub,   { color: colors.textSecondary }]}>Admin access only.</Text>
      </View>
    );
  }

  if (loading) return <Skeleton colors={colors} />;

  const todayDate    = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const chartCardStyle = flatCard(S.chartCard);

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* ════ GRADIENT HEADER ════ */}
      <Animated.View style={{ transform: [{ scale: hScale }] }}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark ?? colors.primary + 'CC']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.hdrGlow}  pointerEvents="none" />
          <View style={S.hdrGlow2} pointerEvents="none" />

          {/* Row 1 */}
          <View style={S.hRow1}>
            <TouchableOpacity
              onPress={() => navigation.navigate('AdminSettings')}
              activeOpacity={0.85}
              style={{ position: 'relative' }}
            >
              <AdminAvatar url={profilePhoto} initials={initials} size={52} />
              <View style={S.avatarBadge}>
                <Ionicons name="shield-checkmark" size={10} color="#FFF" />
              </View>
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <View style={S.greetingRow}>
                <Ionicons name={greeting.icon as any} size={12} color="rgba(255,255,255,0.75)" />
                <Text style={S.hGreeting}>{greeting.text}</Text>
              </View>
              <Text style={S.hName} numberOfLines={1}>{profileName}</Text>
            </View>

            <View style={S.liveBadge}>
              <Animated.View style={[S.liveDot, { transform: [{ scale: pulseA }] }]} />
              <Text style={S.liveTxt}>LIVE</Text>
            </View>

            <TouchableOpacity
              style={S.circBtn}
              onPress={() => navigation.navigate('Notifications')}
            >
              <Ionicons name="notifications-outline" size={19} color="#FFF" />
              {unread > 0 && (
                <View style={S.notifBadge}>
                  <Text style={S.notifTxt}>{unread > 9 ? '9+' : unread}</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={S.circBtn}
              onPress={() => navigation.navigate('AdminSettings')}
            >
              <Ionicons name="settings-outline" size={19} color="#FFF" />
            </TouchableOpacity>
          </View>

          {/* Row 2 */}
          <View style={S.hRow2}>
            <View style={S.dateChip}>
              <Ionicons name="calendar-outline" size={11} color="rgba(255,255,255,0.85)" />
              <Text style={S.dateTxt}>{todayDate}</Text>
            </View>
            <TouchableOpacity
              style={S.doctorsChip}
              onPress={() => navigation.navigate('ManageDoctors')}
            >
              <Ionicons name="medkit-outline" size={11} color="rgba(255,255,255,0.9)" />
              <Text style={S.doctorsChipTxt}>Manage Doctors</Text>
              {stats.totalDoctors > 0 && (
                <View style={S.doctorsBubble}>
                  <Text style={S.doctorsBubbleTxt}>{stats.totalDoctors}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Revenue hero */}
          <View style={S.heroWrap}>
            <Text style={S.heroLabel}>Monthly Revenue</Text>
            <Text style={S.heroAmt}>{fmtRev(stats.monthlyRevenue)}</Text>
          </View>

          {/* Status strip */}
          <View style={S.hStatusRow}>
            {[
              { label: 'Pending',   value: stats.pendingCount,   color: '#F59E0B' },
              { label: 'Completed', value: stats.completedCount, color: '#10B981' },
              { label: 'Cancelled', value: stats.cancelledCount, color: '#EF4444' },
            ].map((s, i) => (
              <View key={i} style={S.hStatusItem}>
                <View style={[S.hStatusDot, { backgroundColor: s.color }]} />
                <Text style={S.hStatusVal}>{s.value}</Text>
                <Text style={S.hStatusLbl}>{s.label}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ════ BODY ════ */}
      <Animated.View style={[S.body, { opacity: fadeA, transform: [{ translateY: slideA }] }]}>
        <ScrollView
          contentContainerStyle={[S.scroll, { paddingBottom: TAB_H + 24 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
        >
          {/* ── STAT CARDS ── */}
          <View style={S.cardsGrid}>
            <StatCard icon="people"   color="#6366F1" label="Total Users"
              value={stats.totalUsers}        colors={colors}
              onPress={() => navigation.navigate('ManageUsers')} />
            <StatCard icon="medkit"   color="#10B981" label="Doctors"
              value={stats.totalDoctors}      colors={colors}
              onPress={() => navigation.navigate('ManageDoctors')} />
            <StatCard icon="person"   color="#F59E0B" label="Patients"
              value={stats.totalPatients}     colors={colors}
              onPress={() => navigation.navigate('ManageUsers')} />
            <StatCard icon="calendar" color="#06B6D4" label="Appointments"
              value={stats.totalAppointments} colors={colors}
              onPress={() => navigation.navigate('AllAppointments')} />
          </View>

          {/* ── REVENUE CHART ── */}
          <View style={S.secHdr}>
            <Text style={[S.secTitle, { color: colors.text }]}>Weekly Revenue</Text>
            <View style={[S.secBadge, { backgroundColor: colors.primary + '14' }]}>
              <Text style={[S.secBadgeTxt, { color: colors.primary }]}>Last 7 days</Text>
            </View>
          </View>
          <GlassmorphicCard style={chartCardStyle}>
            <View style={S.chartTopRow}>
              {[
                { label: 'Peak',  val: fmtRev(Math.max(...chartData.map(d => d.amount))), c: colors.primary },
                { label: 'Total', val: fmtRev(chartData.reduce((s, d) => s + d.amount, 0)), c: '#10B981' },
                { label: 'Days',  val: String(chartData.filter(d => d.amount > 0).length),  c: '#6366F1'  },
              ].map((item, i) => (
                <View key={i} style={[S.csPill, { backgroundColor: item.c + '12' }]}>
                  <View style={[S.csDot, { backgroundColor: item.c }]} />
                  <Text style={[S.csVal, { color: item.c }]}>{item.val}</Text>
                  <Text style={[S.csLbl, { color: colors.textSecondary }]}>{item.label}</Text>
                </View>
              ))}
            </View>
            <View style={[S.chartDiv, { backgroundColor: colors.border }]} />
            <RevenueChart data={chartData} colors={colors} />
          </GlassmorphicCard>

          {/* ── QUICK ACTIONS ── */}
          <View style={S.secHdr}>
            <Text style={[S.secTitle, { color: colors.text }]}>Quick Actions</Text>
          </View>
          <QuickAction icon="people"    color="#6366F1"
            label="Manage Users"     sublabel="All patients & user accounts"
            onPress={() => navigation.navigate('ManageUsers')}    colors={colors} />
          <QuickAction icon="medkit"    color="#10B981"
            label="Manage Doctors"   sublabel={`${stats.totalDoctors} registered · approve & suspend`}
            onPress={() => navigation.navigate('ManageDoctors')}  colors={colors} />
          <QuickAction icon="calendar"  color="#06B6D4"
            label="All Appointments" sublabel={`${stats.totalAppointments} total records`}
            badge={stats.pendingCount}
            onPress={() => navigation.navigate('AllAppointments')} colors={colors} />
          <QuickAction icon="bar-chart" color="#F59E0B"
            label="Analytics"        sublabel="Revenue, growth & trends"
            onPress={() => navigation.navigate('Analytics')}      colors={colors} />
          <QuickAction icon="settings"  color="#8B5CF6"
            label="Admin Settings"   sublabel="Profile, theme & system config"
            onPress={() => navigation.navigate('AdminSettings')}  colors={colors} />

          {/* ── RECENT ACTIVITY ── */}
          <View style={[S.secHdr, { marginTop: 6 }]}>
            <View style={{ flex: 1 }}>
              <Text style={[S.secTitle, { color: colors.text }]}>Recent Activity</Text>
              <Text style={[S.secSub,   { color: colors.textSecondary }]}>
                {filteredActivities.length} record{filteredActivities.length !== 1 ? 's' : ''}
                {actFilter !== 'all' ? ` · ${actFilter}` : ' · all statuses'}
              </Text>
            </View>
            <View style={[S.actLiveBadge, { backgroundColor: '#10B98114' }]}>
              <Animated.View style={[S.actLiveDot, { transform: [{ scale: pulseA }] }]} />
              <Text style={S.actLiveTxt}>REAL-TIME</Text>
            </View>
          </View>

          {/* Filter tabs */}
          <ScrollView
            horizontal showsHorizontalScrollIndicator={false}
            contentContainerStyle={S.filterRow} style={S.filterScroll}
          >
            {FILTERS.map(f => {
              const active = actFilter === f.key;
              const count  = filterCounts[f.key];
              return (
                <TouchableOpacity
                  key={f.key}
                  onPress={() => setActFilter(f.key)}
                  style={[S.filterTab, {
                    backgroundColor: active ? f.color : colors.surface,
                    borderColor:     active ? f.color : colors.border,
                  }]}
                  activeOpacity={0.8}
                >
                  <Text style={[S.filterTxt, { color: active ? '#FFF' : colors.textSecondary }]}>
                    {f.label}
                  </Text>
                  {count > 0 && (
                    <View style={[S.filterBadge, {
                      backgroundColor: active ? 'rgba(255,255,255,0.25)' : f.color + '20',
                    }]}>
                      <Text style={[S.filterBadgeTxt, { color: active ? '#FFF' : f.color }]}>
                        {count}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Activity list */}
          {filteredActivities.length === 0 ? (
            <View style={[S.emptyWrap, { backgroundColor: colors.surface }]}>
              <View style={[S.emptyIcon, { backgroundColor: colors.primary + '12' }]}>
                <Ionicons name="pulse-outline" size={36} color={colors.primary} />
              </View>
              <Text style={[S.emptyTitle, { color: colors.text }]}>No activity found</Text>
              <Text style={[S.emptySub,   { color: colors.textSecondary }]}>
                {actFilter === 'all'
                  ? 'Events will appear here as appointments are created.'
                  : `No ${actFilter} appointments yet.`}
              </Text>
            </View>
          ) : (
            <View style={[S.feedWrap, { backgroundColor: colors.surface }]}>
              <View style={[S.feedHdr, { borderBottomColor: colors.border }]}>
                <View style={[S.feedHdrDot, { backgroundColor: '#10B981' }]} />
                <Text style={[S.feedHdrTxt,   { color: colors.text }]}>Live Feed</Text>
                <Text style={[S.feedHdrCount, { color: colors.textTertiary }]}>
                  {filteredActivities.length} entries
                </Text>
              </View>
              {filteredActivities.map((item, index) => (
                <ActivityRow
                  key={item.id} item={item} index={index}
                  colors={colors}
                  isLast={index === filteredActivities.length - 1}
                />
              ))}
              <View style={[S.feedFooter, { borderTopColor: colors.border }]}>
                <Ionicons name="checkmark-done-outline" size={14} color={colors.textTertiary} />
                <Text style={[S.feedFooterTxt, { color: colors.textTertiary }]}>
                  Showing {filteredActivities.length} records · Updates automatically
                </Text>
              </View>
            </View>
          )}

        </ScrollView>
      </Animated.View>
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════════════════════════
const S = StyleSheet.create({
  root:       { flex: 1 },
  center:     { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  guardIcon:  { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  guardTitle: { fontSize: 20, fontWeight: '800' },
  guardSub:   { fontSize: 14 },

  hdr: {
    paddingTop: STATUS_H + 10, paddingHorizontal: 16, paddingBottom: 0,
    borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden',
    ...(IS_IOS
      ? { shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.22, shadowRadius: 20 }
      : { elevation: 0 }),
  },
  hdrGlow:  { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.07)', top: -70,  right: -50 },
  hdrGlow2: { position: 'absolute', width: 160, height: 160, borderRadius: 80,  backgroundColor: 'rgba(255,255,255,0.04)', bottom: 0, left: -40 },

  hRow1:       { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  avatarBadge: {
    position: 'absolute', bottom: -2, right: -2,
    width: 20, height: 20, borderRadius: 10, backgroundColor: '#10B981',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#FFF',
  },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hGreeting:   { color: 'rgba(255,255,255,0.78)', fontSize: 12 },
  hName:       { color: '#FFF', fontSize: 18, fontWeight: '800', letterSpacing: 0.1, maxWidth: SW * 0.35 },
  liveBadge:   { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20, gap: 4 },
  liveDot:     { width: 7, height: 7, borderRadius: 4, backgroundColor: '#4ADE80' },
  liveTxt:     { color: '#FFF', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  circBtn:     { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' },
  notifBadge:  { position: 'absolute', top: -2, right: -2, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFF', paddingHorizontal: 2 },
  notifTxt:    { color: '#FFF', fontSize: 9, fontWeight: '700' },

  hRow2:            { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' },
  dateChip:         { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20 },
  dateTxt:          { color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '500' },
  doctorsChip:      { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  doctorsChipTxt:   { color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '600' },
  doctorsBubble:    { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#10B981', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  doctorsBubbleTxt: { color: '#FFF', fontSize: 9, fontWeight: '800' },

  heroWrap:    { marginBottom: 14 },
  heroLabel:   { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '500' },
  heroAmt:     { color: '#FFF', fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: 2 },
  hStatusRow:  { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.15)' },
  hStatusItem: { alignItems: 'center', gap: 4 },
  hStatusDot:  { width: 8, height: 8, borderRadius: 4 },
  hStatusVal:  { color: '#FFF', fontSize: 18, fontWeight: '800' },
  hStatusLbl:  { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '500' },

  body:   { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingTop: 16 },

  cardsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },

  secHdr:      { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 },
  secTitle:    { fontSize: 17, fontWeight: '800', letterSpacing: 0.1 },
  secSub:      { fontSize: 12, marginTop: 2, fontWeight: '500' },
  secBadge:    { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  secBadgeTxt: { fontSize: 11, fontWeight: '600' },

  chartCard:   { marginBottom: 20, padding: 16 },
  chartTopRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 12 },
  csPill:      { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  csDot:       { width: 6, height: 6, borderRadius: 3 },
  csVal:       { fontSize: 12, fontWeight: '800' },
  csLbl:       { fontSize: 10, fontWeight: '500' },
  chartDiv:    { height: StyleSheet.hairlineWidth, marginBottom: 10 },

  actLiveBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20 },
  actLiveDot:   { width: 7, height: 7, borderRadius: 4, backgroundColor: '#10B981' },
  actLiveTxt:   { color: '#10B981', fontSize: 9, fontWeight: '800', letterSpacing: 1 },

  filterScroll:   { marginBottom: 14 },
  filterRow:      { gap: 8, paddingBottom: 4 },
  filterTab:      { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 22, borderWidth: 1.5 },
  filterTxt:      { fontSize: 13, fontWeight: '700' },
  filterBadge:    { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10 },
  filterBadgeTxt: { fontSize: 10, fontWeight: '800' },

  feedWrap:      { borderRadius: 22, overflow: 'hidden', marginBottom: 24,
    ...(IS_IOS ? { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07, shadowRadius: 12 } : { elevation: 0 }) },
  feedHdr:       { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  feedHdrDot:    { width: 8, height: 8, borderRadius: 4 },
  feedHdrTxt:    { flex: 1, fontSize: 14, fontWeight: '800' },
  feedHdrCount:  { fontSize: 12, fontWeight: '500' },
  feedFooter:    { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, justifyContent: 'center' },
  feedFooterTxt: { fontSize: 11, fontWeight: '500' },

  emptyWrap:  { borderRadius: 22, alignItems: 'center', paddingVertical: 44, paddingHorizontal: 20, gap: 12, marginBottom: 24 },
  emptyIcon:  { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '800' },
  emptySub:   { fontSize: 13, textAlign: 'center', lineHeight: 20 },
});
