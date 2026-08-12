// src/screens/admin/AnalyticsScreen.tsx
import React, {
  useState, useEffect, useRef,
} from 'react';
import {
  View, Text, StyleSheet, ScrollView, Animated,
  Platform, StatusBar, Dimensions,
  RefreshControl, Easing,
} from 'react-native';
import { Ionicons }         from '@expo/vector-icons';
import { LinearGradient }   from 'expo-linear-gradient';
import { useTheme }         from '../../context/ThemeContext';
import { useAuth }          from '../../context/AuthContext';
import { GlassmorphicCard } from '../../components/GlassmorphicCard';
import { db }               from '../../firebase/config';
import {
  collection, query, orderBy,
  onSnapshot, getDocs,
} from 'firebase/firestore';

const { width: SW } = Dimensions.get('window');
const STATUS_H = Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 50;
const TAB_H    = Platform.OS === 'ios' ? 90 : 70;
const IS_IOS   = Platform.OS === 'ios';

const fmtRev = (n: number) =>
  n >= 1000000 ? `Rs.${(n / 1000000).toFixed(1)}M`
  : n >= 100000 ? `Rs.${(n / 100000).toFixed(1)}L`
  : n >= 1000   ? `Rs.${(n / 1000).toFixed(1)}k`
  : `Rs.${n.toLocaleString()}`;

const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const safeGrad = (base: string | undefined, alpha: string): string => {
  if (!base || typeof base !== 'string' || base.length < 4) return '#6366F1' + alpha;
  return base.startsWith('#') ? base + alpha : base;
};

const flatCard = (base: object, extra?: object): object =>
  StyleSheet.flatten([base, IS_IOS ? {} : { elevation: 0, shadowColor: 'transparent' }, extra ?? {}]);

interface MonthlyData { month: string; appointments: number; revenue: number; }
interface TopDoctor   { id: string; name: string; appointments: number; rating: number; revenue: number; specialty?: string; }
interface Stats {
  totalAppointments: number; totalRevenue: number;
  totalUsers: number;        totalDoctors: number;
  growthRate: number;        completionRate: number;
  cancelRate: number;        avgFee: number;
}

const RANK_COLORS = ['#F59E0B', '#9CA3AF', '#CD7C2F'];
const RANK_LABELS = ['1st', '2nd', '3rd'];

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
      <View style={[SK.hdr, { backgroundColor: colors.primary ?? '#6366F1' }]} />
      <View style={{ padding: 16, gap: 14 }}>
        <View style={SK.row}>
          {[0,1].map(i => <View key={i} style={[SK.kpi, { backgroundColor: colors.surface }]} />)}
        </View>
        <View style={SK.row}>
          {[0,1].map(i => <View key={i} style={[SK.kpi, { backgroundColor: colors.surface }]} />)}
        </View>
        <View style={[SK.chart, { backgroundColor: colors.surface }]} />
        <View style={[SK.chart, { backgroundColor: colors.surface, height: 120 }]} />
        {[0,1,2].map(i => <View key={i} style={[SK.doc, { backgroundColor: colors.surface }]} />)}
      </View>
    </Animated.View>
  );
};
const SK = StyleSheet.create({
  hdr:   { height: STATUS_H + 200, borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  row:   { flexDirection: 'row', gap: 12 },
  kpi:   { flex: 1, height: 110, borderRadius: 20 },
  chart: { height: 200, borderRadius: 20 },
  doc:   { height: 72, borderRadius: 16 },
});

// ══════════════════════════════════════════════════════════════════════
// ANIMATED BAR (vertical)
// ══════════════════════════════════════════════════════════════════════
const AnimatedBar: React.FC<{
  pct: number; color: string; isHighlight?: boolean; delay?: number;
}> = ({ pct, color, isHighlight, delay = 0 }) => {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(anim, {
      toValue: Math.max(0, Math.min(1, pct || 0)),
      tension: 50, friction: 9,
      delay, useNativeDriver: false,
    }).start();
  }, [pct]);
  const safeColor = color && color.length > 3 ? color : '#6366F1';
  return (
    <Animated.View style={{
      height: anim.interpolate({ inputRange: [0, 1], outputRange: ['2%', '100%'] }),
      width: '75%', borderRadius: 8,
      backgroundColor: isHighlight ? safeColor : safeColor + '88',
    }} />
  );
};

// ══════════════════════════════════════════════════════════════════════
// PROGRESS BAR (horizontal)
// ══════════════════════════════════════════════════════════════════════
const ProgressBar: React.FC<{
  pct: number; color: string; delay?: number;
}> = ({ pct, color, delay = 0 }) => {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(anim, {
      toValue: Math.max(0, Math.min(1, pct || 0)),
      tension: 50, friction: 10,
      delay, useNativeDriver: false,
    }).start();
  }, [pct]);
  const safeColor = color && color.length > 3 ? color : '#6366F1';
  return (
    <Animated.View style={{
      width: anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
      height: '100%', borderRadius: 6,
      backgroundColor: safeColor,
    }} />
  );
};

