// src/screens/doctor/ManageScheduleScreen.tsx
import React, {
  useState, useCallback, useEffect, useMemo, useRef,
} from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Animated, Easing, Platform, StatusBar, Dimensions, Modal,
  Alert,
} from 'react-native';
import { Ionicons }                    from '@expo/vector-icons';
import { LinearGradient }              from 'expo-linear-gradient';
import { useNavigation }               from '@react-navigation/native';  // ✅ ROOT nav
import { useTheme }                    from '../../context/ThemeContext';
import { useAuth }                     from '../../context/AuthContext';
import { db }                          from '../../firebase/config';
import {
  doc, onSnapshot, setDoc, Timestamp,
  collection, query, where,
} from 'firebase/firestore';

const { width: SW } = Dimensions.get('window');
const IS_IOS   = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;
const TAB_H    = IS_IOS ? 90 : 70;
const SLOT_W   = (SW - 48 - 16) / 3;
const GRAPH_H  = 160;
const MONTHS   = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const WEEK_DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'] as const;
type WeekDay    = typeof WEEK_DAYS[number];

const SLOT_GROUPS: { label: string; icon: string; color: string; slots: string[] }[] = [
  { label:'Morning',   icon:'sunny-outline',        color:'#F59E0B',
    slots:['09:00 AM','09:30 AM','10:00 AM','10:30 AM','11:00 AM','11:30 AM'] },
  { label:'Afternoon', icon:'partly-sunny-outline',  color:'#6366F1',
    slots:['12:00 PM','12:30 PM','01:00 PM','01:30 PM','02:00 PM','02:30 PM'] },
  { label:'Evening',   icon:'moon-outline',          color:'#10B981',
    slots:['03:00 PM','03:30 PM','04:00 PM','04:30 PM','05:00 PM','05:30 PM','06:00 PM'] },
];

const ALL_SLOTS      = SLOT_GROUPS.flatMap(g => g.slots);
type TimeSlot        = typeof ALL_SLOTS[number];
type AvailabilityMap = Record<WeekDay, TimeSlot[]>;

const EMPTY_MAP: AvailabilityMap = {
  Mon:[], Tue:[], Wed:[], Thu:[], Fri:[], Sat:[], Sun:[],
};
const DAY_FULL: Record<WeekDay,string> = {
  Mon:'Monday', Tue:'Tuesday', Wed:'Wednesday',
  Thu:'Thursday', Fri:'Friday', Sat:'Saturday', Sun:'Sunday',
};

// ══════════════════════════════════════════════════
// SKELETON
// ══════════════════════════════════════════════════
const Skeleton: React.FC<{ colors:any }> = ({ colors }) => {
  const anim = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(anim, { toValue:1,   duration:700, useNativeDriver:true }),
      Animated.timing(anim, { toValue:0.4, duration:700, useNativeDriver:true }),
    ])).start();
  }, []);
  return (
    <Animated.View style={{ opacity:anim, flex:1 }}>
      <View style={[SK.hdr, { backgroundColor:colors.primary }]} />
      <View style={{ padding:16, gap:12 }}>
        {[180,220,88,130,88,130].map((h,i) => (
          <View key={i} style={[SK.block, { height:h, backgroundColor:colors.surface }]} />
        ))}
      </View>
    </Animated.View>
  );
};
const SK = StyleSheet.create({
  hdr:   { height: STATUS_H + 180, borderBottomLeftRadius:36, borderBottomRightRadius:36 },
  block: { borderRadius:18 },
});

// ══════════════════════════════════════════════════
// MONTHLY GRAPH
// ══════════════════════════════════════════════════
interface MonthData { month:string; slots:number; appointments:number; }

