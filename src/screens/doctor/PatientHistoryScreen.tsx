// src/screens/doctor/PatientHistoryScreen.tsx
import React, {
  useState, useEffect, useMemo, useRef,
} from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, Animated, Easing,
  TextInput, Dimensions, Platform, StatusBar,
} from 'react-native';
import { Ionicons }         from '@expo/vector-icons';
import { LinearGradient }   from 'expo-linear-gradient';
import { useTheme }         from '../../context/ThemeContext';
import { useAuth }          from '../../context/AuthContext';
import { GlassmorphicCard } from '../../components/GlassmorphicCard';
import { db }               from '../../firebase/config';
import {
  collection, query, where, onSnapshot,
} from 'firebase/firestore';

// ── Layout ─────────────────────────────────────────
const { width: SW } = Dimensions.get('window');
const PAD      = 16;
const GAP      = 12;
const STAT_W   = (SW - PAD * 2 - GAP * 2) / 3;
const STATUS_H = Platform.OS === 'android'
  ? StatusBar.currentHeight ?? 24 : 50;

// ── Types ──────────────────────────────────────────
type AptStatus = 'pending'|'confirmed'|'completed'|'cancelled';
type SortKey   = 'recent'|'visits'|'revenue';

interface RawApt {
  id:          string;
  patientId:   string;
  patientName: string;
  date:        string;
  time:        string;
  type:        string;
  symptoms?:   string;
  fee:         number;
  status:      AptStatus;
  createdAt:   Date;
}

interface PatientProfile {
  patientId:    string;
  patientName:  string;
  totalVisits:  number;
  completed:    number;
  cancelled:    number;
  totalRevenue: number;
  lastVisit:    string;
  lastVisitDate:Date;
  condition:    string;
  appointments: RawApt[];
  weeklyBar:    number[];
}

const APT_META: Record<AptStatus,{color:string; icon:string; label:string}> = {
  pending:   { color:'#F59E0B', icon:'time-outline',          label:'Pending'   },
  confirmed: { color:'#10B981', icon:'checkmark-circle',      label:'Confirmed' },
  completed: { color:'#6366F1', icon:'checkmark-done-circle', label:'Completed' },
  cancelled: { color:'#EF4444', icon:'close-circle',          label:'Cancelled' },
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
// ✅ BACK BUTTON — inlined, no separate file needed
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
// MINI VISIT BAR
// ══════════════════════════════════════════════════
const MiniBar: React.FC<{ data: number[]; color: string }> = ({ data, color }) => {
  const max   = Math.max(...data, 1);
  const anims = useRef(data.map(() => new Animated.Value(0))).current;
  useEffect(() => {
    anims.forEach(a => a.setValue(0));
    Animated.stagger(60, data.map((v, i) =>
      Animated.spring(anims[i], {
        toValue: v / max, tension: 60, friction: 9, useNativeDriver: false,
      })
    )).start();
  }, []);
  return (
    <View style={mb.root}>
      {data.map((v, i) => {
        const h = anims[i].interpolate({
          inputRange: [0, 1], outputRange: [2, 28],
        });
        return (
          <View key={i} style={mb.col}>
            <Animated.View style={[mb.bar, {
              height: h,
              backgroundColor: v > 0 ? color : color + '22',
            }]} />
          </View>
        );
      })}
    </View>
  );
};
const mb = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 30 },
  col:  { flex: 1, justifyContent: 'flex-end' },
  bar:  { borderRadius: 4 },
});