// ══════════════════════════════════════════════════════════════════════
// KPI CARD
// ══════════════════════════════════════════════════════════════════════
const KpiCard: React.FC<{
  label: string; value: string; icon: string;
  color: string; sub?: string; index: number;
}> = ({ label, value, icon, color, sub, index }) => {
  const fadeA  = useRef(new Animated.Value(0)).current;
  const scaleA = useRef(new Animated.Value(0.9)).current;
  const safeC  = color && color.length > 3 ? color : '#6366F1';
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA,  { toValue: 1, duration: 350, delay: index * 80, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(scaleA, { toValue: 1, tension: 60, friction: 9, delay: index * 80, useNativeDriver: true } as any),
    ]).start();
  }, []);
  return (
    <Animated.View style={[KP.wrap, { opacity: fadeA, transform: [{ scale: scaleA }] }]}>
      <LinearGradient
        colors={[safeC + 'EE', safeC + 'AA']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={KP.grad}
      >
        <View style={KP.glow} />
        <View style={[KP.iconWrap, { backgroundColor: 'rgba(255,255,255,0.22)' }]}>
          <Ionicons name={icon as any} size={22} color="#FFF" />
        </View>
        <Text style={KP.val}>{value}</Text>
        <Text style={KP.lbl}>{label}</Text>
        {sub && <Text style={KP.sub}>{sub}</Text>}
      </LinearGradient>
    </Animated.View>
  );
};
const KP = StyleSheet.create({
  wrap: { flex: 1 },
  grad: {
    borderRadius: 22, padding: 18, gap: 8, overflow: 'hidden',
    ...(IS_IOS
      ? { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.15, shadowRadius: 14 }
      : { elevation: 0 }),
  },
  glow:    { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.06)', top: -40, right: -30 },
  iconWrap:{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  val:     { color: '#FFF', fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  lbl:     { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '600' },
  sub:     { color: 'rgba(255,255,255,0.65)', fontSize: 10, fontWeight: '500' },
});

// ══════════════════════════════════════════════════════════════════════
// TOP DOCTOR CARD - FIXED: Safe data access & proper null checks
// ══════════════════════════════════════════════════════════════════════
const TopDoctorCard: React.FC<{
  doc: TopDoctor; index: number; maxRevenue: number; colors: any;
}> = ({ doc, index, maxRevenue, colors }) => {
  const fadeA  = useRef(new Animated.Value(0)).current;
  const scaleA = useRef(new Animated.Value(0.88)).current;
  
  // ✅ SAFE: Handle undefined/null values
  const safeName = doc?.name || 'Unknown Doctor';
  const safeRevenue = doc?.revenue || 0;
  const safeAppointments = doc?.appointments || 0;
  const safeRating = doc?.rating || 4.5;
  const safeSpecialty = doc?.specialty || '';
  const safeId = doc?.id || `doc-${index}`;
  
  const revPct = maxRevenue > 0 ? safeRevenue / maxRevenue : 0;
  const rankColor = RANK_COLORS[index] ?? '#6366F1';
  const isCrown   = index === 0;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA,  { toValue: 1, duration: 380, delay: index * 90, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(scaleA, { toValue: 1, tension: 55, friction: 8, delay: index * 90, useNativeDriver: true } as any),
    ]).start();
  }, []);

  return (
    <Animated.View style={[
      TD.wrap,
      { opacity: fadeA, transform: [{ scale: scaleA }] },
      isCrown ? TD.wrapCenter : TD.wrapSide,
    ]}>
      <LinearGradient
        colors={[safeGrad(rankColor, '22'), safeGrad(rankColor, '08'), 'transparent']}
        start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }}
        style={[
          TD.card,
          isCrown && TD.cardCenter,
          { borderColor: rankColor + (isCrown ? '55' : '33') },
          IS_IOS
            ? {
                shadowColor:   rankColor,
                shadowOffset:  { width: 0, height: isCrown ? 8 : 5 },
                shadowOpacity: isCrown ? 0.22 : 0.14,
                shadowRadius:  isCrown ? 16 : 10,
              }
            : { elevation: 0 },
        ]}
      >
        <View style={[TD.glow, { backgroundColor: rankColor + '18' }]} />

        <View style={[TD.rankBadge, { backgroundColor: rankColor + '22', borderColor: rankColor + '55' }]}>
          <Ionicons
            name={index === 0 ? 'trophy' : index === 1 ? 'medal' : 'ribbon'}
            size={10} color={rankColor}
          />
          <Text style={[TD.rankTxt, { color: rankColor }]}>{RANK_LABELS[index]}</Text>
        </View>

        <View style={[TD.avatarRing, { borderColor: rankColor + '80' }]}>
          <LinearGradient
            colors={[safeGrad(rankColor, 'DD'), safeGrad(rankColor, '77')]}
            style={TD.avatar}
          >
            <Text style={TD.avatarTxt}>{safeName.charAt(0).toUpperCase()}</Text>
          </LinearGradient>
        </View>

        <Text style={[TD.name, { color: colors.text }]} numberOfLines={1}>{safeName}</Text>

        {!!safeSpecialty && (
          <Text style={[TD.spec, { color: colors.textTertiary }]} numberOfLines={1}>
            {safeSpecialty}
          </Text>
        )}

        <View style={[TD.divider, { backgroundColor: rankColor + '30' }]} />

        <View style={TD.statsRow}>
          <View style={[TD.statItem, { backgroundColor: '#6366F110' }]}>
            <Ionicons name="calendar-outline" size={9} color="#6366F1" />
            <Text style={[TD.statTxt, { color: '#6366F1' }]}>{safeAppointments}</Text>
          </View>
          <View style={[TD.statItem, { backgroundColor: '#10B98110' }]}>
            <Ionicons name="cash-outline" size={9} color="#10B981" />
            <Text style={[TD.statTxt, { color: '#10B981' }]}>{fmtRev(safeRevenue)}</Text>
          </View>
        </View>

        <View style={TD.ratingRow}>
          {[1,2,3,4,5].map(s => (
            <Ionicons
              key={s}
              name={s <= Math.round(safeRating) ? 'star' : 'star-outline'}
              size={9} color="#F59E0B"
            />
          ))}
          <Text style={TD.ratingVal}>{safeRating.toFixed(1)}</Text>
        </View>

        <View style={[TD.barTrack, { backgroundColor: rankColor + '20' }]}>
          <ProgressBar pct={revPct} color={rankColor} delay={index * 100 + 300} />
        </View>

      </LinearGradient>
    </Animated.View>
  );
};