const MonthlyGraph: React.FC<{
  data: MonthData[]; colors:any; primary:string;
}> = ({ data, colors, primary }) => {
  const maxVal   = Math.max(...data.map(d => Math.max(d.slots, d.appointments)), 1);
  const barAnims = useRef(data.map(() => new Animated.Value(0))).current;
  const [tooltip, setTooltip] = useState<number|null>(null);

  useEffect(() => {
    barAnims.forEach(a => a.setValue(0));
    Animated.stagger(60,
      barAnims.map(a =>
        Animated.spring(a, { toValue:1, tension:55, friction:9, useNativeDriver:false })
      )
    ).start();
  }, [data]);

  return (
    <View style={MG.root}>
      {/* Y-axis */}
      <View style={MG.yAxis}>
        {[maxVal, Math.round(maxVal*0.5), 0].map((v,i) => (
          <Text key={i} style={[MG.yLbl, { color:colors.textTertiary }]}>{v}</Text>
        ))}
      </View>

      <View style={{ flex:1 }}>
        {/* Grid lines */}
        {[0, 0.5, 1].map((p,i) => (
          <View key={i} style={[MG.grid, {
            bottom: p * GRAPH_H,
            backgroundColor: colors.border + '44',
          }]} />
        ))}

        <View style={[MG.barsRow, { height: GRAPH_H + 28 }]}>
          {data.map((d,i) => {
            const slotsH = barAnims[i].interpolate({
              inputRange:[0,1],
              outputRange:[0, Math.max(4, (d.slots/maxVal)*GRAPH_H)],
            });
            const aptH = (d.appointments / maxVal) * GRAPH_H;
            const isSelected = tooltip === i;

            return (
              <TouchableOpacity
                key={i}
                style={MG.col}
                onPress={() => setTooltip(isSelected ? null : i)}
                activeOpacity={0.85}
              >
                {/* Tooltip */}
                {isSelected && (
                  <View style={[MG.tooltip, {
                    backgroundColor: colors.card ?? colors.surface,
                    borderColor: colors.border,
                  }]}>
                    <Text style={[MG.ttTitle, { color:colors.text }]}>{d.month}</Text>
                    <View style={MG.ttRow}>
                      <View style={[MG.ttDot, { backgroundColor:primary }]} />
                      <Text style={[MG.ttTxt, { color:colors.textSecondary }]}>{d.slots} slots</Text>
                    </View>
                    <View style={MG.ttRow}>
                      <View style={[MG.ttDot, { backgroundColor:'#10B981' }]} />
                      <Text style={[MG.ttTxt, { color:colors.textSecondary }]}>{d.appointments} apts</Text>
                    </View>
                  </View>
                )}

                {/* Slot bar */}
                <View style={[MG.track, { height:GRAPH_H, backgroundColor:primary+'10' }]}>
                  <Animated.View style={{ height:slotsH, width:'100%', borderRadius:8, overflow:'hidden' }}>
                    <LinearGradient
                      colors={isSelected ? [primary, primary+'AA'] : [primary+'80', primary+'28']}
                      start={{ x:0, y:0 }} end={{ x:0, y:1 }}
                      style={StyleSheet.absoluteFillObject}
                    />
                  </Animated.View>
                </View>

                {/* Appointment dot above bar */}
                {d.appointments > 0 && (
                  <View style={[MG.aptDot, {
                    bottom: aptH + 26,
                    backgroundColor:'#10B981',
                    borderColor: colors.background,
                  }]} />
                )}

                <Text style={[MG.lbl, {
                  color: isSelected ? primary : colors.textTertiary,
                  fontWeight: isSelected ? '800' : '500',
                }]}>
                  {d.month}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
};
const MG = StyleSheet.create({
  root:    { flexDirection:'row', paddingTop:8 },
  yAxis:   { width:28, justifyContent:'space-between', alignItems:'flex-end', paddingBottom:28, marginRight:4 },
  yLbl:    { fontSize:9, fontWeight:'500' },
  grid:    { position:'absolute', left:0, right:0, height:StyleSheet.hairlineWidth },
  barsRow: { flexDirection:'row', alignItems:'flex-end', justifyContent:'space-between' },
  col:     { flex:1, alignItems:'center', gap:4, position:'relative' },
  track:   { width:'75%', borderRadius:8, justifyContent:'flex-end', overflow:'hidden' },
  aptDot:  { position:'absolute', width:9, height:9, borderRadius:5, borderWidth:2 },
  lbl:     { fontSize:9, marginTop:2 },
  tooltip: {
    position:'absolute', bottom:GRAPH_H+12, zIndex:99,
    borderRadius:14, borderWidth:1, padding:10, minWidth:82,
    elevation:0,
    ...(IS_IOS ? { shadowColor:'#000', shadowOffset:{width:0,height:4}, shadowOpacity:0.10, shadowRadius:8 } : {}),
  },
  ttTitle: { fontSize:11, fontWeight:'800', marginBottom:5 },
  ttRow:   { flexDirection:'row', alignItems:'center', gap:5, marginBottom:2 },
  ttDot:   { width:6, height:6, borderRadius:3 },
  ttTxt:   { fontSize:10 },
});

// ══════════════════════════════════════════════════
// COPY DAY MODAL
// ══════════════════════════════════════════════════
const CopyDayModal: React.FC<{
  visible:boolean; fromDay:WeekDay;
  onClose:()=>void; onCopy:(t:WeekDay)=>void; colors:any;
}> = ({ visible, fromDay, onClose, onCopy, colors }) => {
  const slideY = useRef(new Animated.Value(400)).current;
  const fadeA  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeA,  { toValue:1, duration:200, useNativeDriver:true }),
        Animated.spring(slideY, { toValue:0, tension:60, friction:12, useNativeDriver:true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeA,  { toValue:0, duration:180, useNativeDriver:true }),
        Animated.timing(slideY, { toValue:400, duration:200, useNativeDriver:true }),
      ]).start();
    }
  }, [visible]);

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <Animated.View style={[MD.overlay, { opacity:fadeA }]}>
        <TouchableOpacity style={StyleSheet.absoluteFillObject} onPress={onClose} />
        <Animated.View style={[MD.sheet, {
          backgroundColor:colors.surface,
          transform:[{ translateY:slideY }],
        }]}>
          <View style={[MD.handle, { backgroundColor:colors.border }]} />
          <Text style={[MD.title, { color:colors.text }]}>
            Copy <Text style={{ color:colors.primary }}>{DAY_FULL[fromDay]}</Text> to…
          </Text>
          <Text style={[MD.sub, { color:colors.textSecondary }]}>
            This replaces the target day's existing slots.
          </Text>
          <View style={MD.grid}>
            {WEEK_DAYS.filter(d => d !== fromDay).map(day => (
              <TouchableOpacity
                key={day}
                onPress={() => { onCopy(day); onClose(); }}
                style={[MD.dayBtn, {
                  backgroundColor:colors.primary+'12',
                  borderColor:colors.primary+'28',
                }]}
              >
                <Text style={[MD.dayTxt, { color:colors.primary }]}>{DAY_FULL[day]}</Text>
                <Ionicons name="copy-outline" size={16} color={colors.primary} />
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={[MD.cancelBtn, { backgroundColor:colors.border }]}
          >
            <Text style={[MD.cancelTxt, { color:colors.text }]}>Cancel</Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};
const MD = StyleSheet.create({
  overlay:   { flex:1, backgroundColor:'rgba(0,0,0,0.55)', justifyContent:'flex-end' },
  sheet:     { borderTopLeftRadius:30, borderTopRightRadius:30, padding:24, paddingBottom:42 },
  handle:    { width:40, height:4, borderRadius:2, alignSelf:'center', marginBottom:22 },
  title:     { fontSize:18, fontWeight:'900', marginBottom:6 },
  sub:       { fontSize:13, marginBottom:20 },
  grid:      { gap:10 },
  dayBtn:    { flexDirection:'row', alignItems:'center', justifyContent:'space-between', padding:14, borderRadius:16, borderWidth:1 },
  dayTxt:    { fontSize:15, fontWeight:'700' },
  cancelBtn: { marginTop:14, padding:16, borderRadius:16, alignItems:'center' },
  cancelTxt: { fontSize:15, fontWeight:'600' },
});

// ══════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════
export const ManageScheduleScreen: React.FC = () => {
  const { colors }   = useTheme() as any;
  const { user }     = useAuth()  as any;
  const navigation   = useNavigation() as any; // ✅ gets ROOT stack navigation
  const isDoctor     = user?.role === 'doctor';

  const [selectedDay,    setSelectedDay]    = useState<WeekDay>('Mon');
  const [availability,   setAvailability]   = useState<AvailabilityMap>(EMPTY_MAP);
  const [monthlyData,    setMonthlyData]    = useState<MonthData[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [saving,         setSaving]         = useState(false);
  const [lastUpdated,    setLastUpdated]    = useState<Date|null>(null);
  const [copyModal,      setCopyModal]      = useState(false);
  const [savedAnim,      setSavedAnim]      = useState(false);
  const [activeGraphTab, setActiveGraphTab] = useState<'slots'|'monthly'>('slots');

  const fadeA      = useRef(new Animated.Value(0)).current;
  const slideA     = useRef(new Animated.Value(24)).current;
  const hScaleA    = useRef(new Animated.Value(0.97)).current;
  const saveCheckA = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!loading) {
      Animated.parallel([
        Animated.timing(fadeA,   { toValue:1, duration:420, easing:Easing.out(Easing.quad), useNativeDriver:true }),
        Animated.spring(slideA,  { toValue:0, tension:60, friction:10, useNativeDriver:true }),
        Animated.spring(hScaleA, { toValue:1, tension:60, friction:9,  useNativeDriver:true }),
      ]).start();
    }
  }, [loading]);

  const totalWeeklySlots = useMemo(
    () => WEEK_DAYS.reduce((s,d) => s + (availability[d]?.length||0), 0),
    [availability]
  );
  const selectedSlots = availability[selectedDay] ?? [];
  const allSelected   = ALL_SLOTS.every(s => selectedSlots.includes(s));
  const noneSelected  = selectedSlots.length === 0;
  const heatMax       = useMemo(
    () => Math.max(...WEEK_DAYS.map(d => availability[d]?.length||0), 1),
    [availability]
  );

  // ── Availability listener ──
  useEffect(() => {
    if (!user?.uid || !isDoctor) { setLoading(false); return; }
    return onSnapshot(doc(db,'availability',user.uid), snap => {
      if (snap.exists()) {
        const data  = snap.data() as any;
        const sched = data.schedule || {};
        const built: AvailabilityMap = {} as any;
        WEEK_DAYS.forEach(d => { built[d] = (sched[d] as TimeSlot[])||[]; });
        setAvailability(built);
        if (data.updatedAt?.toDate) setLastUpdated(data.updatedAt.toDate());
      } else {
        setAvailability({ ...EMPTY_MAP });
      }
      setLoading(false);
    }, () => setLoading(false));
  }, [user?.uid, isDoctor]);

  // ── Monthly appointments for graph ──
  useEffect(() => {
    if (!user?.uid) return;
    return onSnapshot(
      query(collection(db,'appointments'), where('doctorId','==',user.uid)),
      snap => {
        const counts: Record<number,number> = {};
        snap.forEach(d => {
          const x  = d.data() as any;
          const dt = x.date ? new Date(x.date+'T00:00:00') : null;
          if (!dt||isNaN(dt.getTime())) return;
          const m = dt.getMonth();
          counts[m] = (counts[m]||0) + 1;
        });
        const now = new Date();
        const built: MonthData[] = [];
        for (let i = 5; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
          const m = d.getMonth();
          built.push({
            month: MONTHS[m]!,
            slots: totalWeeklySlots,
            appointments: counts[m]||0,
          });
        }
        setMonthlyData(built);
      },
      () => {}
    );
  }, [user?.uid, totalWeeklySlots]);

  const toggleSlot = useCallback((time: TimeSlot) => {
    setAvailability(prev => {
      const cur  = prev[selectedDay]??[];
      const next = cur.includes(time)
        ? cur.filter(t => t!==time)
        : [...cur, time].sort((a,b) => ALL_SLOTS.indexOf(a)-ALL_SLOTS.indexOf(b));
      return { ...prev, [selectedDay]:next };
    });
  }, [selectedDay]);

  const selectAll = () => setAvailability(prev => ({ ...prev, [selectedDay]:[...ALL_SLOTS] }));
  const clearAll  = () => setAvailability(prev => ({ ...prev, [selectedDay]:[] }));

  const copyDayTo = (target: WeekDay) => {
    setAvailability(prev => ({ ...prev, [target]:[...(prev[selectedDay]??[])] }));
    Alert.alert('Copied!', `${DAY_FULL[selectedDay]} slots copied to ${DAY_FULL[target]}.`);
  };

  const handleSave = async () => {
    if (!user?.uid||!isDoctor) return;
    try {
      setSaving(true);
      await setDoc(
        doc(db,'availability',user.uid),
        { doctorId:user.uid, schedule:availability, updatedAt:Timestamp.now() },
        { merge:true }
      );
      setSavedAnim(true);
      Animated.sequence([
        Animated.timing(saveCheckA, { toValue:1, duration:250, useNativeDriver:true }),
        Animated.delay(1200),
        Animated.timing(saveCheckA, { toValue:0, duration:250, useNativeDriver:true }),
      ]).start(() => setSavedAnim(false));
    } catch {
      Alert.alert('Error','Failed to save. Please retry.');
    } finally {
      setSaving(false);
    }
  };

  if (!isDoctor) {
    return (
      <View style={[S.center, { backgroundColor:colors.background }]}>
        <Ionicons name="lock-closed-outline" size={48} color={colors.textTertiary} />
        <Text style={[S.guardTxt, { color:colors.text }]}>Doctor access only</Text>
      </View>
    );
  }

  if (loading) return <Skeleton colors={colors} />;

  return (
    <View style={[S.root, { backgroundColor:colors.background }]}>

      {/* ══════════ HEADER ══════════ */}
      <Animated.View style={{ transform:[{ scale:hScaleA }] }}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark??colors.primary+'CC']}
          start={{ x:0, y:0 }} end={{ x:1, y:1 }}
          style={S.hdr}
        >
          <View style={S.glow1} pointerEvents="none" />
          <View style={S.glow2} pointerEvents="none" />

          {/* ✅ Title row with BACK BUTTON — always visible */}
          <View style={S.hdrRow}>
            {/* ✅ Back button using useNavigation() — works from tab screen */}
            <TouchableOpacity
              style={S.backBtn}
              onPress={() => {
                // Try root stack back, fallback to tab navigate
                if (navigation.canGoBack()) {
                  navigation.goBack();
                } else {
                  navigation.navigate('Dashboard');
                }
              }}
              hitSlop={{ top:10, bottom:10, left:10, right:10 }}
            >
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>

            <View style={{ flex:1 }}>
              <Text style={S.hdrTitle}>Manage Schedule</Text>
              <Text style={S.hdrSub}>Set your weekly availability</Text>
            </View>

            <View style={S.hdrIconBox}>
              <Ionicons name="calendar" size={22} color="#FFF" />
            </View>
          </View>

          {/* Stat chips */}
          <View style={S.statRow}>
            {[
              { label:selectedDay,  val:selectedSlots.length,                hint:'slots today' },
              { label:'Weekly',     val:totalWeeklySlots,                    hint:'total slots' },
              { label:'Est. Hours', val:(totalWeeklySlots*0.5).toFixed(1),   hint:'per week'    },
            ].map((c,i) => (
              <View key={i} style={S.statChip}>
                <Text style={S.statLabel}>{c.label}</Text>
                <Text style={S.statVal}>{c.val}</Text>
                <Text style={S.statHint}>{c.hint}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ══════════ DAY SELECTOR ══════════ */}
      <View style={S.dayBarWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={S.dayBarContent}>
          {WEEK_DAYS.map(day => {
            const isActive = selectedDay === day;
            const count    = availability[day]?.length||0;
            const pct      = count / ALL_SLOTS.length;
            return (
              <TouchableOpacity
                key={day}
                onPress={() => setSelectedDay(day)}
                activeOpacity={0.85}
                style={[S.dayBtn, {
                  backgroundColor: isActive ? colors.primary : colors.card??colors.surface,
                  borderColor:     isActive ? colors.primary : colors.border,
                }]}
              >
                {count > 0 && (
                  <View style={[S.dayFillBg, {
                    backgroundColor: isActive ? 'rgba(255,255,255,0.14)' : colors.primary+'12',
                  }]}>
                    <View style={[S.dayFillBar, {
                      width:`${pct*100}%` as any,
                      backgroundColor: isActive ? 'rgba(255,255,255,0.45)' : colors.primary+'55',
                    }]} />
                  </View>
                )}
                <Text style={[S.dayLabel, { color:isActive?'#FFF':colors.text }]}>{day}</Text>
                <Text style={[S.dayCount, {
                  color:isActive?'rgba(255,255,255,0.85)':colors.textSecondary,
                }]}>{count}</Text>
                <View style={[S.dayDot, {
                  backgroundColor: count>0
                    ? (isActive?'#FFF':'#10B981')
                    : (isActive?'rgba(255,255,255,0.3)':colors.border),
                }]} />
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ══════════ BODY ══════════ */}
      <Animated.View style={[S.body, { opacity:fadeA, transform:[{ translateY:slideA }] }]}>
        <ScrollView
          style={{ flex:1 }}
          contentContainerStyle={[S.scrollContent, { paddingBottom:TAB_H+32 }]}
          showsVerticalScrollIndicator={false}
        >

          {/* ── MONTHLY OVERVIEW GRAPH ── */}
          <View style={S.secRow}>
            <Text style={[S.secTitle, { color:colors.text }]}>Monthly Overview</Text>
            <View style={[S.pill, { backgroundColor:colors.primary+'14' }]}>
              <Text style={[S.pillTxt, { color:colors.primary }]}>Last 6 months</Text>
            </View>
          </View>

          <View style={[S.graphCard, {
            backgroundColor:colors.card??colors.surface,
            borderColor:colors.border,
          }]}>
            {/* Tab toggle */}
            <View style={[S.graphTabRow, { backgroundColor:colors.background }]}>
              {(['slots','monthly'] as const).map(tab => (
                <TouchableOpacity
                  key={tab}
                  onPress={() => setActiveGraphTab(tab)}
                  style={[S.graphTab, {
                    backgroundColor: activeGraphTab===tab ? colors.primary : 'transparent',
                  }]}
                >
                  <Text style={[S.graphTabTxt, {
                    color:      activeGraphTab===tab ? '#FFF' : colors.textSecondary,
                    fontWeight: activeGraphTab===tab ? '800'  : '500',
                  }]}>
                    {tab==='slots' ? 'Weekly Slots' : 'Appointments'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Legend */}
            <View style={S.graphLegend}>
              <View style={S.lgItem}>
                <View style={[S.lgDot, { backgroundColor:colors.primary }]} />
                <Text style={[S.lgTxt, { color:colors.textSecondary }]}>Available Slots</Text>
              </View>
              <View style={S.lgItem}>
                <View style={[S.lgDot, { backgroundColor:'#10B981' }]} />
                <Text style={[S.lgTxt, { color:colors.textSecondary }]}>Appointments</Text>
              </View>
            </View>

            {monthlyData.length > 0 ? (
              <MonthlyGraph data={monthlyData} colors={colors} primary={colors.primary} />
            ) : (
              <View style={S.graphEmpty}>
                <Ionicons name="bar-chart-outline" size={36} color={colors.textTertiary} />
                <Text style={[S.graphEmptyTxt, { color:colors.textSecondary }]}>No data yet</Text>
              </View>
            )}

            {/* Summary strip */}
            <View style={[S.graphSummary, { borderTopColor:colors.border }]}>
              {[
                { label:'Monthly Slots', val:totalWeeklySlots*4,                                     c:colors.primary },
                { label:'This Month',    val:monthlyData[monthlyData.length-1]?.appointments??0,     c:'#10B981'      },
                { label:'Utilization',   val: totalWeeklySlots > 0
                    ? `${Math.round(((monthlyData[monthlyData.length-1]?.appointments??0)/totalWeeklySlots)*100)}%`
                    : '0%',                                                                           c:'#F59E0B'      },
              ].map((item,i) => (
                <View key={i} style={S.graphSummItem}>
                  <Text style={[S.graphSummVal, { color:item.c }]}>{item.val}</Text>
                  <Text style={[S.graphSummLbl, { color:colors.textTertiary }]}>{item.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* ── WEEKLY HEATMAP ── */}
          <View style={S.secRow}>
            <Text style={[S.secTitle, { color:colors.text }]}>Weekly Heatmap</Text>
            <View style={[S.pill, { backgroundColor:colors.primary+'14' }]}>
              <Text style={[S.pillTxt, { color:colors.primary }]}>{totalWeeklySlots} slots</Text>
            </View>
          </View>

          <View style={[S.heatCard, {
            backgroundColor:colors.card??colors.surface,
            borderColor:colors.border,
          }]}>
            <View style={S.heatBars}>
              {WEEK_DAYS.map(day => {
                const count   = availability[day]?.length||0;
                const pct     = count/heatMax;
                const isToday = day===selectedDay;
                const bg      = count===0   ? colors.border+'60'
                              : pct<0.35    ? colors.primary+'35'
                              : pct<0.70    ? colors.primary+'70'
                              : colors.primary;
                return (
                  <TouchableOpacity
                    key={day}
                    onPress={() => setSelectedDay(day)}
                    style={S.heatCol}
                    activeOpacity={0.75}
                  >
                    <View style={[S.heatTrack, { backgroundColor:colors.primary+'10' }]}>
                      <View style={[S.heatFill, {
                        height:`${Math.max(6, pct*100)}%` as any,
                        backgroundColor:bg,
                      }]} />
                    </View>
                    <Text style={[S.heatCount, {
                      color:isToday?colors.primary:colors.textTertiary,
                      fontWeight:isToday?'800':'500',
                    }]}>{count}</Text>
                    <Text style={[S.heatLabel, {
                      color:isToday?colors.primary:colors.textSecondary,
                      fontWeight:isToday?'900':'500',
                    }]}>{day[0]}</Text>
                    {isToday && <View style={[S.heatDot, { backgroundColor:colors.primary }]} />}
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={[S.heatLegend, { borderTopColor:colors.border }]}>
              {[
                { c:colors.border+'60',  l:'Empty' },
                { c:colors.primary+'35', l:'Low'   },
                { c:colors.primary+'70', l:'Mid'   },
                { c:colors.primary,      l:'Full'  },
              ].map((x,i) => (
                <View key={i} style={S.lgItem}>
                  <View style={[S.lgDot, { backgroundColor:x.c }]} />
                  <Text style={[S.lgTxt, { color:colors.textTertiary }]}>{x.l}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* ── ACTION BUTTONS ── */}
          <View style={S.actionRow}>
            <TouchableOpacity
              onPress={allSelected ? clearAll : selectAll}
              style={[S.actionBtn, {
                backgroundColor: allSelected ? '#EF444412' : '#10B98112',
                borderColor:     allSelected ? '#EF444430' : '#10B98130',
              }]}
              activeOpacity={0.8}
            >
              <Ionicons
                name={allSelected ? 'close-circle-outline' : 'checkmark-done-outline'}
                size={17} color={allSelected?'#EF4444':'#10B981'}
              />
              <Text style={[S.actionTxt, { color:allSelected?'#EF4444':'#10B981' }]}>
                {allSelected ? 'Clear All' : 'Select All'}
              </Text>
            </TouchableOpacity>

            {!noneSelected && !allSelected && (
              <TouchableOpacity
                onPress={clearAll}
                style={[S.actionBtn, { backgroundColor:'#EF444412', borderColor:'#EF444430' }]}
                activeOpacity={0.8}
              >
                <Ionicons name="trash-outline" size={17} color="#EF4444" />
                <Text style={[S.actionTxt, { color:'#EF4444' }]}>Clear</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={() => {
                if (noneSelected) { Alert.alert('No slots','Select slots to copy.'); return; }
                setCopyModal(true);
              }}
              style={[S.actionBtn, {
                backgroundColor:colors.primary+'12',
                borderColor:colors.primary+'30',
              }]}
              activeOpacity={0.8}
            >
              <Ionicons name="copy-outline" size={17} color={colors.primary} />
              <Text style={[S.actionTxt, { color:colors.primary }]}>Copy Day</Text>
            </TouchableOpacity>
          </View>

          {/* ── SLOT GROUPS ── */}
          {SLOT_GROUPS.map(group => (
            <View key={group.label} style={S.groupBlock}>
              <View style={S.groupHdr}>
                <View style={[S.groupIcon, { backgroundColor:group.color+'18' }]}>
                  <Ionicons name={group.icon as any} size={14} color={group.color} />
                </View>
                <Text style={[S.groupTitle, { color:colors.text }]}>{group.label}</Text>
                <View style={[S.groupBadge, { backgroundColor:group.color+'14' }]}>
                  <Text style={[S.groupBadgeTxt, { color:group.color }]}>
                    {group.slots.filter(s => selectedSlots.includes(s)).length} / {group.slots.length}
                  </Text>
                </View>
              </View>
              <View style={S.slotsGrid}>
                {group.slots.map(time => {
                  const active = selectedSlots.includes(time);
                  return (
                    <TouchableOpacity
                      key={time}
                      onPress={() => toggleSlot(time)}
                      activeOpacity={0.82}
                      style={[S.slot, {
                        backgroundColor: active ? group.color : colors.card??colors.surface,
                        borderColor:     active ? group.color : colors.border,
                        ...(IS_IOS && active ? {
                          shadowColor:group.color,
                          shadowOffset:{ width:0, height:4 },
                          shadowOpacity:0.22,
                          shadowRadius:8,
                        } : { elevation:0 }),
                      }]}
                    >
                      {active && (
                        <View style={S.slotCheck}>
                          <Ionicons name="checkmark" size={9} color="#FFF" />
                        </View>
                      )}
                      <Text style={[S.slotTxt, { color:active?'#FFF':colors.text }]}>{time}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))}

          {/* ── SUMMARY ── */}
          <View style={[S.summaryCard, {
            backgroundColor:colors.card??colors.surface,
            borderColor:colors.border,
          }]}>
            <View style={S.summaryInner}>
              <View style={[S.summaryIconBox, { backgroundColor:colors.primary+'14' }]}>
                <Ionicons name="time-outline" size={22} color={colors.primary} />
              </View>
              <View style={{ flex:1 }}>
                <Text style={[S.summaryTitle, { color:colors.text }]}>{DAY_FULL[selectedDay]}</Text>
                <Text style={[S.summarySub, { color:colors.textSecondary }]}>
                  {selectedSlots.length} slot{selectedSlots.length!==1?'s':''} ·{' '}
                  {(selectedSlots.length*0.5).toFixed(1)} hrs
                </Text>
              </View>
              <View style={[S.summaryPill, { backgroundColor:colors.primary+'12' }]}>
                <Text style={[S.summaryPillTxt, { color:colors.primary }]}>
                  {totalWeeklySlots} this week
                </Text>
              </View>
            </View>
            {lastUpdated && (
              <Text style={[S.lastSaved, { color:colors.textTertiary }]}>
                Last saved: {lastUpdated.toLocaleString('en-US', {
                  month:'short', day:'numeric',
                  hour:'2-digit', minute:'2-digit',
                })}
              </Text>
            )}
          </View>

          {/* ── SAVE BUTTON ── */}
          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.88}
            style={[S.saveBtn, { opacity:saving?0.8:1 }]}
          >
            <LinearGradient
              colors={savedAnim
                ? ['#10B981','#059669']
                : [colors.primary, colors.primaryDark??colors.primary+'DD']}
              start={{ x:0, y:0 }} end={{ x:1, y:0 }}
              style={S.saveBtnGrad}
            >
              {saving ? (
                <><Ionicons name="cloud-upload-outline" size={20} color="#FFF" /><Text style={S.saveBtnTxt}>Saving…</Text></>
              ) : savedAnim ? (
                <><Ionicons name="checkmark-circle" size={20} color="#FFF" /><Text style={S.saveBtnTxt}>Saved!</Text></>
              ) : (
                <><Ionicons name="cloud-upload-outline" size={20} color="#FFF" /><Text style={S.saveBtnTxt}>Save Schedule</Text></>
              )}
            </LinearGradient>
          </TouchableOpacity>

        </ScrollView>
      </Animated.View>

      <CopyDayModal
        visible={copyModal}
        fromDay={selectedDay}
        onClose={() => setCopyModal(false)}
        onCopy={copyDayTo}
        colors={colors}
      />
    </View>
  );
};

// ══════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════
const S = StyleSheet.create({
  root:     { flex:1 },
  center:   { flex:1, alignItems:'center', justifyContent:'center', gap:12 },
  guardTxt: { fontSize:16, fontWeight:'700' },

  hdr: {
    paddingTop:STATUS_H+12, paddingHorizontal:16,
    paddingBottom:20, borderBottomLeftRadius:36,
    borderBottomRightRadius:36, overflow:'hidden', gap:16,
    ...(IS_IOS ? {
      shadowColor:'#000', shadowOffset:{ width:0, height:12 },
      shadowOpacity:0.2, shadowRadius:20,
    } : { elevation:0 }),
  },
  glow1: { position:'absolute', width:220, height:220, borderRadius:110, backgroundColor:'rgba(255,255,255,0.07)', top:-70, right:-55 },
  glow2: { position:'absolute', width:130, height:130, borderRadius:65,  backgroundColor:'rgba(255,255,255,0.04)', bottom:-40, left:-30 },

  hdrRow:    { flexDirection:'row', alignItems:'center', gap:10 },

  // ✅ Back button — always rendered, circular glass style
  backBtn: {
    width:40, height:40, borderRadius:20,
    backgroundColor:'rgba(255,255,255,0.18)',
    borderWidth:1.5, borderColor:'rgba(255,255,255,0.30)',
    alignItems:'center', justifyContent:'center',
    elevation:0,
  },

  hdrTitle:  { color:'#FFF', fontSize:20, fontWeight:'900' },
  hdrSub:    { color:'rgba(255,255,255,0.7)', fontSize:12, marginTop:2 },
  hdrIconBox:{ width:42, height:42, borderRadius:21, backgroundColor:'rgba(255,255,255,0.18)', borderWidth:1.5, borderColor:'rgba(255,255,255,0.28)', alignItems:'center', justifyContent:'center' },

  statRow:  { flexDirection:'row', gap:10 },
  statChip: { flex:1, backgroundColor:'rgba(255,255,255,0.12)', borderRadius:18, padding:12, alignItems:'center', gap:2 },
  statLabel:{ color:'rgba(255,255,255,0.7)', fontSize:10, fontWeight:'600' },
  statVal:  { color:'#FFF', fontSize:22, fontWeight:'900' },
  statHint: { color:'rgba(255,255,255,0.55)', fontSize:9 },

  dayBarWrap:    { paddingVertical:14 },
  dayBarContent: { paddingHorizontal:16, gap:10 },
  dayBtn: { width:76, height:78, borderRadius:20, borderWidth:1.5, alignItems:'center', justifyContent:'center', gap:3, overflow:'hidden', position:'relative', elevation:0 },
  dayFillBg:  { position:'absolute', bottom:0, left:0, right:0, height:5, overflow:'hidden' },
  dayFillBar: { height:'100%' },
  dayLabel:   { fontSize:13, fontWeight:'800' },
  dayCount:   { fontSize:17, fontWeight:'900' },
  dayDot:     { width:5, height:5, borderRadius:3 },

  body:          { flex:1 },
  scrollContent: { paddingHorizontal:16, paddingTop:4 },

  secRow:   { flexDirection:'row', alignItems:'center', justifyContent:'space-between', marginBottom:10 },
  secTitle: { fontSize:17, fontWeight:'900', letterSpacing:0.1 },
  pill:     { flexDirection:'row', alignItems:'center', gap:3, paddingHorizontal:10, paddingVertical:5, borderRadius:10 },
  pillTxt:  { fontSize:11, fontWeight:'700' },

  // Graph
  graphCard:     { borderRadius:22, borderWidth:1, padding:16, marginBottom:20, elevation:0 },
  graphTabRow:   { flexDirection:'row', borderRadius:12, padding:3, marginBottom:14 },
  graphTab:      { flex:1, paddingVertical:7, borderRadius:10, alignItems:'center' },
  graphTabTxt:   { fontSize:12 },
  graphLegend:   { flexDirection:'row', gap:16, marginBottom:10 },
  graphEmpty:    { height:GRAPH_H+30, alignItems:'center', justifyContent:'center', gap:8 },
  graphEmptyTxt: { fontSize:14 },
  graphSummary:  { flexDirection:'row', justifyContent:'space-around', paddingTop:14, marginTop:12, borderTopWidth:StyleSheet.hairlineWidth },
  graphSummItem: { alignItems:'center', gap:3 },
  graphSummVal:  { fontSize:18, fontWeight:'900' },
  graphSummLbl:  { fontSize:10, fontWeight:'500' },

  lgItem: { flexDirection:'row', alignItems:'center', gap:5 },
  lgDot:  { width:8, height:8, borderRadius:4 },
  lgTxt:  { fontSize:11, fontWeight:'500' },

  // Heatmap
  heatCard:   { borderRadius:22, borderWidth:1, padding:16, marginBottom:20, elevation:0 },
  heatBars:   { flexDirection:'row', alignItems:'flex-end', height:90, justifyContent:'space-around', marginBottom:10 },
  heatCol:    { flex:1, alignItems:'center', gap:4 },
  heatTrack:  { flex:1, width:'62%', borderRadius:10, overflow:'hidden', justifyContent:'flex-end', minHeight:60 },
  heatFill:   { width:'100%', borderRadius:10, minHeight:4 },
  heatCount:  { fontSize:9 },
  heatLabel:  { fontSize:11 },
  heatDot:    { width:5, height:5, borderRadius:3 },
  heatLegend: { flexDirection:'row', justifyContent:'center', gap:14, paddingTop:10, borderTopWidth:StyleSheet.hairlineWidth },

  // Actions
  actionRow: { flexDirection:'row', gap:10, marginBottom:22, flexWrap:'wrap' },
  actionBtn: { flexDirection:'row', alignItems:'center', gap:6, paddingHorizontal:14, paddingVertical:10, borderRadius:14, borderWidth:1, elevation:0 },
  actionTxt: { fontSize:13, fontWeight:'700' },

  // Slots
  groupBlock:    { marginBottom:22 },
  groupHdr:      { flexDirection:'row', alignItems:'center', gap:8, marginBottom:12 },
  groupIcon:     { width:28, height:28, borderRadius:14, alignItems:'center', justifyContent:'center' },
  groupTitle:    { flex:1, fontSize:15, fontWeight:'800' },
  groupBadge:    { paddingHorizontal:8, paddingVertical:3, borderRadius:8 },
  groupBadgeTxt: { fontSize:11, fontWeight:'700' },
  slotsGrid:     { flexDirection:'row', flexWrap:'wrap', gap:8 },
  slot: { width:SLOT_W, height:44, borderRadius:14, borderWidth:1.5, alignItems:'center', justifyContent:'center', position:'relative', elevation:0 },
  slotCheck: { position:'absolute', top:4, right:4, width:14, height:14, borderRadius:7, backgroundColor:'rgba(255,255,255,0.25)', alignItems:'center', justifyContent:'center' },
  slotTxt:   { fontSize:12, fontWeight:'700' },

  // Summary
  summaryCard:    { borderRadius:22, borderWidth:1, padding:16, marginBottom:16, elevation:0 },
  summaryInner:   { flexDirection:'row', alignItems:'center', gap:12 },
  summaryIconBox: { width:44, height:44, borderRadius:22, alignItems:'center', justifyContent:'center' },
  summaryTitle:   { fontSize:16, fontWeight:'800' },
  summarySub:     { fontSize:13, marginTop:2 },
  summaryPill:    { paddingHorizontal:10, paddingVertical:6, borderRadius:12 },
  summaryPillTxt: { fontSize:11, fontWeight:'700' },
  lastSaved:      { fontSize:11, textAlign:'center', marginTop:12 },

  // Save
  saveBtn:     { borderRadius:18, overflow:'hidden', marginBottom:8, elevation:0 },
  saveBtnGrad: { flexDirection:'row', alignItems:'center', justifyContent:'center', gap:10, paddingVertical:16 },
  saveBtnTxt:  { color:'#FFF', fontSize:16, fontWeight:'900', letterSpacing:0.3 },
});