// ══════════════════════════════════════════════════
// PATIENT CARD — expandable appointment timeline
// ══════════════════════════════════════════════════
const PatientCard: React.FC<{
  profile: PatientProfile; colors: any; primary: string;
}> = ({ profile, colors, primary }) => {
  const [expanded, setExpanded] = useState(false);
  const expandAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim  = useRef(new Animated.Value(1)).current;

  const TIMELINE_ROW_H = 72;
  const expandH = expandAnim.interpolate({
    inputRange:  [0, 1],
    outputRange: [0, profile.appointments.length * TIMELINE_ROW_H + 40],
  });
  const chevRot = expandAnim.interpolate({
    inputRange: [0, 1], outputRange: ['0deg', '180deg'],
  });

  const toggle = () => {
    setExpanded(e => !e);
    Animated.spring(expandAnim, {
      toValue: expanded ? 0 : 1,
      tension: 55, friction: 10, useNativeDriver: false,
    }).start();
  };

  const initials = profile.patientName
    .split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();

  const rate = profile.totalVisits
    ? Math.round((profile.completed / profile.totalVisits) * 100) : 0;
  const rateColor =
    rate >= 70 ? '#10B981' :
    rate >= 40 ? '#F59E0B' : '#EF4444';

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }], marginBottom: GAP }}>
      <TouchableOpacity
        onPress={toggle}
        onPressIn={() =>
          Animated.spring(scaleAnim, { toValue: .98, useNativeDriver: true, speed: 50 }).start()
        }
        onPressOut={() =>
          Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, speed: 20 }).start()
        }
        activeOpacity={1}
      >
        <GlassmorphicCard style={pc.wrap}>
          <View style={[pc.strip, { backgroundColor: rateColor }]} />

          <View style={pc.body}>

            {/* ── Row 1: Avatar + name + rate ── */}
            <View style={pc.row1}>
              <View style={[pc.avatar, { backgroundColor: primary + '20' }]}>
                <Text style={[pc.avatarTxt, { color: primary }]}>{initials}</Text>
              </View>
              <View style={pc.nameCol}>
                <Text style={[pc.name, { color: colors.text }]} numberOfLines={1}>
                  {profile.patientName}
                </Text>
                <View style={pc.subRow}>
                  <Ionicons name="calendar-outline" size={11} color={colors.textTertiary} />
                  <Text style={[pc.subTxt, { color: colors.textSecondary }]}>
                    Last: {profile.lastVisit}
                  </Text>
                </View>
              </View>
              <View style={[pc.rateBadge, { backgroundColor: rateColor + '14' }]}>
                <Text style={[pc.rateVal, { color: rateColor }]}>{rate}%</Text>
                <Text style={[pc.rateLbl, { color: rateColor }]}>done</Text>
              </View>
            </View>

            {/* ── Row 2: 3 stat pills ── */}
            <View style={pc.statsRow}>
              {[
                { icon: 'calendar',        val: profile.totalVisits,  lbl: 'Visits',  c: primary    },
                { icon: 'checkmark-done',  val: profile.completed,    lbl: 'Done',    c: '#10B981'  },
                {
                  icon: 'cash',
                  val: profile.totalRevenue >= 1000
                    ? `Rs.${(profile.totalRevenue / 1000).toFixed(1)}k`
                    : `Rs.${profile.totalRevenue}`,
                  lbl: 'Spent', c: '#6366F1',
                },
              ].map((s, i) => (
                <View key={i} style={[pc.stat, { backgroundColor: s.c + '10' }]}>
                  <Ionicons name={s.icon as any} size={13} color={s.c} />
                  <Text style={[pc.statVal, { color: s.c }]}>{s.val}</Text>
                  <Text style={[pc.statLbl, { color: colors.textSecondary }]}>{s.lbl}</Text>
                </View>
              ))}
            </View>

            {/* ── Mini visit-frequency bar ── */}
            <View style={pc.barSection}>
              <Text style={[pc.barLbl, { color: colors.textTertiary }]}>
                Visit frequency · last 7 weeks
              </Text>
              <MiniBar data={profile.weeklyBar} color={primary} />
            </View>

            {/* ── Row 3: Condition + expand button ── */}
            <View style={pc.row3}>
              <View style={[pc.condPill, { backgroundColor: primary + '10' }]}>
                <Ionicons name="medical-outline" size={12} color={primary} />
                <Text style={[pc.condTxt, { color: primary }]} numberOfLines={1}>
                  {profile.condition}
                </Text>
              </View>
              <View style={[pc.expandBtn, { backgroundColor: primary + '12' }]}>
                <Text style={[pc.expandLbl, { color: primary }]}>
                  {expanded ? 'Hide' : 'Timeline'}
                </Text>
                <Animated.View style={{ transform: [{ rotate: chevRot }] }}>
                  <Ionicons name="chevron-down" size={14} color={primary} />
                </Animated.View>
              </View>
            </View>

            {/* ── Expandable appointment timeline ── */}
            <Animated.View style={[pc.timeline, { height: expandH, overflow: 'hidden' }]}>
              <View style={[pc.tlDivider, { backgroundColor: colors.border }]} />
              <Text style={[pc.tlTitle, { color: colors.textSecondary }]}>
                Appointment Timeline
              </Text>
              {profile.appointments.map((apt, idx) => {
                const m = APT_META[apt.status];
                return (
                  <View key={apt.id} style={pc.tlRow}>
                    <View style={pc.tlLeft}>
                      <View style={[pc.tlDot, { backgroundColor: m.color }]} />
                      {idx < profile.appointments.length - 1 && (
                        <View style={[pc.tlLine, { backgroundColor: colors.border }]} />
                      )}
                    </View>
                    <View style={[pc.tlCard, { backgroundColor: m.color + '0C' }]}>
                      <View style={pc.tlCardTop}>
                        <View style={[pc.tlBadge, { backgroundColor: m.color + '18' }]}>
                          <Ionicons name={m.icon as any} size={11} color={m.color} />
                          <Text style={[pc.tlBadgeTxt, { color: m.color }]}>{m.label}</Text>
                        </View>
                        <Text style={[pc.tlDate, { color: colors.textSecondary }]}>
                          {apt.date} · {apt.time}
                        </Text>
                      </View>
                      <Text style={[pc.tlType, { color: colors.text }]} numberOfLines={1}>
                        {apt.type}
                      </Text>
                      {apt.symptoms ? (
                        <Text style={[pc.tlSymp, { color: colors.textSecondary }]} numberOfLines={2}>
                          {apt.symptoms}
                        </Text>
                      ) : null}
                      <Text style={[pc.tlFee, { color: m.color }]}>Rs. {apt.fee}</Text>
                    </View>
                  </View>
                );
              })}
            </Animated.View>

          </View>
        </GlassmorphicCard>
      </TouchableOpacity>
    </Animated.View>
  );
};