const TD = StyleSheet.create({
  wrap:       { flex: 1, marginHorizontal: 3 },
  wrapCenter: { marginBottom: 0 },
  wrapSide:   { marginBottom: 16 },
  card:       { borderRadius: 20, padding: 12, alignItems: 'center', gap: 6, overflow: 'hidden', borderWidth: 1.2 },
  cardCenter: { borderWidth: 1.8 },
  glow:       { position: 'absolute', width: 90, height: 90, borderRadius: 45, top: -18, right: -18 },
  rankBadge:  { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, borderWidth: 1, marginTop: 2 },
  rankTxt:    { fontSize: 9, fontWeight: '900', letterSpacing: 0.3 },
  avatarRing: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, padding: 3, marginTop: 4 },
  avatar:     { flex: 1, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  avatarTxt:  { color: '#FFF', fontSize: 19, fontWeight: '900' },
  name:       { fontSize: 12, fontWeight: '800', textAlign: 'center', width: '100%' },
  spec:       { fontSize: 9.5, textAlign: 'center', width: '100%', opacity: 0.7 },
  divider:    { width: '60%', height: 1, borderRadius: 1, marginVertical: 2 },
  statsRow:   { flexDirection: 'row', gap: 4, justifyContent: 'center', flexWrap: 'wrap' },
  statItem:   { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 7 },
  statTxt:    { fontSize: 9, fontWeight: '700' },
  ratingRow:  { flexDirection: 'row', alignItems: 'center', gap: 2 },
  ratingVal:  { color: '#F59E0B', fontSize: 9, fontWeight: '800', marginLeft: 3 },
  barTrack:   { height: 4, width: '100%', borderRadius: 2, overflow: 'hidden' },
});

