// src/screens/doctor/DoctorDashboardScreen.tsx
import React, {
  useState, useEffect, useMemo, useRef,
} from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, Animated, Easing,
  Dimensions, Platform, StatusBar, Image,
} from 'react-native';
import { Ionicons }         from '@expo/vector-icons';
import { LinearGradient }   from 'expo-linear-gradient';
// @ts-ignore — useTheme type import issue
import { useTheme }         from '../../context/ThemeContext';
// @ts-ignore — useAuth type import issue
import { useAuth }          from '../../context/AuthContext';
// @ts-ignore — GlassmorphicCard type import issue
import { GlassmorphicCard } from '../../components/GlassmorphicCard';
// @ts-ignore — StatusBadge type import issue
import { StatusBadge }      from '../../components/StatusBadge';
import { db }               from '../../firebase/config';
import {
  collection, query, where, onSnapshot, doc,
  orderBy, limit, getDocs,
} from 'firebase/firestore';

const { width: SW } = Dimensions.get('window');
const PAD      = 16;
const GAP      = 10;
const CARD_W   = (SW - PAD * 2 - GAP) / 2;
const CARD_H   = 180;
const QA_H     = 170;
const CHART_H  = 120;
const IS_IOS   = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

type AptStatus = 'confirmed'|'pending'|'completed'|'cancelled';
interface TodayApt   { id:string; patientName:string; time:string; type:string; status:AptStatus; }
interface Activity   { id:string; patientName:string; status:AptStatus; time:string; }
interface WeeklyData { day:string; count:number; }
interface Stats {
  todayCount:number; pendingCount:number;
  totalPatients:number; monthlyEarnings:number; completedToday:number;
}

const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'] as const;

const S_META: Record<AptStatus,{color:string; icon:string}> = {
  confirmed: { color:'#10B981', icon:'checkmark-circle'      },
  pending:   { color:'#F59E0B', icon:'time'                  },
  completed: { color:'#6366F1', icon:'checkmark-done-circle' },
  cancelled: { color:'#EF4444', icon:'close-circle'          },
};

// ── Animated counter ──────────────────────────────
function useCount(target: number, run: boolean) {
  const [n, setN] = useState(run ? 0 : target);
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!run) { setN(target); return; }
    a.setValue(0);
    Animated.timing(a, {
      toValue: target, duration: 900,
      easing: Easing.out(Easing.exp), useNativeDriver: false,
    }).start();
    const id = a.addListener(({ value }) => setN(Math.round(value)));
    return () => a.removeListener(id);
  }, [target]);
  return n;
}

// ══════════════════════════════════════════════════
// DOCTOR AVATAR
// ══════════════════════════════════════════════════
const DoctorAvatar: React.FC<{ url: string|null; initial: string }> = ({ url, initial }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [url]);
  if (url && !failed) {
    return (
      <Image key={url} source={{ uri: url }}
        style={av.img} resizeMode="cover"
        onError={() => setFailed(true)} />
    );
  }
  return (
    <View style={av.fallback}>
      <Text style={av.letter}>{initial}</Text>
    </View>
  );
};
const av = StyleSheet.create({
  img:      { width: 48, height: 48, borderRadius: 24 },
  fallback: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  letter:   { color: '#FFF', fontSize: 21, fontWeight: '800' },
});