const pc = StyleSheet.create({
  wrap:       { flexDirection: 'row', padding: 0, overflow: 'hidden' },
  strip:      { width: 5, borderTopLeftRadius: 20, borderBottomLeftRadius: 20 },
  body:       { flex: 1, padding: 14, gap: 10 },
  row1:       { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar:     { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  avatarTxt:  { fontSize: 16, fontWeight: '800' },
  nameCol:    { flex: 1 },
  name:       { fontSize: 16, fontWeight: '800' },
  subRow:     { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  subTxt:     { fontSize: 11 },
  rateBadge:  { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14 },
  rateVal:    { fontSize: 16, fontWeight: '800' },
  rateLbl:    { fontSize: 10, fontWeight: '500' },
  statsRow:   { flexDirection: 'row', gap: 8 },
  stat:       { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 7, borderRadius: 12 },
  statVal:    { fontSize: 12, fontWeight: '800' },
  statLbl:    { fontSize: 10 },
  barSection: { gap: 5 },
  barLbl:     { fontSize: 10, fontWeight: '500' },
  row3:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  condPill:   { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 10 },
  condTxt:    { fontSize: 12, fontWeight: '600', flex: 1 },
  expandBtn:  { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  expandLbl:  { fontSize: 12, fontWeight: '700' },
  timeline:   {},
  tlDivider:  { height: StyleSheet.hairlineWidth, marginTop: 4, marginBottom: 10 },
  tlTitle:    { fontSize: 11, fontWeight: '600', marginBottom: 8 },
  tlRow:      { flexDirection: 'row', gap: 10, marginBottom: 8 },
  tlLeft:     { alignItems: 'center', width: 12, paddingTop: 6 },
  tlDot:      { width: 8, height: 8, borderRadius: 4 },
  tlLine:     { width: 2, flex: 1, marginTop: 3, borderRadius: 1 },
  tlCard:     { flex: 1, borderRadius: 12, padding: 10, gap: 4 },
  tlCardTop:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tlBadge:    { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10 },
  tlBadgeTxt: { fontSize: 10, fontWeight: '700' },
  tlDate:     { fontSize: 10 },
  tlType:     { fontSize: 13, fontWeight: '700' },
  tlSymp:     { fontSize: 11 },
  tlFee:      { fontSize: 12, fontWeight: '800' },
});

// ══════════════════════════════════════════════════
// SORT BUTTON
// ══════════════════════════════════════════════════
const SortBtn: React.FC<{
  label: string; active: boolean;
  onPress: () => void; colors: any; primary: string;
}> = ({ label, active, onPress, colors, primary }) => (
  <TouchableOpacity
    onPress={onPress}
    style={[
      srt.btn,
      active ? { backgroundColor: primary } : { backgroundColor: colors.surface },
    ]}
  >
    <Text style={[srt.lbl, { color: active ? '#FFF' : colors.textSecondary }]}>
      {label}
    </Text>
  </TouchableOpacity>
);
const srt = StyleSheet.create({
  btn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20 },
  lbl: { fontSize: 12, fontWeight: '700' },
});

// ══════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════
export const PatientHistoryScreen: React.FC<{ navigation?: any }> = ({ navigation }) => {
  const { colors } = useTheme();
  const { user }   = useAuth();

  const [rawApts, setRawApts] = useState<RawApt[]>([]);
  const [loading, setLoading] = useState(true);
  const [search,  setSearch]  = useState('');
  const [sort,    setSort]    = useState<SortKey>('recent');

  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(16)).current;
  const hScale    = useRef(new Animated.Value(0.97)).current;

  useEffect(() => {
    if (!loading) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1, duration: 400,
          easing: Easing.out(Easing.quad), useNativeDriver: true,
        }),
        Animated.spring(slideAnim, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
        Animated.spring(hScale,    { toValue: 1, tension: 60, friction: 9,  useNativeDriver: true }),
      ]).start();
    }
  }, [loading]);

  // ── ✅ Single where — NO orderBy — NO composite index needed ──
  useEffect(() => {
    if (!user?.uid) { setLoading(false); return; }
    const q = query(
      collection(db, 'appointments'),
      where('doctorId', '==', user.uid)
    );
    const unsub = onSnapshot(q,
      snap => {
        const list: RawApt[] = snap.docs.map(d => {
          const x = d.data() as any;
          return {
            id:          d.id,
            patientId:   x.patientId   ?? '',
            patientName: x.patientName ?? 'Unknown',
            date:        x.date        ?? '',
            time:        x.time        ?? '',
            type:        x.type        ?? 'General',
            symptoms:    x.symptoms,
            fee:         x.fee         ?? 0,
            status:      x.status      as AptStatus,
            createdAt:   x.createdAt?.toDate?.() ?? new Date(),
          };
        });
        list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        setRawApts(list);
        setLoading(false);
      },
      err => {
        console.error('Error loading patient history:', err);
        setLoading(false);
      }
    );
    return unsub;
  }, [user?.uid]);

  // ── Group into patient profiles ────────────────
  const profiles = useMemo<PatientProfile[]>(() => {
    const map = new Map<string, PatientProfile>();
    const now  = new Date();
    rawApts.forEach(apt => {
      if (!apt.patientId) return;
      const weekSlot = Math.min(
        Math.floor((now.getTime() - apt.createdAt.getTime()) / (7 * 24 * 60 * 60 * 1000)),
        6
      );
      const ex = map.get(apt.patientId);
      if (!ex) {
        const bar = [0, 0, 0, 0, 0, 0, 0];
        bar[weekSlot] += 1;
        map.set(apt.patientId, {
          patientId:    apt.patientId,
          patientName:  apt.patientName,
          totalVisits:  1,
          completed:    apt.status === 'completed' ? 1 : 0,
          cancelled:    apt.status === 'cancelled' ? 1 : 0,
          totalRevenue: apt.status === 'completed' ? apt.fee : 0,
          lastVisit:    apt.date,
          lastVisitDate:apt.createdAt,
          condition:    apt.symptoms ?? apt.type ?? 'General',
          appointments: [apt],
          weeklyBar:    bar,
        });
      } else {
        ex.totalVisits  += 1;
        if (apt.status === 'completed') { ex.completed += 1; ex.totalRevenue += apt.fee; }
        if (apt.status === 'cancelled')   ex.cancelled += 1;
        ex.appointments.push(apt);
        ex.weeklyBar[weekSlot] = (ex.weeklyBar[weekSlot] ?? 0) + 1;
      }
    });
    return Array.from(map.values());
  }, [rawApts]);

  // ── Search + sort ──────────────────────────────
  const filtered = useMemo(() => {
    let out = profiles;
    if (search.trim()) {
      const q = search.toLowerCase();
      out = out.filter(p =>
        p.patientName.toLowerCase().includes(q) ||
        p.condition.toLowerCase().includes(q)
      );
    }
    return [...out].sort((a, b) =>
      sort === 'visits'  ? b.totalVisits  - a.totalVisits  :
      sort === 'revenue' ? b.totalRevenue - a.totalRevenue :
      b.lastVisitDate.getTime() - a.lastVisitDate.getTime()
    );
  }, [profiles, search, sort]);

  // ── Animated header stats ──────────────────────
  const cntPatients = useCount(profiles.length);
  const cntVisits   = useCount(useMemo(() => profiles.reduce((s, p) => s + p.totalVisits,  0), [profiles]));
  const cntRevenue  = useCount(useMemo(() => profiles.reduce((s, p) => s + p.totalRevenue, 0), [profiles]));

  return (
    <View style={[S.container, { backgroundColor: colors.background }]}>

      {/* ════════ GRADIENT HEADER ════════ */}
      <Animated.View style={{ transform: [{ scale: hScale }] }}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark ?? colors.primary + 'CC']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.hGlow} pointerEvents="none" />

          {/* ✅ Row 1 — BackButton inlined, no import */}
          <View style={S.hR1}>
            <BackButton navigation={navigation} />
            <View style={{ flex: 1 }}>
              <Text style={S.hTitle}>My Patients</Text>
              <Text style={S.hSub}>Complete visit history per patient</Text>
            </View>
            <View style={S.hIcon}>
              <Ionicons name="people" size={20} color="#FFF" />
            </View>
          </View>

          {/* Row 2 — 3 stat chips */}
          <View style={S.hStatsRow}>
            {[
              { icon: 'people',   val: cntPatients, lbl: 'Patients', color: '#06B6D4' },
              { icon: 'calendar', val: cntVisits,   lbl: 'Visits',   color: '#6366F1' },
              {
                icon: 'cash',
                val:  cntRevenue >= 1000
                  ? `${(cntRevenue / 1000).toFixed(1)}k`
                  : cntRevenue,
                lbl: 'Revenue', color: '#10B981',
              },
            ].map((s, i) => (
              <View key={i} style={[S.statChip, { backgroundColor: 'rgba(255,255,255,0.13)' }]}>
                <View style={[S.statCircle, { backgroundColor: s.color + '22' }]}>
                  <Ionicons name={s.icon as any} size={18} color="#FFF" />
                </View>
                <Text style={S.statVal}>{s.val}</Text>
                <Text style={S.statLbl}>{s.lbl}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ════════ SEARCH + SORT ════════ */}
      <Animated.View style={[
        S.controlsWrap,
        { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
      ]}>
        <View style={[S.searchRow, { backgroundColor: colors.surface }]}>
          <Ionicons name="search-outline" size={17} color={colors.textTertiary} />
          <TextInput
            style={[S.searchInput, { color: colors.text }]}
            placeholder="Search patient or condition…"
            placeholderTextColor={colors.textTertiary}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={17} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>

        <View style={S.sortRow}>
          <Text style={[S.sortLbl, { color: colors.textTertiary }]}>Sort:</Text>
          {([
            { key: 'recent',  label: 'Recent'  },
            { key: 'visits',  label: 'Visits'  },
            { key: 'revenue', label: 'Revenue' },
          ] as { key: SortKey; label: string }[]).map(s => (
            <SortBtn
              key={s.key}
              label={s.label}
              active={sort === s.key}
              onPress={() => setSort(s.key)}
              colors={colors}
              primary={colors.primary}
            />
          ))}
        </View>
      </Animated.View>

      {/* ════════ LIST ════════ */}
      {loading ? (
        <View style={S.loader}>
          <View style={[S.loaderCircle, { borderColor: colors.primary }]}>
            <Ionicons name="people-outline" size={28} color={colors.primary} />
          </View>
          <Text style={[S.loaderTxt, { color: colors.textSecondary }]}>
            Loading patients…
          </Text>
        </View>
      ) : (
        <Animated.View style={[
          { flex: 1 },
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
        ]}>
          <FlatList
            data={filtered}
            keyExtractor={item => item.patientId}
            contentContainerStyle={S.list}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <PatientCard profile={item} colors={colors} primary={colors.primary} />
            )}
            ListHeaderComponent={
              filtered.length > 0 ? (
                <Text style={[S.resultCount, { color: colors.textTertiary }]}>
                  {filtered.length} patient{filtered.length !== 1 ? 's' : ''} found
                </Text>
              ) : null
            }
            ListEmptyComponent={
              <View style={S.empty}>
                <View style={[S.emptyIcon, { backgroundColor: colors.primary + '12' }]}>
                  <Ionicons
                    name={search ? 'search-outline' : 'people-outline'}
                    size={38}
                    color={colors.primary}
                  />
                </View>
                <Text style={[S.emptyTitle, { color: colors.text }]}>
                  {search ? 'No results found' : 'No patients yet'}
                </Text>
                <Text style={[S.emptySub, { color: colors.textSecondary }]}>
                  {search
                    ? `Nothing matches "${search}"`
                    : 'Patients appear here after appointments are booked'}
                </Text>
              </View>
            }
          />
        </Animated.View>
      )}
    </View>
  );
};