// ══════════════════════════════════════════════════════════════════════
// MAIN SCREEN - FIXED: Proper doctor name fetching
// ══════════════════════════════════════════════════════════════════════
export const AnalyticsScreen: React.FC = () => {
  const { colors } = useTheme() as any;
  const { user }   = useAuth()  as any;

  const [loading,     setLoading]     = useState(true);
  const [refreshing,  setRefreshing]  = useState(false);
  const [monthlyData, setMonthlyData] = useState<MonthlyData[]>([]);
  const [topDoctors,  setTopDoctors]  = useState<TopDoctor[]>([]);
  const [stats,       setStats]       = useState<Stats>({
    totalAppointments: 0, totalRevenue:   0,
    totalUsers:        0, totalDoctors:   0,
    growthRate:        0, completionRate: 0,
    cancelRate:        0, avgFee:         0,
  });

  const pulseA  = useRef(new Animated.Value(1)).current;
  const fadeA   = useRef(new Animated.Value(0)).current;
  const slideA  = useRef(new Animated.Value(30)).current;
  const hScaleA = useRef(new Animated.Value(0.97)).current;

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
        Animated.timing(fadeA,   { toValue: 1, duration: 400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(slideA,  { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
        Animated.spring(hScaleA, { toValue: 1, tension: 60, friction: 9,  useNativeDriver: true }),
      ]).start();
    }
  }, [loading]);

  // ✅ FIXED: Properly fetch real doctor names from doctors collection
  useEffect(() => {
    let isMounted = true;
    
    const fetchData = async () => {
      try {
        // ✅ FIRST: Fetch all doctors to get their real names
        let doctorsMap: Record<string, any> = {};
        try {
          const doctorsSnap = await getDocs(collection(db, 'doctors'));
          doctorsSnap.forEach(doc => {
            const data = doc.data();
            doctorsMap[doc.id] = {
              name: data.fullName || data.name || 'Unknown Doctor',
              specialty: data.specialization || data.specialty || '',
              rating: data.rating || 4.5,
              ...data
            };
          });
          console.log('✅ Fetched doctors:', Object.keys(doctorsMap).length);
        } catch (docError) {
          console.error('Error fetching doctors:', docError);
        }

        const q = query(collection(db, 'appointments'), orderBy('createdAt', 'desc'));
        
        const unsub = onSnapshot(q, async (snap) => {
          if (!isMounted) return;
          
          try {
            const now         = new Date();
            const curMonthIdx = now.getMonth();

            const monthlyStats: Record<string, { appointments: number; revenue: number }> = {};
            // ✅ FIXED: Store doctor stats with proper name lookup
            const doctorStats:  Record<string, { 
              id: string;
              name: string; 
              appointments: number; 
              revenue: number; 
              specialty?: string;
              rating?: number;
            }> = {};

            let totalRevenue   = 0;
            let completedCount = 0;
            let cancelledCount = 0;

            snap.forEach(d => {
              try {
                const x    = d.data() as any;
                const date = x.createdAt?.toDate ? x.createdAt.toDate() : new Date();
                const key  = MONTH_NAMES[date.getMonth()];

                if (!monthlyStats[key]) monthlyStats[key] = { appointments: 0, revenue: 0 };
                monthlyStats[key].appointments++;
                monthlyStats[key].revenue += (x.fee || 0);

                // ✅ FIXED: Use doctorId from appointment to lookup real name
                if (x.doctorId) {
                  if (!doctorStats[x.doctorId]) {
                    // ✅ PRIORITY: Get name from doctors collection, fallback to appointment data
                    const doctorInfo = doctorsMap[x.doctorId] || {};
                    doctorStats[x.doctorId] = { 
                      id: x.doctorId,
                      name: doctorInfo.name || x.doctorName || 'Unknown Doctor', 
                      appointments: 0, 
                      revenue: 0, 
                      specialty: doctorInfo.specialty || doctorInfo.specialization || x.specialty || '',
                      rating: doctorInfo.rating || 4.5
                    };
                  }
                  doctorStats[x.doctorId].appointments++;
                  doctorStats[x.doctorId].revenue += (x.fee || 0);
                }

                totalRevenue += (x.fee || 0);
                if (x.status === 'completed') completedCount++;
                if (x.status === 'cancelled') cancelledCount++;
              } catch (itemError) {
                console.warn('Error processing appointment item:', itemError);
              }
            });

            const recent: MonthlyData[] = [];
            for (let i = 5; i >= 0; i--) {
              const idx  = (curMonthIdx - i + 12) % 12;
              const name = MONTH_NAMES[idx];
              recent.push({
                month:        name,
                appointments: monthlyStats[name]?.appointments || 0,
                revenue:      monthlyStats[name]?.revenue      || 0,
              });
            }

            const total    = snap.size;
            const cur      = recent[5]?.appointments || 0;
            const prev     = recent[4]?.appointments || 0;
            const growth   = prev > 0 ? Math.round(((cur - prev) / prev) * 100) : 0;
            const avgFee   = completedCount > 0 ? Math.round(totalRevenue / completedCount) : 0;
            const compRate = total > 0 ? Math.round((completedCount / total) * 100) : 0;
            const canRate  = total > 0 ? Math.round((cancelledCount / total) * 100) : 0;

            let uCount = 0, dCount = 0;
            let topDocs: TopDoctor[] = [];

            try {
              const [uSnap, dSnap] = await Promise.all([
                getDocs(collection(db, 'users')),
                getDocs(collection(db, 'doctors')),
              ]);
              
              uCount = uSnap.size;
              dCount = dSnap.size;

              // ✅ FIXED: Build top doctors from doctorStats (which has real names)
              const sortedDoctors = Object.values(doctorStats)
                .sort((a: any, b: any) => (b?.revenue || 0) - (a?.revenue || 0))
                .slice(0, 3);
              
              topDocs = sortedDoctors.map((d: any) => ({
                id: d.id || 'unknown',
                name: d.name || 'Unknown Doctor',
                appointments: d.appointments || 0,
                revenue: d.revenue || 0,
                rating: d.rating || 4.5,
                specialty: d.specialty || '',
              }));
              
              console.log('✅ Top doctors:', topDocs.map(d => ({ name: d.name, revenue: d.revenue })));
                
            } catch (fetchError) {
              console.error('Error fetching users/doctors:', fetchError);
            }

            if (isMounted) {
              setMonthlyData(recent);
              setTopDoctors(topDocs);
              setStats({
                totalAppointments: total, 
                totalRevenue,
                totalUsers: uCount,       
                totalDoctors: dCount,
                growthRate: growth,       
                completionRate: compRate,
                cancelRate: canRate,      
                avgFee,
              });
              setLoading(false);
              setRefreshing(false);
            }
          } catch (processError) {
            console.error('Error processing snapshot:', processError);
            if (isMounted) {
              setLoading(false);
              setRefreshing(false);
            }
          }
        }, (err) => { 
          console.error('Firestore subscription error:', err);
          if (isMounted) {
            setLoading(false);
            setRefreshing(false);
          }
        });

        return unsub;
      } catch (setupError) {
        console.error('Error setting up Firestore listener:', setupError);
        setLoading(false);
        return () => {};
      }
    };

    const unsubscribePromise = fetchData();
    
    return () => {
      isMounted = false;
      unsubscribePromise.then(unsub => {
        if (typeof unsub === 'function') unsub();
      });
    };
  }, []);

  const onRefresh = () => setRefreshing(true);
  const maxAppt   = Math.max(...monthlyData.map(d => d.appointments), 1);
  const maxRev    = Math.max(...monthlyData.map(d => d.revenue),      1);
  const maxDocRev = topDoctors.length > 0 && topDoctors[0]?.revenue 
    ? Math.max(topDoctors[0].revenue, 1) 
    : 1;
  const curMIdx   = new Date().getMonth();

  if (user?.role !== 'admin') {
    return (
      <View style={[S.center, { backgroundColor: colors.background }]}>
        <View style={[S.lockWrap, { backgroundColor: '#EF444414' }]}>
          <Ionicons name="lock-closed" size={40} color="#EF4444" />
        </View>
        <Text style={[S.guardTitle, { color: colors.text }]}>Access Denied</Text>
        <Text style={[S.guardSub,   { color: colors.textSecondary }]}>Admin only area</Text>
      </View>
    );
  }

  if (loading) return <Skeleton colors={colors} />;

  const ratesCardStyle = flatCard(S.ratesCard);
  const chartCardStyle = flatCard(S.chartCard);
  const tableCardStyle = flatCard(S.tableCard);

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>

      <Animated.View style={{ transform: [{ scale: hScaleA }] }}>
        <LinearGradient
          colors={[
            safeGrad(colors.primary, 'FF'),
            safeGrad(colors.primaryDark ?? colors.primary, 'BB'),
          ]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.glow1} pointerEvents="none" />
          <View style={S.glow2} pointerEvents="none" />
          <View style={S.glow3} pointerEvents="none" />

          <View style={S.hdrTop}>
            <View style={{ flex: 1 }}>
              <Text style={S.hdrTitle}>Analytics</Text>
              <View style={S.hdrSubRow}>
                <Animated.View style={[S.liveDot, { transform: [{ scale: pulseA }] }]} />
                <Text style={S.hdrSub}>Real-time · Live data</Text>
              </View>
            </View>
            <View style={[S.liveChip, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
              <Animated.View style={[S.liveChipDot, { transform: [{ scale: pulseA }] }]} />
              <Text style={S.liveChipTxt}>LIVE</Text>
            </View>
          </View>

          <View style={S.hdrStrip}>
            {[
              { label: 'Appointments', value: String(stats.totalAppointments), icon: 'calendar'         },
              { label: 'Revenue',      value: fmtRev(stats.totalRevenue),      icon: 'cash'             },
              { label: 'Completion',   value: `${stats.completionRate}%`,      icon: 'checkmark-circle' },
              { label: 'Growth',       value: `${stats.growthRate > 0 ? '+' : ''}${stats.growthRate}%`, icon: 'trending-up' },
            ].map((h, i) => (
              <View key={i} style={S.hdrChip}>
                <Ionicons name={h.icon as any} size={12} color="rgba(255,255,255,0.7)" />
                <Text style={S.hdrChipVal}>{h.value}</Text>
                <Text style={S.hdrChipLbl}>{h.label}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>
      </Animated.View>

      <Animated.ScrollView
        style={[S.scroll, { opacity: fadeA, transform: [{ translateY: slideA }] }]}
        contentContainerStyle={[S.content, { paddingBottom: TAB_H + 24 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <View style={S.kpiRow}>
          <KpiCard index={0} icon="calendar"    color="#6366F1" label="Appointments"  value={String(stats.totalAppointments)} sub="All time" />
          <KpiCard index={1} icon="cash"        color="#10B981" label="Total Revenue" value={fmtRev(stats.totalRevenue)}      sub="Completed only" />
        </View>
        <View style={S.kpiRow}>
          <KpiCard index={2} icon="people"      color="#06B6D4" label="Total Users"  value={String(stats.totalUsers)}   sub="Registered" />
          <KpiCard index={3} icon="medkit"      color="#8B5CF6" label="Doctors"      value={String(stats.totalDoctors)} sub="On platform" />
        </View>
        <View style={S.kpiRow}>
          <KpiCard index={4} icon="stats-chart" color="#F59E0B" label="Avg. Fee"     value={fmtRev(stats.avgFee)} sub="Per completed" />
          <KpiCard index={5}
            icon="trending-up"
            color={stats.growthRate >= 0 ? '#10B981' : '#EF4444'}
            label="Growth"
            value={`${stats.growthRate > 0 ? '+' : ''}${stats.growthRate}%`}
            sub="vs last month"
          />
        </View>

        <Text style={[S.secTitle, { color: colors.text }]}>Performance Rates</Text>
        <GlassmorphicCard style={ratesCardStyle}>
          {[
            { label: 'Completion Rate', value: stats.completionRate, color: '#10B981', icon: 'checkmark-done-circle' },
            { label: 'Cancel Rate',     value: stats.cancelRate,     color: '#EF4444', icon: 'close-circle'          },
            { label: 'Active Rate',     value: Math.max(0, 100 - stats.completionRate - stats.cancelRate), color: '#F59E0B', icon: 'time' },
          ].map((r, i) => (
            <View key={i} style={S.rateRow}>
              <View style={[S.rateIconWrap, { backgroundColor: r.color + '14' }]}>
                <Ionicons name={r.icon as any} size={14} color={r.color} />
              </View>
              <Text style={[S.rateLbl, { color: colors.text }]}>{r.label}</Text>
              <View style={[S.rateTrack, { backgroundColor: colors.border + '60' }]}>
                <ProgressBar pct={r.value / 100} color={r.color} delay={i * 100} />
              </View>
              <Text style={[S.rateVal, { color: r.color }]}>{r.value}%</Text>
            </View>
          ))}
        </GlassmorphicCard>

        <Text style={[S.secTitle, { color: colors.text }]}>Monthly Appointments</Text>
        <GlassmorphicCard style={chartCardStyle}>
          <View style={S.chartInner}>
            <View style={S.yAxis}>
              {[maxAppt, Math.round(maxAppt * 0.5), 0].map((v, i) => (
                <Text key={i} style={[S.yLbl, { color: colors.textTertiary }]}>{v}</Text>
              ))}
            </View>
            <View style={S.bars}>
              {monthlyData.map((item, i) => {
                const isNow = MONTH_NAMES.indexOf(item.month) === curMIdx;
                return (
                  <View key={i} style={S.barCol}>
                    <View style={[S.barTrackV, { backgroundColor: (colors.primary ?? '#6366F1') + '10' }]}>
                      <AnimatedBar
                        pct={item.appointments / maxAppt}
                        color={isNow ? '#6366F1' : (colors.primary ?? '#6366F1')}
                        isHighlight={isNow}
                        delay={i * 60}
                      />
                    </View>
                    <Text style={[S.barMonthLbl, {
                      color:      isNow ? (colors.primary ?? '#6366F1') : (colors.textTertiary ?? '#9CA3AF'),
                      fontWeight: isNow ? '800' : '500',
                    }]}>{item.month[0]}</Text>
                    <Text style={[S.barCountLbl, { color: isNow ? (colors.primary ?? '#6366F1') : (colors.textSecondary ?? '#6B7280') }]}>
                      {item.appointments || ''}
                    </Text>
                    {isNow && <View style={[S.barNowDot, { backgroundColor: colors.primary ?? '#6366F1' }]} />}
                  </View>
                );
              })}
            </View>
          </View>
          <View style={[S.chartLegend, { borderTopColor: (colors.border ?? '#E5E7EB') + '40' }]}>
            <View style={[S.legendDot, { backgroundColor: colors.primary ?? '#6366F1' }]} />
            <Text style={[S.legendTxt, { color: colors.textSecondary }]}>Appointments per month</Text>
            <View style={[S.legendDot, { backgroundColor: '#6366F1', marginLeft: 12 }]} />
            <Text style={[S.legendTxt, { color: colors.textSecondary }]}>Current month</Text>
          </View>
        </GlassmorphicCard>

        <Text style={[S.secTitle, { color: colors.text }]}>Revenue Trend</Text>
        <GlassmorphicCard style={chartCardStyle}>
          <View style={S.chartInner}>
            <View style={S.yAxis}>
              {[fmtRev(maxRev), fmtRev(maxRev * 0.5), '0'].map((v, i) => (
                <Text key={i} style={[S.yLbl, { color: colors.textTertiary, fontSize: 8 }]}>{v}</Text>
              ))}
            </View>
            <View style={S.bars}>
              {monthlyData.map((item, i) => {
                const isNow = MONTH_NAMES.indexOf(item.month) === curMIdx;
                return (
                  <View key={i} style={S.barCol}>
                    <View style={[S.barTrackV, { backgroundColor: '#10B98110' }]}>
                      <AnimatedBar pct={item.revenue / maxRev} color="#10B981" isHighlight={isNow} delay={i * 60} />
                    </View>
                    <Text style={[S.barMonthLbl, {
                      color:      isNow ? '#10B981' : (colors.textTertiary ?? '#9CA3AF'),
                      fontWeight: isNow ? '800' : '500',
                    }]}>{item.month[0]}</Text>
                    <Text style={[S.barCountLbl, { color: isNow ? '#10B981' : (colors.textSecondary ?? '#6B7280'), fontSize: 8 }]}>
                      {item.revenue > 0 ? `${(item.revenue / 1000).toFixed(0)}k` : ''}
                    </Text>
                    {isNow && <View style={[S.barNowDot, { backgroundColor: '#10B981' }]} />}
                  </View>
                );
              })}
            </View>
          </View>
          <View style={[S.chartLegend, { borderTopColor: (colors.border ?? '#E5E7EB') + '40' }]}>
            <View style={[S.legendDot, { backgroundColor: '#10B981' }]} />
            <Text style={[S.legendTxt, { color: colors.textSecondary }]}>Revenue (Rs.) per month</Text>
          </View>
        </GlassmorphicCard>

        <Text style={[S.secTitle, { color: colors.text }]}>Month-by-Month</Text>
        <GlassmorphicCard style={tableCardStyle}>
          <View style={[S.tableRow, S.tableHdrRow, { backgroundColor: (colors.primary ?? '#6366F1') + '14' }]}>
            <Text style={[S.tableHdrTxt, { color: colors.primary, flex: 1 }]}>Month</Text>
            <Text style={[S.tableHdrTxt, { color: colors.primary, width: 80, textAlign: 'right' }]}>Appts</Text>
            <Text style={[S.tableHdrTxt, { color: colors.primary, width: 90, textAlign: 'right' }]}>Revenue</Text>
          </View>
          {[...monthlyData].reverse().map((item, i) => {
            const isNow  = MONTH_NAMES.indexOf(item.month) === curMIdx;
            const isEven = i % 2 === 0;
            return (
              <View key={i} style={[
                S.tableRow,
                { backgroundColor: isNow
                    ? (colors.primary ?? '#6366F1') + '0C'
                    : isEven
                      ? (colors.surface ?? '#F9FAFB') + '60'
                      : 'transparent',
                },
              ]}>
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  {isNow && (
                    <View style={[S.nowTag, { backgroundColor: colors.primary }]}>
                      <Text style={S.nowTxt}>NOW</Text>
                    </View>
                  )}
                  <Text style={[S.tableTxt, { color: isNow ? colors.primary : colors.text, fontWeight: isNow ? '800' : '500' }]}>
                    {item.month}
                  </Text>
                </View>
                <Text style={[S.tableTxt, { color: isNow ? colors.primary : colors.textSecondary, width: 80, textAlign: 'right', fontWeight: isNow ? '800' : '500' }]}>
                  {item.appointments}
                </Text>
                <Text style={[S.tableTxt, { color: isNow ? '#10B981' : colors.textSecondary, width: 90, textAlign: 'right', fontWeight: isNow ? '800' : '500' }]}>
                  {fmtRev(item.revenue)}
                </Text>
              </View>
            );
          })}
        </GlassmorphicCard>

        {topDoctors && topDoctors.length > 0 ? (
          <>
            <View style={S.docSecHdr}>
              <Text style={[S.secTitle, { color: colors.text, marginBottom: 0 }]}>
                Top Performing Doctors
              </Text>
              <View style={[S.docSecBadge, { backgroundColor: (colors.primary ?? '#6366F1') + '14' }]}>
                <Ionicons name="trophy" size={11} color={colors.primary ?? '#6366F1'} />
                <Text style={[S.docSecBadgeTxt, { color: colors.primary ?? '#6366F1' }]}>
                  Top {Math.min(topDoctors.length, 3)}
                </Text>
              </View>
            </View>

            <View style={S.podiumRow}>
              {topDoctors[1] ? (
                <TopDoctorCard doc={topDoctors[1]} index={1} maxRevenue={maxDocRev} colors={colors} />
              ) : <View style={TD.wrap} />}
              
              {topDoctors[0] ? (
                <TopDoctorCard doc={topDoctors[0]} index={0} maxRevenue={maxDocRev} colors={colors} />
              ) : <View style={TD.wrap} />}
              
              {topDoctors[2] ? (
                <TopDoctorCard doc={topDoctors[2]} index={2} maxRevenue={maxDocRev} colors={colors} />
              ) : <View style={TD.wrap} />}
            </View>
          </>
        ) : (
          <View style={[S.emptyPodium, { backgroundColor: colors.surface }]}>
            <Ionicons name="medkit-outline" size={40} color={colors.textTertiary} />
            <Text style={[S.emptyPodiumTxt, { color: colors.textSecondary }]}>
              No doctor data available
            </Text>
          </View>
        )}

        <View style={S.summaryRow}>
          <View style={[S.summaryChip, { backgroundColor: '#EF444414' }]}>
            <Ionicons name="close-circle" size={14} color="#EF4444" />
            <Text style={[S.summaryTxt, { color: '#EF4444' }]}>{stats.cancelRate}% cancel rate</Text>
          </View>
          <View style={[S.summaryChip, { backgroundColor: '#10B98114' }]}>
            <Ionicons name="trending-up" size={14} color="#10B981" />
            <Text style={[S.summaryTxt, { color: '#10B981' }]}>{stats.completionRate}% completion</Text>
          </View>
        </View>

      </Animated.ScrollView>
    </View>
  );
};

const S = StyleSheet.create({
  root:       { flex: 1 },
  center:     { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  lockWrap:   { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  guardTitle: { fontSize: 20, fontWeight: '800' },
  guardSub:   { fontSize: 13 },

  hdr: {
    paddingTop: STATUS_H + 12, paddingHorizontal: 20, paddingBottom: 0,
    borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden',
    ...(IS_IOS
      ? { shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.22, shadowRadius: 20 }
      : { elevation: 0 }),
  },
  glow1:       { position: 'absolute', width: 240, height: 240, borderRadius: 120, backgroundColor: 'rgba(255,255,255,0.07)', top: -80, right: -60 },
  glow2:       { position: 'absolute', width: 160, height: 160, borderRadius: 80,  backgroundColor: 'rgba(255,255,255,0.04)', bottom: 10, left: -50 },
  glow3:       { position: 'absolute', width: 100, height: 100, borderRadius: 50,  backgroundColor: 'rgba(255,255,255,0.03)', top: 20, left: SW * 0.4 },
  hdrTop:      { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  hdrTitle:    { color: '#FFF', fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  hdrSubRow:   { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  hdrSub:      { color: 'rgba(255,255,255,0.72)', fontSize: 12 },
  liveDot:     { width: 6, height: 6, borderRadius: 3, backgroundColor: '#4ADE80' },
  liveChip:    { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  liveChipDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#4ADE80' },
  liveChipTxt: { color: '#FFF', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  hdrStrip:    { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.15)' },
  hdrChip:     { flex: 1, alignItems: 'center', gap: 3 },
  hdrChipVal:  { color: '#FFF', fontSize: 13, fontWeight: '800' },
  hdrChipLbl:  { color: 'rgba(255,255,255,0.6)', fontSize: 9, fontWeight: '500', textAlign: 'center' },

  scroll:   { flex: 1 },
  content:  { paddingHorizontal: 16, paddingTop: 20 },
  kpiRow:   { flexDirection: 'row', gap: 12, marginBottom: 12 },
  secTitle: { fontSize: 17, fontWeight: '800', marginBottom: 12, marginTop: 8, letterSpacing: -0.2 },

  ratesCard:   { padding: 16, gap: 14, marginBottom: 20 },
  rateRow:     { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rateIconWrap:{ width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  rateLbl:     { width: 110, fontSize: 12, fontWeight: '600' },
  rateTrack:   { flex: 1, height: 7, borderRadius: 4, overflow: 'hidden' },
  rateVal:     { width: 38, fontSize: 12, fontWeight: '800', textAlign: 'right' },

  chartCard:   { padding: 14, marginBottom: 20 },
  chartInner:  { flexDirection: 'row', height: 160 },
  yAxis:       { width: 32, justifyContent: 'space-between', alignItems: 'flex-end', paddingRight: 4, paddingVertical: 4 },
  yLbl:        { fontSize: 9, fontWeight: '500' },
  bars:        { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  barCol:      { flex: 1, alignItems: 'center', gap: 3, height: '100%', justifyContent: 'flex-end' },
  barTrackV:   { flex: 1, width: '75%', borderRadius: 8, overflow: 'hidden', justifyContent: 'flex-end', alignItems: 'center' },
  barMonthLbl: { fontSize: 9, fontWeight: '600' },
  barCountLbl: { fontSize: 9, fontWeight: '700' },
  barNowDot:   { width: 4, height: 4, borderRadius: 2 },
  chartLegend: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 10, marginTop: 8, borderTopWidth: 1 },
  legendDot:   { width: 8, height: 8, borderRadius: 4 },
  legendTxt:   { fontSize: 10, fontWeight: '500' },

  tableCard:   { padding: 0, overflow: 'hidden', marginBottom: 20 },
  tableRow:    { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10 },
  tableHdrRow: { paddingVertical: 11 },
  tableHdrTxt: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  tableTxt:    { fontSize: 13 },
  nowTag:      { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5 },
  nowTxt:      { color: '#FFF', fontSize: 7, fontWeight: '900', letterSpacing: 0.8 },

  docSecHdr:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 14 },
  docSecBadge:   { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  docSecBadgeTxt:{ fontSize: 11, fontWeight: '700' },
  podiumRow:     { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 20 },
  
  emptyPodium:   { 
    alignItems: 'center', 
    justifyContent: 'center', 
    padding: 40, 
    borderRadius: 20, 
    marginBottom: 20,
    gap: 12 
  },
  emptyPodiumTxt:{ fontSize: 14, fontWeight: '600' },

  summaryRow:  { flexDirection: 'row', gap: 10, marginTop: 8, marginBottom: 8 },
  summaryChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12, borderRadius: 14 },
  summaryTxt:  { fontSize: 12, fontWeight: '700' },
});