// ══════════════════════════════════════════════════
// STAT CARD — CIRCULAR ICON BACKGROUND
// ══════════════════════════════════════════════════
const StatCard: React.FC<{
  icon:string; iconColor:string; bg:string;
  line1:string; line2:string; value:number|string;
  animated?:boolean; colors:any; onPress?:()=>void;
}> = ({ icon, iconColor, bg, line1, line2, value, animated, colors, onPress }) => {
  const num  = typeof value === 'number' ? value : 0;
  const disp = useCount(num, !!animated);
  const sc   = useRef(new Animated.Value(1)).current;

  return (
    <Animated.View style={{ width: CARD_W, transform: [{ scale: sc }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn ={() => Animated.spring(sc, { toValue: 0.94, useNativeDriver: true, speed: 50 }).start()}
        onPressOut={() => Animated.spring(sc, { toValue: 1,    useNativeDriver: true, speed: 20 }).start()}
        activeOpacity={1}
        style={[SC.card, {
          // @ts-ignore — colors.card may not exist in theme type
          backgroundColor: colors.card ?? colors.surface,
          borderColor: colors.border,
          // ✅ iOS shadow only — zero elevation on Android
          ...(IS_IOS ? {
            shadowColor: iconColor,
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.12,
            shadowRadius: 14,
          } : { elevation: 0 }),
        }]}
      >
        {/* CIRCULAR ICON BACKGROUND */}
        <View style={[SC.iconCircle, { backgroundColor: bg }]}>
          <Ionicons name={icon as any} size={24} color={iconColor} />
        </View>
        <Text style={[SC.val, { color: colors.text }]}
          numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {animated && typeof value === 'number' ? disp : value}
        </Text>
        <Text style={[SC.lbl1, { color: colors.textSecondary }]} numberOfLines={1}>{line1}</Text>
        <Text style={[SC.lbl2, { color: colors.textTertiary  }]} numberOfLines={1}>{line2}</Text>
        <View style={[SC.bar, { backgroundColor: iconColor }]} />
      </TouchableOpacity>
    </Animated.View>
  );
};
const SC = StyleSheet.create({
  card:      { height: CARD_H, borderRadius: 22, borderWidth: 1, padding: 16, alignItems: 'center', justifyContent: 'center', gap: 6, overflow: 'hidden' },
  iconCircle:{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  val:       { fontSize: 30, fontWeight: '900', letterSpacing: -0.5, textAlign: 'center' },
  lbl1:      { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  lbl2:      { fontSize: 11, fontWeight: '400', textAlign: 'center' },
  bar:       { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3, borderRadius: 2 },
});

// ══════════════════════════════════════════════════
// QUICK ACTION CARD — flat, no Android shadow
// ══════════════════════════════════════════════════
const QACard: React.FC<{
  icon:string; color:string; bg:string;
  label:string; sublabel:string;
  badge?:number; onPress:()=>void; colors:any;
}> = ({ icon, color, bg, label, sublabel, badge, onPress, colors }) => {
  const sc = useRef(new Animated.Value(1)).current;
  return (
    <Animated.View style={{ width: CARD_W, transform: [{ scale: sc }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn ={() => Animated.spring(sc, { toValue: 0.94, useNativeDriver: true, speed: 50 }).start()}
        onPressOut={() => Animated.spring(sc, { toValue: 1,    useNativeDriver: true, speed: 20 }).start()}
        activeOpacity={1}
        style={[QC.card, {
          // @ts-ignore — colors.card may not exist in theme type
          backgroundColor: colors.card ?? colors.surface,
          borderColor: colors.border,
          ...(IS_IOS ? {
            shadowColor: color,
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.10,
            shadowRadius: 14,
          } : { elevation: 0 }),
        }]}
      >
        {/* Icon */}
        <View style={[QC.iconWrap, { backgroundColor: bg }]}>
          <Ionicons name={icon as any} size={26} color={color} />
          {badge != null && badge > 0 && (
            <View style={QC.badge}>
              <Text style={QC.badgeTxt}>{badge > 9 ? '9+' : badge}</Text>
            </View>
          )}
        </View>
        {/* Text */}
        <View style={QC.textArea}>
          <Text style={[QC.lbl, { color: colors.text }]} numberOfLines={1}>{label}</Text>
          <Text style={[QC.sub, { color: colors.textSecondary }]} numberOfLines={1}>{sublabel}</Text>
        </View>
        {/* Arrow pill */}
        <View style={[QC.arrow, { backgroundColor: color + '18' }]}>
          <Ionicons name="chevron-forward" size={14} color={color} />
        </View>
        {/* Bottom accent */}
        <View style={[QC.accent, { backgroundColor: color }]} />
      </TouchableOpacity>
    </Animated.View>
  );
};
const QC = StyleSheet.create({
  card:     { height: QA_H, borderRadius: 22, borderWidth: 1, padding: 16, justifyContent: 'space-between', overflow: 'hidden' },
  iconWrap: { width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  badge:    { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFF', paddingHorizontal: 2 },
  badgeTxt: { color: '#FFF', fontSize: 9, fontWeight: '800' },
  textArea: { gap: 2 },
  lbl:      { fontSize: 14, fontWeight: '800' },
  sub:      { fontSize: 11, fontWeight: '400' },
  arrow:    { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-end' },
  accent:   { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3 },
});

// ══════════════════════════════════════════════════
// BAR CHART — clean, no shadows
// ══════════════════════════════════════════════════
const BarChart: React.FC<{
  data: WeeklyData[]; todayKey: string; colors: any; primary: string;
}> = ({ data, todayKey, colors, primary }) => {
  const max   = Math.max(...data.map(d => d.count), 1);
  const anims = useRef(data.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    anims.forEach(a => a.setValue(0));
    Animated.stagger(60,
      data.map((d, i) => Animated.spring(anims[i], {
        toValue: d.count / max, tension: 55, friction: 9, useNativeDriver: false,
      }))
    ).start();
  }, [data]);

  return (
    <View style={BC.root}>
      {data.map((d, i) => {
        const today = d.day === todayKey;
        const interpH = anims[i].interpolate({
          inputRange: [0, 1], outputRange: [4, CHART_H],
        });
        return (
          <View key={i} style={BC.col}>
            {d.count > 0 && (
              <Text style={[BC.cnt, { color: today ? primary : colors.textTertiary }]}>
                {d.count}
              </Text>
            )}
            <View style={[BC.track, { backgroundColor: primary + '12', height: CHART_H }]}>
              <Animated.View style={{ height: interpH, width: '100%', borderRadius: 8, overflow: 'hidden' }}>
                <LinearGradient
                  colors={today ? [primary, primary + 'BB'] : [primary + '70', primary + '25']}
                  start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }}
                  style={StyleSheet.absoluteFillObject}
                />
              </Animated.View>
            </View>
            <Text style={[BC.day, {
              color: today ? primary : colors.textTertiary,
              fontWeight: today ? '800' : '500',
            }]}>{d.day[0]}</Text>
            {today && <View style={[BC.dot, { backgroundColor: primary }]} />}
          </View>
        );
      })}
    </View>
  );
};
const BC = StyleSheet.create({
  root:  { flexDirection: 'row', alignItems: 'flex-end', gap: 6, paddingTop: 4, paddingBottom: 4 },
  col:   { flex: 1, alignItems: 'center', gap: 5 },
  cnt:   { fontSize: 9, fontWeight: '700' },
  track: { width: '85%', borderRadius: 8, justifyContent: 'flex-end', overflow: 'hidden' },
  day:   { fontSize: 11 },
  dot:   { width: 4, height: 4, borderRadius: 2 },
});

// ══════════════════════════════════════════════════
// APPOINTMENT ROW CARD
// ══════════════════════════════════════════════════
const AptRow: React.FC<{ apt: TodayApt; colors: any }> = ({ apt, colors }) => {
  const m = S_META[apt.status];
  return (
    <View style={[AR.card, {
      // @ts-ignore — colors.card may not exist in theme type
      backgroundColor: colors.card ?? colors.surface,
      borderColor: colors.border,
    }]}>
      <View style={[AR.strip, { backgroundColor: m.color }]} />
      <View style={[AR.timePill, { backgroundColor: m.color + '14' }]}>
        <Ionicons name="time-outline" size={10} color={m.color} />
        <Text style={[AR.timeTxt, { color: m.color }]}>{apt.time}</Text>
      </View>
      <View style={AR.info}>
        <Text style={[AR.name, { color: colors.text }]} numberOfLines={1}>{apt.patientName}</Text>
        <Text style={[AR.type, { color: colors.textSecondary }]} numberOfLines={1}>{apt.type}</Text>
      </View>
      <View style={[AR.statusDot, { backgroundColor: m.color + '18', borderColor: m.color + '40' }]}>
        <View style={[AR.dotInner, { backgroundColor: m.color }]} />
        <Text style={[AR.statusTxt, { color: m.color }]}>
          {apt.status.charAt(0).toUpperCase() + apt.status.slice(1)}
        </Text>
      </View>
    </View>
  );
};
const AR = StyleSheet.create({
  card:      { flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1, overflow: 'hidden', marginBottom: 8, paddingVertical: 14, paddingRight: 14 },
  strip:     { width: 4, alignSelf: 'stretch', marginRight: 12, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  timePill:  { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 10, marginRight: 10, minWidth: 72 },
  timeTxt:   { fontSize: 11, fontWeight: '700' },
  info:      { flex: 1 },
  name:      { fontSize: 14, fontWeight: '700' },
  type:      { fontSize: 11, marginTop: 2, textTransform: 'capitalize' },
  statusDot: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  dotInner:  { width: 6, height: 6, borderRadius: 3 },
  statusTxt: { fontSize: 11, fontWeight: '700' },
});

// ══════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════
export const DoctorDashboardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  // @ts-ignore — useTheme may return any
  const { colors } = useTheme();
  // @ts-ignore — useAuth may return any
  const { user }   = useAuth();

  const [apts,        setApts]        = useState<TodayApt[]>([]);
  const [activity,    setActivity]    = useState<Activity[]>([]);
  const [weekly,      setWeekly]      = useState<WeeklyData[]>(DAYS.map(d => ({ day: d, count: 0 })));
  const [stats,       setStats]       = useState<Stats>({
    todayCount: 0, pendingCount: 0,
    totalPatients: 0, monthlyEarnings: 0, completedToday: 0,
  });
  const [notifs,      setNotifs]      = useState(0);
  const [cap,         setCap]         = useState(0);
  const [loading,     setLoading]     = useState(true);
  const [doctorPhoto, setDoctorPhoto] = useState<string|null>(null);
  const [doctorName,  setDoctorName]  = useState<string>((user as any)?.fullName ?? 'Doctor');

  const fadeA  = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(24)).current;
  const pulse  = useRef(new Animated.Value(1)).current;
  const hScale = useRef(new Animated.Value(0.97)).current;

  // ✅ ISO date matches BookAppointmentScreen's selectedDate.full
  const todayISO = useMemo(() => new Date().toISOString().split('T')[0], []);
  const todayStr = useMemo(() =>
    new Date().toLocaleDateString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric',
    }), []);
  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h >= 5  && h < 12) return 'Good Morning';
    if (h >= 12 && h < 17) return 'Good Afternoon';
    if (h >= 17 && h < 21) return 'Good Evening';
    return 'Good Night';
  }, []);

  const todayKey    = DAYS[new Date().getDay()] ?? 'Mon';
  const activeCount = useMemo(() => apts.filter(a => a.status !== 'cancelled').length, [apts]);
  const capPct      = useMemo(() => cap ? Math.min(100, Math.round((activeCount / cap) * 100)) : 0, [activeCount, cap]);
  const qPct        = useMemo(() => stats.todayCount ? Math.round((stats.completedToday / stats.todayCount) * 100) : 0, [stats]);
  const nextApt     = useMemo(() =>
    [...apts]
      .sort((a, b) =>
        new Date(`2000/01/01 ${a.time}`).getTime() -
        new Date(`2000/01/01 ${b.time}`).getTime()
      )
      .find(a => ['pending', 'confirmed'].includes(a.status)),
    [apts]
  );

  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1.8, duration: 900, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1,   duration: 900, useNativeDriver: true }),
    ])).start();
  }, []);

  useEffect(() => {
    if (!loading) {
      Animated.parallel([
        Animated.timing(fadeA,  { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(slideA, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
        Animated.spring(hScale, { toValue: 1, tension: 60, friction: 9,  useNativeDriver: true }),
      ]).start();
    }
  }, [loading]);

  // ✅ FIXED: Live profile - only listen to own user document
  useEffect(() => {
    if (!user?.uid) return;
    
    const unsub = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data() as any;
        if (d.photoURL) setDoctorPhoto(d.photoURL);
        if (d.fullName) setDoctorName(d.fullName);
      },
      (error) => {
        console.error('Profile listener error:', error);
      }
    );

    return unsub;
  }, [user?.uid]);

  // ✅ FIXED: All Firestore queries with proper error handling
  useEffect(() => {
    if (!user?.uid) {
      setLoading(false);
      return;
    }
    
    const uid = user.uid;
    const unsubs: (() => void)[] = [];

    try {
      // ✅ Query 1: Today's appointments
      const q1 = query(
        collection(db, 'appointments'),
        where('doctorId', '==', uid),
        where('date', '==', todayISO),
        limit(100)
      );

      const u1 = onSnapshot(q1, (snap) => {
        const list: TodayApt[] = snap.docs.map(d => {
          const x = d.data() as any;
          return { 
            id: d.id, 
            patientName: x.patientName ?? 'Patient', 
            time: x.time ?? '', 
            type: x.type ?? 'In-Person', 
            status: x.status ?? 'pending' 
          };
        }).sort((a, b) =>
          new Date(`2000/01/01 ${a.time}`).getTime() - new Date(`2000/01/01 ${b.time}`).getTime()
        );
        setApts(list);
        setStats(p => ({ 
          ...p, 
          todayCount: list.length, 
          completedToday: list.filter(a => a.status === 'completed').length 
        }));
        setLoading(false);
      }, (error) => {
        console.error('Appointments error:', error);
        setLoading(false);
      });
      unsubs.push(u1);

      // ✅ Query 2: Pending appointments count
      const q2 = query(
        collection(db, 'appointments'),
        where('doctorId', '==', uid),
        where('status', '==', 'pending'),
        limit(100)
      );

      const u2 = onSnapshot(q2, (s) => {
        setStats(p => ({ ...p, pendingCount: s.size }));
      }, (error) => console.error('Pending error:', error));
      unsubs.push(u2);

      // ✅ Query 3: Unread notifications count - FIXED with getDocs fallback
      const fetchNotifications = async () => {
        try {
          const q3 = query(
            collection(db, 'notifications'),
            where('userId', '==', uid),
            where('read', '==', false),
            limit(100)
          );
          
          // Use getDocs for one-time fetch to avoid snapshot permission issues
          const snapshot = await getDocs(q3);
          setNotifs(snapshot.size);
        } catch (error: any) {
          // Silently fail - notifications are not critical
          console.log('Notifications fetch failed (expected if no permissions):', error.message);
          setNotifs(0);
        }
      };
      
      fetchNotifications();
      
      // Optional: Set up periodic refresh every 30 seconds instead of real-time
      const notifInterval = setInterval(fetchNotifications, 30000);

      // ✅ Query 4: Weekly stats - all doctor's appointments this month
      const q4 = query(
        collection(db, 'appointments'), 
        where('doctorId', '==', uid),
        limit(500)
      );

      const u4 = onSnapshot(q4, (snap) => {
        const now = new Date(), cm = now.getMonth(), cy = now.getFullYear();
        const ps = new Set<string>();
        let earn = 0;
        const wc: Record<string, number> = { Sun:0, Mon:0, Tue:0, Wed:0, Thu:0, Fri:0, Sat:0 };
        
        snap.forEach(d => {
          const x = d.data() as any;
          if (x.patientId) ps.add(x.patientId);
          const dt = x.date ? new Date(x.date + 'T00:00:00') : null;
          if (!dt || isNaN(dt.getTime())) return;
          if (dt.getMonth() === cm && dt.getFullYear() === cy) {
            if (x.status === 'completed') earn += Number(x.fee) || 0;
            const dk = DAYS[dt.getDay()];
            if (dk) wc[dk] = (wc[dk] || 0) + 1;
          }
        });
        
        setStats(p => ({ ...p, totalPatients: ps.size, monthlyEarnings: earn }));
        setWeekly(DAYS.map(d => ({ day: d, count: wc[d] || 0 })));
        
        // Activity feed
        const feed = snap.docs
          .map(d => {
            const x = d.data() as any;
            return { 
              id: d.id, 
              patientName: x.patientName ?? 'Patient', 
              status: (x.status ?? 'pending') as AptStatus, 
              time: x.updatedAt?.toDate ? x.updatedAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '', 
              _ms: x.updatedAt?.toMillis?.() ?? 0 
            };
          })
          .filter(x => x._ms > 0)
          .sort((a, b) => b._ms - a._ms)
          .slice(0, 4);
          
        setActivity(feed.map(({ _ms, ...r }) => r));
      }, (error) => console.error('Weekly stats error:', error));
      unsubs.push(u4);

      // ✅ Query 5: Availability/capacity
      const u5 = onSnapshot(
        doc(db, 'availability', uid),
        (s) => {
          if (!s.exists()) { setCap(0); return; }
          const x = s.data() as any;
          setCap(((x.schedule?.[todayKey] as string[]) || []).length);
        },
        (error) => {
          console.error('Availability error:', error);
          setCap(0);
        }
      );
      unsubs.push(u5);

      // Cleanup interval on unmount
      return () => {
        clearInterval(notifInterval);
        unsubs.forEach(unsub => {
          try { unsub(); } catch (e) { /* ignore */ }
        });
      };

    } catch (error) {
      console.error('Setup error:', error);
      setLoading(false);
      return () => {
        unsubs.forEach(unsub => {
          try { unsub(); } catch (e) { /* ignore */ }
        });
      };
    }
  }, [user?.uid, todayISO, todayKey]);

  const capColor = capPct > 80 ? '#F87171' : capPct > 50 ? '#FBBF24' : '#4ADE80';
  const initial  = (doctorName || 'D').charAt(0).toUpperCase();

  if (loading) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <View style={[S.skelHdr, { backgroundColor: colors.primary }]} />
        <View style={S.skelBody}>
          {[180, 90, 240].map((h, i) => (
            <View key={i} style={[S.skelBlock, { height: h, backgroundColor: colors.surface }]} />
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>

      {/* ══════════ HEADER ══════════ */}
      <Animated.View style={{ transform: [{ scale: hScale }] }}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark ?? colors.primary + 'CC']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          {/* Decorative glows */}
          <View style={S.glow1} pointerEvents="none" />
          <View style={S.glow2} pointerEvents="none" />

          {/* ── Row 1: Avatar + Name + Buttons ── */}
          <View style={S.r1}>
            <View style={S.avatarRing}>
              <DoctorAvatar url={doctorPhoto} initial={initial} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={S.greet}>{greeting} 👋</Text>
              <Text style={S.dName} numberOfLines={1}>
                Dr. {doctorName.replace(/^Dr\.?\s*/i, '')}
              </Text>
            </View>
            <View style={S.btnRow}>
              <View style={S.livePill}>
                <Animated.View style={[S.liveDot, { transform: [{ scale: pulse }] }]} />
                <Text style={S.liveTxt}>LIVE</Text>
              </View>
              <TouchableOpacity style={S.hBtn}
                onPress={() => navigation.navigate('DoctorSettings')}>
                <Ionicons name="settings-outline" size={18} color="#FFF" />
              </TouchableOpacity>
              <TouchableOpacity style={S.hBtn}
                onPress={() => navigation.navigate('AppointmentRequests')}>
                <Ionicons name="notifications-outline" size={18} color="#FFF" />
                {notifs > 0 && (
                  <View style={S.notifBadge}>
                    <Text style={S.notifTxt}>{notifs > 9 ? '9+' : notifs}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* ── Row 2: Info chips ── */}
          <View style={S.r2}>
            <View style={S.chip}>
              <Ionicons name="calendar-outline" size={11} color="rgba(255,255,255,0.9)" />
              <Text style={S.chipTxt} numberOfLines={1}>{todayStr}</Text>
            </View>
            <View style={S.chip}>
              <Ionicons name="people-outline" size={11} color="rgba(255,255,255,0.9)" />
              <Text style={S.chipTxt}>{activeCount} / {cap || '—'} slots</Text>
            </View>
            <View style={S.chip}>
              <Ionicons name="checkmark-circle-outline" size={11} color="rgba(255,255,255,0.9)" />
              <Text style={S.chipTxt}>{stats.completedToday} done</Text>
            </View>
          </View>

          {/* ── Capacity bar ── */}
          <View style={S.capTrack}>
            <View style={[S.capFill, { width: `${capPct}%` as any, backgroundColor: capColor }]} />
          </View>
          <View style={S.capRow}>
            <Text style={S.capLabel}>Capacity: {capPct}%</Text>
            <Text style={S.capLabel}>{activeCount} / {cap || 0} booked</Text>
          </View>

          {/* ── Queue ring ── */}
          <View style={S.queueRow}>
            <View style={S.qRing}>
              <Text style={S.qPct}>{qPct}%</Text>
              <Text style={S.qSub}>done</Text>
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={S.qTopRow}>
                <Text style={S.qTitle}>Patient Queue</Text>
                <View style={S.qBadge}>
                  <Text style={S.qBTxt}>{stats.completedToday} / {stats.todayCount}</Text>
                </View>
              </View>
              <View style={S.qBarTrack}>
                <View style={[S.qBarFill, { width: `${qPct}%` as any }]} />
              </View>
              <View style={S.qDots}>
                {[0, 25, 50, 75, 100].map(v => (
                  <View key={v} style={[S.qDot, {
                    backgroundColor: qPct >= v ? '#4ADE80' : 'rgba(255,255,255,0.22)',
                  }]} />
                ))}
              </View>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ══════════ SCROLL ══════════ */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={S.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ opacity: fadeA, transform: [{ translateY: slideA }] }}>

          {/* ── STAT CARDS ── */}
          <View style={S.grid}>
            <View style={S.row}>
              <StatCard icon="calendar" iconColor="#6366F1" bg="#6366F118"
                line1="Today's" line2="Appointments"
                value={stats.todayCount} animated colors={colors}
                onPress={() => navigation.navigate('AppointmentRequests')} />
              <StatCard icon="time" iconColor="#F59E0B" bg="#F59E0B18"
                line1="Pending" line2="Requests"
                value={stats.pendingCount} animated colors={colors}
                onPress={() => navigation.navigate('AppointmentRequests')} />
            </View>
            <View style={S.row}>
              <StatCard icon="people" iconColor="#06B6D4" bg="#06B6D418"
                line1="Total" line2="Patients"
                value={stats.totalPatients} animated colors={colors} />
              <StatCard icon="cash" iconColor="#10B981" bg="#10B98118"
                line1="Monthly" line2="Earnings"
                value={stats.monthlyEarnings >= 1000
                  ? `Rs.${(stats.monthlyEarnings / 1000).toFixed(1)}k`
                  : `Rs.${stats.monthlyEarnings}`}
                colors={colors} />
            </View>
          </View>

          {/* ── UP NEXT ── */}
          {nextApt ? (
            // @ts-ignore — colors.card may not exist
            <View style={[S.nextCard, { backgroundColor: colors.card ?? colors.surface, borderColor: colors.border }]}>
              <View style={S.nextTop}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  <View style={[S.pulse, { backgroundColor: '#10B981' }]} />
                  <Text style={[S.sectionTitle, { color: colors.text }]}>Up Next</Text>
                </View>
                <StatusBadge status={nextApt.status} size="sm" variant="pill" pulse={nextApt.status === 'confirmed'} />
              </View>
              <View style={S.nextBody}>
                <View style={[S.timePill, { backgroundColor: colors.primary + '14' }]}>
                  <Ionicons name="time-outline" size={13} color={colors.primary} />
                  <Text style={[S.timePillTxt, { color: colors.primary }]}>{nextApt.time}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[S.nextName, { color: colors.text }]} numberOfLines={1}>{nextApt.patientName}</Text>
                  <Text style={[S.nextType, { color: colors.textSecondary }]} numberOfLines={1}>{nextApt.type}</Text>
                </View>
                <TouchableOpacity
                  style={[S.goBtn, { backgroundColor: colors.primary }]}
                  onPress={() => navigation.navigate('AppointmentRequests')}>
                  <Ionicons name="arrow-forward" size={16} color="#FFF" />
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            // @ts-ignore — colors.card may not exist
            <View style={[S.clearCard, { backgroundColor: colors.card ?? colors.surface, borderColor: colors.border }]}>
              <View style={[S.clearIcon, { backgroundColor: '#10B98114' }]}>
                <Ionicons name="checkmark-done-circle-outline" size={28} color="#10B981" />
              </View>
              <View>
                <Text style={[S.nextName, { color: colors.text }]}>All caught up!</Text>
                <Text style={[S.nextType, { color: colors.textSecondary }]}>No pending appointments today</Text>
              </View>
            </View>
          )}

          {/* ── QUICK ACTIONS ── */}
          <Text style={[S.sectionTitle, { color: colors.text, marginBottom: 12 }]}>Quick Actions</Text>
          <View style={S.grid}>
            <View style={S.row}>
              <QACard icon="notifications" color="#6366F1" bg="#6366F114"
                label="Requests" sublabel={stats.pendingCount > 0 ? `${stats.pendingCount} pending` : 'All clear'}
                badge={stats.pendingCount}
                onPress={() => navigation.navigate('AppointmentRequests')} colors={colors} />
              <QACard icon="calendar" color="#10B981" bg="#10B98114"
                label="Schedule" sublabel={`${activeCount} today`}
                onPress={() => navigation.navigate('Schedule')} colors={colors} />
            </View>
            <View style={S.row}>
              <QACard icon="clipboard" color="#06B6D4" bg="#06B6D414"
                label="History" sublabel={`${stats.totalPatients} patients`}
                onPress={() => navigation.navigate('PatientHistory')} colors={colors} />
              <QACard icon="person-circle" color="#F59E0B" bg="#F59E0B14"
                label="Profile" sublabel="Edit settings"
                onPress={() => navigation.navigate('DoctorSettings')} colors={colors} />
            </View>
          </View>

          {/* ── WEEKLY CHART ── */}
          <View style={S.secRow}>
            <Text style={[S.sectionTitle, { color: colors.text }]}>Weekly Overview</Text>
            <View style={[S.pill, { backgroundColor: colors.primary + '14' }]}>
              <Text style={[S.pillTxt, { color: colors.primary }]}>This week</Text>
            </View>
          </View>
          {/* @ts-ignore — colors.card may not exist */}
          <View style={[S.chartCard, { backgroundColor: colors.card ?? colors.surface, borderColor: colors.border }]}>
            <View style={S.chartSummRow}>
              {[
                { label: 'Week Total', val: weekly.reduce((s, d) => s + d.count, 0), c: '#6366F1' },
                { label: 'Today',      val: stats.todayCount,                         c: colors.primary },
                { label: 'Completed',  val: stats.completedToday,                     c: '#10B981' },
              ].map((item, i) => (
                <View key={i} style={[S.summChip, { backgroundColor: item.c + '12' }]}>
                  <Text style={[S.summVal, { color: item.c }]}>{item.val}</Text>
                  <Text style={[S.summLbl, { color: colors.textSecondary }]}>{item.label}</Text>
                </View>
              ))}
            </View>
            <View style={[S.divider, { backgroundColor: colors.border }]} />
            <BarChart data={weekly} todayKey={todayKey} colors={colors} primary={colors.primary} />
            <Text style={[S.chartFooter, { color: colors.textTertiary }]}>
              Appointments per day this week
            </Text>
          </View>

          {/* ── TODAY'S SCHEDULE ── */}
          <View style={S.secRow}>
            <Text style={[S.sectionTitle, { color: colors.text }]}>Today's Schedule</Text>
            <TouchableOpacity
              style={[S.pill, { backgroundColor: colors.primary + '12' }]}
              onPress={() => navigation.navigate('AppointmentRequests')}>
              <Text style={[S.pillTxt, { color: colors.primary }]}>See all</Text>
              <Ionicons name="chevron-forward" size={12} color={colors.primary} />
            </TouchableOpacity>
          </View>

          {apts.length === 0 ? (
            // @ts-ignore — colors.card may not exist
            <View style={[S.emptyBox, { backgroundColor: colors.card ?? colors.surface, borderColor: colors.border }]}>
              <View style={[S.emptyIcon, { backgroundColor: colors.primary + '12' }]}>
                <Ionicons name="calendar-outline" size={32} color={colors.primary} />
              </View>
              <Text style={[S.emptyTitle, { color: colors.text }]}>No appointments today</Text>
              <Text style={[S.emptySub,   { color: colors.textSecondary }]}>Your schedule is clear</Text>
            </View>
          ) : (
            apts.map(apt => <AptRow key={apt.id} apt={apt} colors={colors} />)
          )}

          {/* ── RECENT ACTIVITY ── */}
          {activity.length > 0 && (
            <>
              <Text style={[S.sectionTitle, { color: colors.text, marginBottom: 12, marginTop: 8 }]}>
                Recent Activity
              </Text>
              {/* @ts-ignore — colors.card may not exist */}
              <View style={[S.actCard, { backgroundColor: colors.card ?? colors.surface, borderColor: colors.border }]}>
                {activity.map((item, idx) => {
                  const m = S_META[item.status];
                  return (
                    <View key={item.id} style={S.actRow}>
                      <View style={S.timeline}>
                        <View style={[S.tlDot, { backgroundColor: m.color }]} />
                        {idx < activity.length - 1 && (
                          <View style={[S.tlLine, { backgroundColor: colors.border }]} />
                        )}
                      </View>
                      <View style={[S.actIcon, { backgroundColor: m.color + '14' }]}>
                        <Ionicons name={m.icon as any} size={14} color={m.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[S.actName, { color: colors.text }]} numberOfLines={1}>{item.patientName}</Text>
                        <Text style={[S.actStatus, { color: m.color }]}>
                          {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                        </Text>
                      </View>
                      {item.time !== '' && (
                        <Text style={[S.actTime, { color: colors.textTertiary }]}>{item.time}</Text>
                      )}
                    </View>
                  );
                })}
              </View>
            </>
          )}

          <View style={{ height: 100 }} />
        </Animated.View>
      </ScrollView>
    </View>
  );
};

// ══════════════════════════════════════════════════
// STYLES — zero elevation everywhere on Android
// ══════════════════════════════════════════════════
const S = StyleSheet.create({
  root:      { flex: 1 },
  skelHdr:   { height: STATUS_H + 240, borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  skelBody:  { paddingHorizontal: PAD, gap: 12, marginTop: PAD },
  skelBlock: { borderRadius: 18 },

  // ── Header ──
  hdr: {
    paddingTop: STATUS_H + 12, paddingHorizontal: PAD,
    paddingBottom: PAD + 4,
    borderBottomLeftRadius: 36, borderBottomRightRadius: 36,
    overflow: 'hidden', gap: 14,
    // ✅ iOS shadow only — no elevation on Android
    ...(IS_IOS ? {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 14 },
      shadowOpacity: 0.22,
      shadowRadius: 22,
    } : { elevation: 0 }),
  },
  glow1: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.07)', top: -80, right: -60 },
  glow2: { position: 'absolute', width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.04)', bottom: -40, left: -40 },

  r1:        { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatarRing:{ width: 54, height: 54, borderRadius: 27, borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.45)', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  greet:     { color: 'rgba(255,255,255,0.72)', fontSize: 12 },
  dName:     { color: '#FFF', fontSize: 17, fontWeight: '900', maxWidth: SW * 0.38 },
  btnRow:    { flexDirection: 'row', alignItems: 'center', gap: 8 },
  livePill:  { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20 },
  liveDot:   { width: 7, height: 7, borderRadius: 4, backgroundColor: '#4ADE80' },
  liveTxt:   { color: '#FFF', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  hBtn:      { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.17)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.28)', alignItems: 'center', justifyContent: 'center' },
  notifBadge:{ position: 'absolute', top: -2, right: -2, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFF', paddingHorizontal: 2 },
  notifTxt:  { color: '#FFF', fontSize: 8, fontWeight: '800' },

  r2:       { flexDirection: 'row', gap: 8 },
  chip:     { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 8, paddingVertical: 6, borderRadius: 20 },
  chipTxt:  { color: 'rgba(255,255,255,0.9)', fontSize: 10, fontWeight: '600', flex: 1 },

  capTrack: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  capFill:  { height: 5, borderRadius: 3 },
  capRow:   { flexDirection: 'row', justifyContent: 'space-between' },
  capLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 10 },

  queueRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  qRing:    { width: 62, height: 62, borderRadius: 31, borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  qPct:     { color: '#FFF', fontSize: 14, fontWeight: '900' },
  qSub:     { color: 'rgba(255,255,255,0.6)', fontSize: 9, marginTop: 1 },
  qTopRow:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qTitle:   { color: '#FFF', fontSize: 14, fontWeight: '700' },
  qBadge:   { backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  qBTxt:    { color: '#FFF', fontSize: 11, fontWeight: '700' },
  qBarTrack:{ height: 5, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 3, overflow: 'hidden' },
  qBarFill: { height: 5, borderRadius: 3, backgroundColor: '#4ADE80' },
  qDots:    { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2 },
  qDot:     { width: 5, height: 5, borderRadius: 3 },

  // ── Body ──
  scroll: { paddingHorizontal: PAD, paddingTop: PAD + 4 },
  grid:   { gap: GAP, marginBottom: 20 },
  row:    { flexDirection: 'row', gap: GAP },

  // ── Next / Clear card ──
  nextCard:  { borderRadius: 22, borderWidth: 1, padding: 18, marginBottom: 20 },
  nextTop:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  pulse:     { width: 8, height: 8, borderRadius: 4 },
  nextBody:  { flexDirection: 'row', alignItems: 'center', gap: 12 },
  timePill:  { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, minWidth: 76 },
  timePillTxt:{ fontSize: 12, fontWeight: '700' },
  nextName:  { fontSize: 15, fontWeight: '800' },
  nextType:  { fontSize: 12, marginTop: 2, textTransform: 'capitalize' },
  goBtn:     { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  clearCard: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 22, borderWidth: 1, padding: 18, marginBottom: 20 },
  clearIcon: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },

  // ── Section headers ──
  secRow:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle:{ fontSize: 17, fontWeight: '900', letterSpacing: 0.1 },
  pill:        { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  pillTxt:     { fontSize: 11, fontWeight: '600' },

  // ── Chart ──
  chartCard:    { borderRadius: 22, borderWidth: 1, padding: 18, marginBottom: 20 },
  chartSummRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 14 },
  summChip:     { alignItems: 'center', gap: 2, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16 },
  summVal:      { fontSize: 18, fontWeight: '900' },
  summLbl:      { fontSize: 10, fontWeight: '500' },
  divider:      { height: StyleSheet.hairlineWidth, marginBottom: 12 },
  chartFooter:  { fontSize: 10, textAlign: 'center', marginTop: 10 },

  // ── Empty ──
  emptyBox:   { borderRadius: 22, borderWidth: 1, padding: 36, alignItems: 'center', gap: 10, marginBottom: 16 },
  emptyIcon:  { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '800' },
  emptySub:   { fontSize: 13 },

  // ── Activity ──
  actCard:   { borderRadius: 22, borderWidth: 1, padding: 16, marginBottom: 20 },
  actRow:    { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10 },
  timeline:  { alignItems: 'center', width: 10, paddingTop: 5 },
  tlDot:     { width: 8, height: 8, borderRadius: 4 },
  tlLine:    { width: 2, flex: 1, marginTop: 4, minHeight: 20, borderRadius: 1 },
  actIcon:   { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  actName:   { fontSize: 14, fontWeight: '700' },
  actStatus: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize', marginTop: 2 },
  actTime:   { fontSize: 11, paddingTop: 4 },
});