// ══════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════
const S = StyleSheet.create({
  container: { flex: 1 },
  hdr: {
    paddingTop: STATUS_H + 10, paddingHorizontal: PAD,
    paddingBottom: PAD + 6,
    borderBottomLeftRadius: 36, borderBottomRightRadius: 36,
    overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 12 },
    shadowOpacity: .22, shadowRadius: 20, elevation: 14,
  },
  hGlow: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,.06)', top: -80, right: -50,
  },
  hR1:        { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hTitle:     { color: '#FFF', fontSize: 19, fontWeight: '800' },
  hSub:       { color: 'rgba(255,255,255,.75)', fontSize: 12, marginTop: 2 },
  hIcon: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,.17)',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,.28)',
    alignItems: 'center', justifyContent: 'center',
  },
  hStatsRow:  { flexDirection: 'row', gap: GAP, marginTop: 16 },
  statChip:   { width: STAT_W, borderRadius: 18, paddingVertical: 14, alignItems: 'center', gap: 5 },
  statCircle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  statVal:    { color: '#FFF', fontSize: 20, fontWeight: '800' },
  statLbl:    { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '500' },
  controlsWrap:{ paddingHorizontal: PAD, paddingTop: PAD, gap: 10 },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 14, paddingVertical: 11, borderRadius: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
  },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  sortRow:     { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sortLbl:     { fontSize: 12, fontWeight: '600' },
  list:        { paddingHorizontal: PAD, paddingTop: 12, paddingBottom: 100 },
  resultCount: { fontSize: 12, fontWeight: '500', marginBottom: 10 },
  loader:      { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loaderCircle:{ width: 68, height: 68, borderRadius: 34, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  loaderTxt:   { fontSize: 14 },
  empty:       { alignItems: 'center', justifyContent: 'center', paddingTop: 60, gap: 10 },
  emptyIcon:   { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle:  { fontSize: 18, fontWeight: '700' },
  emptySub:    { fontSize: 13, textAlign: 'center', paddingHorizontal: 32 },
});
