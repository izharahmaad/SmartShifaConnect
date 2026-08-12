// src/screens/doctor/EarningsScreen.tsx
import React, {
  useState, useEffect, useRef, useMemo,
} from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Animated, Easing, Platform, StatusBar, Dimensions, Modal,
} from 'react-native';
import { Ionicons }       from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation }  from '@react-navigation/native';
import { useTheme }       from '../../context/ThemeContext';
import { useAuth }        from '../../context/AuthContext';
import { db }             from '../../firebase/config';
import {
  collection, query, where, onSnapshot, Timestamp,
} from 'firebase/firestore';

const { width: SW, height: SH } = Dimensions.get('window');
const PAD      = 16;
const GAP      = 10;
const IS_IOS   = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;
const TAB_H    = IS_IOS ? 90 : 70;
const CHART_H  = 130;

interface Transaction {
  id: string; patientName: string; dateLabel: string;
  amount: number; status: string; jsDate: Date;
  createdAt: Timestamp|null; appointmentId: string;
  time?: string; type?: string; symptoms?: string; fee?: number;
}
interface Stats {
  total: number; thisMonth: number; lastMonth: number; pending: number;
}
interface ChartBar { day: string; amount: number; }
type Filter = 'thisMonth'|'lastMonth'|'all';

const EARNING_STATUSES = ['completed','confirmed'];
const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

const STATUS_META: Record<string,{ color:string; icon:string; bg:string; label:string }> = {
  completed: { color:'#10B981', icon:'checkmark-circle',      bg:'#10B98114', label:'Completed' },
  confirmed: { color:'#6366F1', icon:'checkmark-done-circle', bg:'#6366F114', label:'Confirmed' },
  pending:   { color:'#F59E0B', icon:'time',                  bg:'#F59E0B14', label:'Pending'   },
};

const FILTERS: { key:Filter; label:string }[] = [
  { key:'thisMonth', label:'This Month' },
  { key:'lastMonth', label:'Last Month' },
  { key:'all',       label:'All Time'   },
];

const fmt = (n:number) =>
  n >= 100000 ? `Rs.${(n/100000).toFixed(1)}L`
  : n >= 1000  ? `Rs.${(n/1000).toFixed(1)}k`
  : `Rs.${n.toLocaleString()}`;

const isThisMonth = (d:Date) => {
  const n = new Date();
  return d.getMonth()===n.getMonth() && d.getFullYear()===n.getFullYear();
};
const isLastMonth = (d:Date) => {
  const n = new Date();
  const l = new Date(n.getFullYear(), n.getMonth()-1, 1);
  return d.getMonth()===l.getMonth() && d.getFullYear()===l.getFullYear();
};

function useAnimCount(target:number) {
  const [n, setN] = useState(0);
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    anim.setValue(0);
    Animated.timing(anim, {
      toValue:target, duration:1100,
      easing:Easing.out(Easing.exp), useNativeDriver:false,
    }).start();
    const id = anim.addListener(({ value }) => setN(Math.round(value)));
    return () => anim.removeListener(id);
  }, [target]);
  return n;
}

// ══════════════════════════════════════════════════
// APPOINTMENT DETAIL BOTTOM SHEET
// ══════════════════════════════════════════════════
const DetailSheet: React.FC<{
  tx: Transaction|null; colors:any; onClose:()=>void;
}> = ({ tx, colors, onClose }) => {
  const slideY = useRef(new Animated.Value(SH)).current;
  const fadeA  = useRef(new Animated.Value(0)).current;
  const visible = !!tx;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeA,  { toValue:1, duration:220, useNativeDriver:true }),
        Animated.spring(slideY, { toValue:0, tension:65, friction:13, useNativeDriver:true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeA,  { toValue:0, duration:180, useNativeDriver:true }),
        Animated.timing(slideY, { toValue:SH, duration:220, easing:Easing.in(Easing.quad), useNativeDriver:true }),
      ]).start();
    }
  }, [visible]);

  if (!tx) return null;

  const meta     = STATUS_META[tx.status] ?? STATUS_META.completed;
  const isEarned = EARNING_STATUSES.includes(tx.status);
  const initials = tx.patientName.split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();

  return (
    <Modal transparent animationType="none" visible={true} onRequestClose={onClose}>
      {/* Backdrop */}
      <Animated.View style={[DS.backdrop, { opacity:fadeA }]}>
        <TouchableOpacity style={StyleSheet.absoluteFillObject} onPress={onClose} activeOpacity={1} />
      </Animated.View>

      {/* Sheet */}
      <Animated.View style={[DS.sheet, {
        backgroundColor: colors.background,
        transform:[{ translateY:slideY }],
      }]}>
        {/* Handle */}
        <View style={[DS.handle, { backgroundColor:colors.border }]} />

        {/* Header gradient strip */}
        <LinearGradient
          colors={[meta.color+'22', meta.color+'06']}
          start={{ x:0, y:0 }} end={{ x:1, y:1 }}
          style={DS.sheetHdr}
        >
          <View style={DS.sheetHdrRow}>
            {/* Avatar */}
            <View style={[DS.avatar, { backgroundColor:meta.color+'22' }]}>
              <Text style={[DS.avatarTxt, { color:meta.color }]}>{initials}</Text>
            </View>
            <View style={{ flex:1 }}>
              <Text style={[DS.patName, { color:colors.text }]} numberOfLines={1}>
                {tx.patientName}
              </Text>
              <View style={[DS.statusBadge, { backgroundColor:meta.bg }]}>
                <Ionicons name={meta.icon as any} size={11} color={meta.color} />
                <Text style={[DS.statusTxt, { color:meta.color }]}>{meta.label}</Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[DS.closeBtn, { backgroundColor:colors.surface, borderColor:colors.border }]}
            >
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Amount hero */}
          <View style={DS.amtRow}>
            <Text style={[DS.amtLabel, { color:colors.textSecondary }]}>
              {isEarned ? 'Amount Earned' : 'Amount Pending'}
            </Text>
            <Text style={[DS.amtValue, { color:isEarned?'#10B981':'#F59E0B' }]}>
              {isEarned?'+':'~'}{fmt(tx.amount)}
            </Text>
          </View>
        </LinearGradient>

        {/* Body */}
        <ScrollView
          style={{ flex:1 }}
          contentContainerStyle={DS.body}
          showsVerticalScrollIndicator={false}
        >
          {/* Detail rows */}
          {[
            { icon:'calendar-outline',  label:'Date',       val:tx.dateLabel,       color:colors.primary },
            { icon:'time-outline',      label:'Time',       val:tx.time||'—',       color:'#6366F1'      },
            { icon:'medical-outline',   label:'Type',       val:tx.type||'—',       color:'#F59E0B'      },
            { icon:'receipt-outline',   label:'Fee',        val:`Rs. ${tx.amount}`, color:'#10B981'      },
          ].map((row,i) => (
            <View key={i} style={[DS.detailRow, { borderBottomColor:colors.border }]}>
              <View style={[DS.detailIcon, { backgroundColor:row.color+'14' }]}>
                <Ionicons name={row.icon as any} size={16} color={row.color} />
              </View>
              <Text style={[DS.detailLabel, { color:colors.textSecondary }]}>{row.label}</Text>
              <Text style={[DS.detailVal, { color:colors.text }]} numberOfLines={1}>{row.val}</Text>
            </View>
          ))}

          {/* Symptoms box */}
          {tx.symptoms ? (
            <View style={[DS.sympBox, {
              backgroundColor:colors.primary+'08',
              borderColor:colors.primary+'18',
            }]}>
              <View style={DS.sympHdr}>
                <Ionicons name="clipboard-outline" size={14} color={colors.primary} />
                <Text style={[DS.sympTitle, { color:colors.primary }]}>Symptoms</Text>
              </View>
              <Text style={[DS.sympTxt, { color:colors.text }]}>{tx.symptoms}</Text>
            </View>
          ) : (
            <View style={[DS.sympBox, {
              backgroundColor:colors.surface,
              borderColor:colors.border,
            }]}>
              <Text style={[DS.sympNone, { color:colors.textTertiary }]}>
                No symptoms recorded
              </Text>
            </View>
          )}

          {/* Appointment ID */}
          <View style={[DS.idRow, { backgroundColor:colors.surface, borderColor:colors.border }]}>
            <Ionicons name="finger-print-outline" size={13} color={colors.textTertiary} />
            <Text style={[DS.idTxt, { color:colors.textTertiary }]} numberOfLines={1}>
              ID: {tx.appointmentId}
            </Text>
          </View>
        </ScrollView>

        {/* Close button */}
        <View style={[DS.footer, { borderTopColor:colors.border, backgroundColor:colors.background }]}>
          <TouchableOpacity
            onPress={onClose}
            style={[DS.footerBtn, { backgroundColor:colors.primary }]}
            activeOpacity={0.88}
          >
            <Text style={DS.footerBtnTxt}>Close</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </Modal>
  );
};

const DS = StyleSheet.create({
  backdrop:    { ...StyleSheet.absoluteFillObject, backgroundColor:'rgba(0,0,0,0.55)' },
  sheet: {
    position:'absolute', bottom:0, left:0, right:0,
    borderTopLeftRadius:32, borderTopRightRadius:32,
    maxHeight:SH*0.82, overflow:'hidden', elevation:0,
  },
  handle:      { width:40, height:4, borderRadius:2, alignSelf:'center', marginTop:12, marginBottom:4 },
  sheetHdr:    { padding:20, paddingBottom:16, gap:14 },
  sheetHdrRow: { flexDirection:'row', alignItems:'center', gap:12 },
  avatar:      { width:52, height:52, borderRadius:26, alignItems:'center', justifyContent:'center', flexShrink:0 },
  avatarTxt:   { fontSize:18, fontWeight:'900' },
  patName:     { fontSize:17, fontWeight:'900', marginBottom:6 },
  statusBadge: { flexDirection:'row', alignItems:'center', gap:5, paddingHorizontal:10, paddingVertical:4, borderRadius:20, alignSelf:'flex-start' },
  statusTxt:   { fontSize:11, fontWeight:'700' },
  closeBtn:    { width:36, height:36, borderRadius:18, borderWidth:1, alignItems:'center', justifyContent:'center', elevation:0 },
  amtRow:      { alignItems:'center', paddingVertical:8, gap:4 },
  amtLabel:    { fontSize:12, fontWeight:'500' },
  amtValue:    { fontSize:36, fontWeight:'900', letterSpacing:-1 },
  body:        { paddingHorizontal:20, paddingBottom:20, gap:0 },
  detailRow:   { flexDirection:'row', alignItems:'center', gap:12, paddingVertical:14, borderBottomWidth:StyleSheet.hairlineWidth },
  detailIcon:  { width:36, height:36, borderRadius:18, alignItems:'center', justifyContent:'center', flexShrink:0 },
  detailLabel: { width:60, fontSize:12, fontWeight:'600' },
  detailVal:   { flex:1, fontSize:14, fontWeight:'700', textAlign:'right' },
  sympBox:     { borderRadius:16, borderWidth:1, padding:14, marginTop:16, gap:8 },
  sympHdr:     { flexDirection:'row', alignItems:'center', gap:6 },
  sympTitle:   { fontSize:12, fontWeight:'700' },
  sympTxt:     { fontSize:14, lineHeight:21 },
  sympNone:    { fontSize:13, textAlign:'center', paddingVertical:4 },
  idRow:       { flexDirection:'row', alignItems:'center', gap:8, borderRadius:12, borderWidth:1, padding:10, marginTop:12 },
  idTxt:       { flex:1, fontSize:11 },
  footer:      { padding:16, borderTopWidth:StyleSheet.hairlineWidth },
  footerBtn:   { borderRadius:16, paddingVertical:15, alignItems:'center', elevation:0 },
  footerBtnTxt:{ color:'#FFF', fontSize:15, fontWeight:'900' },
});

// ══════════════════════════════════════════════════
// EARNINGS CHART
// ══════════════════════════════════════════════════
const EarningsChart: React.FC<{
  data:ChartBar[]; colors:any; primary:string;
}> = ({ data, colors, primary }) => {
  const max      = Math.max(...data.map(d => d.amount), 1);
  const anims    = useRef(data.map(() => new Animated.Value(0))).current;
  const todayIdx = new Date().getDay();

  useEffect(() => {
    anims.forEach(a => a.setValue(0));
    Animated.stagger(55,
      data.map((d,i) =>
        Animated.spring(anims[i], {
          toValue:d.amount/max, tension:55, friction:9, useNativeDriver:false,
        })
      )
    ).start();
  }, [data]);

  return (
    <View style={CH.root}>
      <View style={[CH.yAxis, { height:CHART_H+24 }]}>
        {[max, Math.round(max/2), 0].map((v,i) => (
          <Text key={i} style={[CH.yLbl, { color:colors.textTertiary }]}>
            {v>=1000 ? `${Math.round(v/1000)}k` : v}
          </Text>
        ))}
      </View>
      <View style={{ flex:1 }}>
        {[1,0.5,0].map((p,i) => (
          <View key={i} style={[CH.grid, {
            bottom:24+p*CHART_H, backgroundColor:colors.border+'44',
          }]} />
        ))}
        <View style={[CH.barsRow, { height:CHART_H+24 }]}>
          {data.map((d,i) => {
            const isToday = i===todayIdx;
            const interpH = anims[i].interpolate({
              inputRange:[0,1], outputRange:[0,CHART_H],
            });
            return (
              <View key={i} style={CH.col}>
                {d.amount>0 && (
                  <Text style={[CH.amt, { color:isToday?primary:colors.textTertiary }]}>
                    {d.amount>=1000?`${Math.round(d.amount/1000)}k`:d.amount}
                  </Text>
                )}
                <View style={[CH.track, { backgroundColor:primary+'10', height:CHART_H }]}>
                  <Animated.View style={{ height:interpH, width:'100%', borderRadius:9, overflow:'hidden' }}>
                    <LinearGradient
                      colors={isToday ? [primary, primary+'BB'] : [primary+'80', primary+'25']}
                      start={{ x:0, y:0 }} end={{ x:0, y:1 }}
                      style={StyleSheet.absoluteFillObject}
                    />
                    <View style={CH.cap} />
                  </Animated.View>
                </View>
                <Text style={[CH.day, {
                  color:isToday?primary:colors.textTertiary,
                  fontWeight:isToday?'800':'500',
                }]}>{d.day[0]}</Text>
                {isToday && <View style={[CH.dot, { backgroundColor:primary }]} />}
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
};
const CH = StyleSheet.create({
  root:    { flexDirection:'row', alignItems:'flex-end', paddingTop:8 },
  yAxis:   { width:28, justifyContent:'space-between', alignItems:'flex-end', paddingBottom:22, marginRight:6 },
  yLbl:    { fontSize:9, fontWeight:'500' },
  grid:    { position:'absolute', left:0, right:0, height:StyleSheet.hairlineWidth },
  barsRow: { flex:1, flexDirection:'row', alignItems:'flex-end', justifyContent:'space-between' },
  col:     { flex:1, alignItems:'center', gap:4 },
  amt:     { fontSize:8, fontWeight:'700' },
  track:   { width:'70%', borderRadius:9, justifyContent:'flex-end', overflow:'hidden' },
  cap:     { position:'absolute', top:0, left:0, right:0, height:4, backgroundColor:'rgba(255,255,255,0.32)', borderTopLeftRadius:9, borderTopRightRadius:9 },
  day:     { fontSize:10 },
  dot:     { width:5, height:5, borderRadius:3 },
});

// ══════════════════════════════════════════════════
// STAT PILL
// ══════════════════════════════════════════════════
const StatPill: React.FC<{
  icon:string; color:string; label:string; value:number; colors:any;
}> = ({ icon, color, label, value, colors }) => {
  const display = useAnimCount(value);
  return (
    <View style={[SP.wrap, {
      backgroundColor:colors.card??colors.surface,
      borderColor:color+'25',
    }]}>
      <View style={[SP.iconBox, { backgroundColor:color+'16' }]}>
        <Ionicons name={icon as any} size={18} color={color} />
      </View>
      <Text style={[SP.val, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {fmt(display)}
      </Text>
      <Text style={[SP.lbl, { color:colors.textSecondary }]}>{label}</Text>
    </View>
  );
};
const SP = StyleSheet.create({
  wrap:    { flex:1, borderRadius:20, borderWidth:1, padding:14, alignItems:'center', gap:7, elevation:0 },
  iconBox: { width:38, height:38, borderRadius:19, alignItems:'center', justifyContent:'center' },
  val:     { fontSize:14, fontWeight:'900', textAlign:'center', width:'100%' },
  lbl:     { fontSize:10, fontWeight:'600', textAlign:'center' },
});

// ══════════════════════════════════════════════════
// GROWTH BADGE
// ══════════════════════════════════════════════════
const GrowthBadge: React.FC<{ thisMonth:number; lastMonth:number }> = ({ thisMonth, lastMonth }) => {
  if (!lastMonth) return null;
  const pct = Math.round(((thisMonth-lastMonth)/lastMonth)*100);
  const up  = pct >= 0;
  return (
    <View style={[GB.wrap, { backgroundColor:up?'#10B98118':'#EF444418' }]}>
      <Ionicons name={up?'trending-up':'trending-down'} size={13} color={up?'#10B981':'#EF4444'} />
      <Text style={[GB.txt, { color:up?'#10B981':'#EF4444' }]}>
        {up?'+':''}{pct}% vs last month
      </Text>
    </View>
  );
};
const GB = StyleSheet.create({
  wrap: { flexDirection:'row', alignItems:'center', gap:5, paddingHorizontal:12, paddingVertical:6, borderRadius:20, alignSelf:'center', marginTop:10 },
  txt:  { fontSize:12, fontWeight:'800' },
});

// ══════════════════════════════════════════════════
// TRANSACTION ROW
// ══════════════════════════════════════════════════
const TxRow: React.FC<{
  tx:Transaction; colors:any; onPress:()=>void;
}> = ({ tx, colors, onPress }) => {
  const meta     = STATUS_META[tx.status]??STATUS_META.completed;
  const sc       = useRef(new Animated.Value(1)).current;
  const isEarned = EARNING_STATUSES.includes(tx.status);

  return (
    <Animated.View style={{ transform:[{ scale:sc }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn ={() => Animated.spring(sc, { toValue:0.98, useNativeDriver:true, speed:50 }).start()}
        onPressOut={() => Animated.spring(sc, { toValue:1,    useNativeDriver:true, speed:20 }).start()}
        activeOpacity={1}
        style={[TX.row, {
          backgroundColor:colors.card??colors.surface,
          borderColor:colors.border,
        }]}
      >
        <View style={[TX.strip, { backgroundColor:meta.color }]} />
        <View style={[TX.icon, { backgroundColor:meta.bg }]}>
          <Ionicons name={meta.icon as any} size={18} color={meta.color} />
        </View>
        <View style={TX.mid}>
          <Text style={[TX.name, { color:colors.text }]} numberOfLines={1}>
            {tx.patientName}
          </Text>
          <View style={TX.dateRow}>
            <Ionicons name="calendar-outline" size={10} color={colors.textTertiary} />
            <Text style={[TX.date, { color:colors.textTertiary }]}>{tx.dateLabel}</Text>
            {tx.type && (
              <>
                <View style={[TX.dot, { backgroundColor:colors.border }]} />
                <Text style={[TX.date, { color:colors.textTertiary }]} numberOfLines={1}>
                  {tx.type}
                </Text>
              </>
            )}
          </View>
        </View>
        <View style={TX.right}>
          <Text style={[TX.amount, { color:isEarned?'#10B981':'#F59E0B' }]}>
            {isEarned?'+':'~'}{fmt(tx.amount)}
          </Text>
          <View style={[TX.badge, { backgroundColor:meta.bg }]}>
            <Text style={[TX.badgeTxt, { color:meta.color }]}>
              {tx.status.charAt(0).toUpperCase()+tx.status.slice(1)}
            </Text>
          </View>
        </View>
        {/* Tap hint */}
        <View style={[TX.chevron]}>
          <Ionicons name="chevron-forward" size={14} color={colors.textTertiary} />
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};
const TX = StyleSheet.create({
  row:      { flexDirection:'row', alignItems:'center', borderRadius:20, marginBottom:10, overflow:'hidden', borderWidth:1, elevation:0 },
  strip:    { width:4, alignSelf:'stretch' },
  icon:     { width:44, height:44, borderRadius:22, alignItems:'center', justifyContent:'center', marginHorizontal:12, flexShrink:0 },
  mid:      { flex:1, paddingVertical:14 },
  dateRow:  { flexDirection:'row', alignItems:'center', gap:4, marginTop:3, flexWrap:'wrap' },
  dot:      { width:3, height:3, borderRadius:2 },
  name:     { fontSize:14, fontWeight:'700' },
  date:     { fontSize:11 },
  right:    { alignItems:'flex-end', paddingVertical:14 },
  amount:   { fontSize:14, fontWeight:'900' },
  badge:    { marginTop:5, paddingHorizontal:8, paddingVertical:3, borderRadius:8 },
  badgeTxt: { fontSize:10, fontWeight:'700', textTransform:'capitalize' },
  chevron:  { paddingHorizontal:10 },
});

// ══════════════════════════════════════════════════
// SKELETON
// ══════════════════════════════════════════════════
const Skeleton: React.FC<{ colors:any }> = ({ colors }) => {
  const pulse = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue:1,   duration:700, useNativeDriver:true }),
      Animated.timing(pulse, { toValue:0.4, duration:700, useNativeDriver:true }),
    ])).start();
  }, []);
  return (
    <Animated.View style={{ opacity:pulse }}>
      <View style={[S.skelHdr, { backgroundColor:colors.primary }]} />
      <View style={{ padding:PAD, gap:12 }}>
        {[88,70,180,60,60,60,60].map((h,i) => (
          <View key={i} style={[S.skelBlock, { height:h, backgroundColor:colors.surface }]} />
        ))}
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════
export const EarningsScreen: React.FC<{ navigation?:any }> = ({ navigation:navProp }) => {
  const { colors }  = useTheme() as any;
  const { user }    = useAuth()  as any;
  const rootNav     = useNavigation() as any;
  const nav         = navProp??rootNav;

  const [stats,        setStats]        = useState<Stats>({ total:0, thisMonth:0, lastMonth:0, pending:0 });
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [chartData,    setChartData]    = useState<ChartBar[]>(DAYS.map(d => ({ day:d, amount:0 })));
  const [filter,       setFilter]       = useState<Filter>('thisMonth');
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState<string|null>(null);
  const [selectedTx,   setSelectedTx]   = useState<Transaction|null>(null); // ✅ detail sheet

  const fadeA  = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(20)).current;
  const hScale = useRef(new Animated.Value(0.97)).current;

  useEffect(() => {
    if (!loading) {
      Animated.parallel([
        Animated.timing(fadeA,  { toValue:1, duration:440, easing:Easing.out(Easing.quad), useNativeDriver:true }),
        Animated.spring(slideA, { toValue:0, tension:60, friction:10, useNativeDriver:true }),
        Animated.spring(hScale, { toValue:1, tension:60, friction:9,  useNativeDriver:true }),
      ]).start();
    }
  }, [loading]);

  useEffect(() => {
    if (!user?.uid) { setLoading(false); return; }
    const q = query(
      collection(db,'appointments'),
      where('doctorId','==',user.uid),
      where('status','in',['completed','confirmed','pending'])
    );
    return onSnapshot(q, snap => {
      const list: Transaction[] = snap.docs.map(d => {
        const x         = d.data() as any;
        const createdAt = x.createdAt??null;
        const jsDate    = createdAt?.toDate?.()??
          (x.date ? new Date(x.date+'T00:00:00') : new Date());
        return {
          id:d.id, patientName:x.patientName||'Unknown Patient',
          dateLabel:x.date||jsDate.toLocaleDateString('en-US',{
            month:'short', day:'numeric', year:'numeric',
          }),
          amount:x.fee||0, status:x.status||'completed',
          jsDate, createdAt, appointmentId:d.id,
          time:x.time, type:x.type,
          symptoms:x.symptoms, fee:x.fee,
        };
      });
      list.sort((a,b) => b.jsDate.getTime()-a.jsDate.getTime());
      setTransactions(list);
      const earned = list.filter(t => EARNING_STATUSES.includes(t.status));
      setStats({
        total:     earned.reduce((s,t) => s+t.amount, 0),
        thisMonth: earned.filter(t => isThisMonth(t.jsDate)).reduce((s,t) => s+t.amount, 0),
        lastMonth: earned.filter(t => isLastMonth(t.jsDate)).reduce((s,t) => s+t.amount, 0),
        pending:   list.filter(t => t.status==='pending').reduce((s,t) => s+t.amount, 0),
      });
      const bars: ChartBar[] = DAYS.map(d => ({ day:d, amount:0 }));
      earned.forEach(t => {
        const diff = (Date.now()-t.jsDate.getTime())/86400000;
        if (diff<=7) bars[t.jsDate.getDay()].amount += t.amount;
      });
      setChartData(bars);
      setLoading(false); setError(null);
    }, err => {
      console.error(err);
      setError('Unable to load earnings. Check your connection.');
      setLoading(false);
    });
  }, [user?.uid]);

  const displayStat = useMemo(() =>
    filter==='thisMonth' ? stats.thisMonth
    : filter==='lastMonth' ? stats.lastMonth
    : stats.total,
    [filter, stats]
  );

  const filteredTx = useMemo(() => {
    if (filter==='all') return transactions;
    return transactions.filter(t =>
      filter==='thisMonth' ? isThisMonth(t.jsDate) : isLastMonth(t.jsDate)
    );
  }, [filter, transactions]);

  const completedCount = filteredTx.filter(t => t.status==='completed').length;
  const avgFee = completedCount>0
    ? Math.round(filteredTx.filter(t => t.status==='completed').reduce((s,t) => s+t.amount,0)/completedCount)
    : 0;

  const heroAnim = useAnimCount(displayStat);

  if (loading) return <Skeleton colors={colors} />;

  return (
    <View style={[S.root, { backgroundColor:colors.background }]}>

      {/* ══════════ HEADER ══════════ */}
      <Animated.View style={{ transform:[{ scale:hScale }] }}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark??colors.primary+'CC']}
          start={{ x:0, y:0 }} end={{ x:1, y:1 }}
          style={S.hdr}
        >
          <View style={S.glow1} pointerEvents="none" />
          <View style={S.glow2} pointerEvents="none" />

          <View style={S.hRow}>
            {/* ✅ Back button */}
            <TouchableOpacity
              style={S.backBtn}
              onPress={() => { if(nav.canGoBack()) nav.goBack(); else nav.navigate('Dashboard'); }}
              hitSlop={{ top:10, bottom:10, left:10, right:10 }}
            >
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>
            <View style={{ flex:1 }}>
              <Text style={S.hTitle}>Earnings</Text>
              <Text style={S.hSub}>Financial overview</Text>
            </View>
            <TouchableOpacity
              style={S.circBtn}
              onPress={() => { try { nav.navigate('AppointmentRequests'); } catch { /* no-op */ } }}
            >
              <Ionicons name="calendar-outline" size={18} color="#FFF" />
            </TouchableOpacity>
          </View>

          <View style={S.heroWrap}>
            <View style={[S.heroPill, { backgroundColor:'rgba(255,255,255,0.14)' }]}>
              <Text style={S.heroPillTxt}>
                {filter==='thisMonth'?'This Month':filter==='lastMonth'?'Last Month':'All Time'}
              </Text>
            </View>
            <Text style={S.heroAmt}>Rs. {heroAnim.toLocaleString()}</Text>
            <GrowthBadge thisMonth={stats.thisMonth} lastMonth={stats.lastMonth} />
          </View>

          <View style={[S.tabRow, { backgroundColor:'rgba(0,0,0,0.15)' }]}>
            {FILTERS.map(f => (
              <TouchableOpacity
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={[S.tab, filter===f.key && S.tabActive]}
              >
                <Text style={[S.tabTxt, {
                  color:filter===f.key?'#FFF':'rgba(255,255,255,0.6)',
                  fontWeight:filter===f.key?'800':'500',
                }]}>{f.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ══════════ BODY ══════════ */}
      <Animated.View style={[S.body, { opacity:fadeA, transform:[{ translateY:slideA }] }]}>
        <ScrollView
          contentContainerStyle={[S.scroll, { paddingBottom:TAB_H+24 }]}
          showsVerticalScrollIndicator={false}
        >
          {error && (
            <View style={[S.errorBar, { backgroundColor:'#EF444414', borderColor:'#EF444430' }]}>
              <Ionicons name="alert-circle" size={16} color="#EF4444" />
              <Text style={[S.errorTxt, { color:'#EF4444' }]}>{error}</Text>
            </View>
          )}

          {/* Stat pills */}
          <View style={S.pillRow}>
            <StatPill icon="cash"        color="#10B981" label="Earned"  value={displayStat}     colors={colors} />
            <StatPill icon="time"        color="#F59E0B" label="Pending" value={stats.pending}   colors={colors} />
            <StatPill icon="trending-up" color="#6366F1" label="Last Mo" value={stats.lastMonth} colors={colors} />
          </View>

          {/* Metrics */}
          <View style={[S.metricsCard, {
            backgroundColor:colors.card??colors.surface, borderColor:colors.border,
          }]}>
            {[
              { icon:'calendar',         color:colors.primary, val:filteredTx.length, lbl:'Transactions', prefix:''    },
              { icon:'checkmark-circle', color:'#10B981',      val:completedCount,    lbl:'Completed',    prefix:''    },
              { icon:'pulse',            color:'#06B6D4',      val:avgFee,            lbl:'Avg. Fee',     prefix:'Rs.' },
            ].map((m,i) => (
              <React.Fragment key={i}>
                <View style={S.metricItem}>
                  <View style={[S.metricIconBox, { backgroundColor:m.color+'14' }]}>
                    <Ionicons name={m.icon as any} size={16} color={m.color} />
                  </View>
                  <Text style={[S.metricVal, { color:colors.text }]}>{m.prefix}{m.val}</Text>
                  <Text style={[S.metricLbl, { color:colors.textSecondary }]}>{m.lbl}</Text>
                </View>
                {i<2 && <View style={[S.metricDiv, { backgroundColor:colors.border }]} />}
              </React.Fragment>
            ))}
          </View>

          {/* Chart */}
          <View style={S.secRow}>
            <Text style={[S.secTitle, { color:colors.text }]}>Weekly Earnings</Text>
            <View style={[S.pill, { backgroundColor:colors.primary+'14' }]}>
              <Text style={[S.pillTxt, { color:colors.primary }]}>Last 7 days</Text>
            </View>
          </View>
          <View style={[S.chartCard, {
            backgroundColor:colors.card??colors.surface, borderColor:colors.border,
          }]}>
            <View style={S.chartSummRow}>
              {[
                { lbl:'Peak',  val:Math.max(...chartData.map(d => d.amount)), c:colors.primary, money:true  },
                { lbl:'Total', val:chartData.reduce((s,d) => s+d.amount,0),   c:'#10B981',      money:true  },
                { lbl:'Days',  val:chartData.filter(d => d.amount>0).length,  c:'#6366F1',      money:false },
              ].map((item,i) => (
                <View key={i} style={[S.summChip, { backgroundColor:item.c+'12' }]}>
                  <View style={[S.summDot, { backgroundColor:item.c }]} />
                  <Text style={[S.summVal, { color:item.c }]}>
                    {item.money ? fmt(item.val as number) : item.val}
                  </Text>
                  <Text style={[S.summLbl, { color:colors.textSecondary }]}>{item.lbl}</Text>
                </View>
              ))}
            </View>
            <View style={[S.divider, { backgroundColor:colors.border }]} />
            <EarningsChart data={chartData} colors={colors} primary={colors.primary} />
            <Text style={[S.chartFoot, { color:colors.textTertiary }]}>
              Earnings by day · this week
            </Text>
          </View>

          {/* Transactions */}
          <View style={S.secRow}>
            <Text style={[S.secTitle, { color:colors.text }]}>Transactions</Text>
            <View style={[S.pill, { backgroundColor:colors.primary+'14' }]}>
              <Text style={[S.pillTxt, { color:colors.primary }]}>{filteredTx.length} records</Text>
            </View>
          </View>

          {/* Tap hint */}
          {filteredTx.length > 0 && (
            <View style={[S.tapHint, { backgroundColor:colors.primary+'0C' }]}>
              <Ionicons name="finger-print-outline" size={13} color={colors.primary} />
              <Text style={[S.tapHintTxt, { color:colors.primary }]}>
                Tap any transaction to view details
              </Text>
            </View>
          )}

          {filteredTx.length===0 ? (
            <View style={[S.emptyCard, {
              backgroundColor:colors.card??colors.surface, borderColor:colors.border,
            }]}>
              <View style={[S.emptyIcon, { backgroundColor:colors.primary+'12' }]}>
                <Ionicons name="wallet-outline" size={34} color={colors.primary} />
              </View>
              <Text style={[S.emptyTitle, { color:colors.text }]}>No transactions found</Text>
              <Text style={[S.emptySub, { color:colors.textSecondary }]}>
                Earnings appear here after appointments are completed
              </Text>
            </View>
          ) : (
            filteredTx.map(tx => (
              <TxRow
                key={tx.id}
                tx={tx}
                colors={colors}
                onPress={() => setSelectedTx(tx)} // ✅ opens bottom sheet
              />
            ))
          )}
        </ScrollView>
      </Animated.View>

      {/* ✅ DETAIL BOTTOM SHEET — no navigator needed */}
      {selectedTx && (
        <DetailSheet
          tx={selectedTx}
          colors={colors}
          onClose={() => setSelectedTx(null)}
        />
      )}
    </View>
  );
};

// ══════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════
const S = StyleSheet.create({
  root:      { flex:1 },
  skelHdr:   { height:STATUS_H+200, borderBottomLeftRadius:36, borderBottomRightRadius:36 },
  skelBlock: { borderRadius:16 },

  hdr: {
    paddingTop:STATUS_H+12, paddingHorizontal:PAD,
    paddingBottom:0, borderBottomLeftRadius:36,
    borderBottomRightRadius:36, overflow:'hidden',
    ...(IS_IOS?{ shadowColor:'#000', shadowOffset:{ width:0, height:12 }, shadowOpacity:0.2, shadowRadius:20 }:{ elevation:0 }),
  },
  glow1: { position:'absolute', width:220, height:220, borderRadius:110, backgroundColor:'rgba(255,255,255,0.07)', top:-70, right:-50 },
  glow2: { position:'absolute', width:140, height:140, borderRadius:70,  backgroundColor:'rgba(255,255,255,0.04)', bottom:-50, left:-30 },

  hRow:    { flexDirection:'row', alignItems:'center', gap:10, marginBottom:18 },
  backBtn: { width:40, height:40, borderRadius:20, backgroundColor:'rgba(255,255,255,0.18)', borderWidth:1.5, borderColor:'rgba(255,255,255,0.3)', alignItems:'center', justifyContent:'center', elevation:0 },
  hTitle:  { color:'#FFF', fontSize:20, fontWeight:'900' },
  hSub:    { color:'rgba(255,255,255,0.72)', fontSize:12, marginTop:2 },
  circBtn: { width:40, height:40, borderRadius:20, backgroundColor:'rgba(255,255,255,0.18)', borderWidth:1.5, borderColor:'rgba(255,255,255,0.28)', alignItems:'center', justifyContent:'center', elevation:0 },

  heroWrap:   { alignItems:'center', paddingBottom:20 },
  heroPill:   { paddingHorizontal:12, paddingVertical:5, borderRadius:20, marginBottom:8 },
  heroPillTxt:{ color:'rgba(255,255,255,0.85)', fontSize:12, fontWeight:'600' },
  heroAmt:    { color:'#FFF', fontSize:40, fontWeight:'900', letterSpacing:-1.5 },

  tabRow:    { flexDirection:'row', marginHorizontal:-PAD, paddingHorizontal:PAD },
  tab:       { flex:1, paddingVertical:14, alignItems:'center' },
  tabActive: { borderBottomWidth:2.5, borderBottomColor:'#FFF' },
  tabTxt:    { fontSize:13 },

  body:   { flex:1 },
  scroll: { paddingHorizontal:PAD, paddingTop:16 },

  errorBar: { flexDirection:'row', alignItems:'center', gap:8, padding:12, borderRadius:14, marginBottom:14, borderWidth:1 },
  errorTxt: { flex:1, fontSize:13, fontWeight:'600' },

  pillRow: { flexDirection:'row', gap:GAP, marginBottom:14 },

  metricsCard:   { flexDirection:'row', alignItems:'center', borderRadius:22, borderWidth:1, paddingVertical:16, paddingHorizontal:4, marginBottom:20, elevation:0 },
  metricItem:    { flex:1, alignItems:'center', gap:6 },
  metricIconBox: { width:36, height:36, borderRadius:18, alignItems:'center', justifyContent:'center' },
  metricVal:     { fontSize:15, fontWeight:'900' },
  metricLbl:     { fontSize:10, fontWeight:'600' },
  metricDiv:     { width:StyleSheet.hairlineWidth, height:44 },

  secRow:   { flexDirection:'row', alignItems:'center', justifyContent:'space-between', marginBottom:12 },
  secTitle: { fontSize:17, fontWeight:'900', letterSpacing:0.1 },
  pill:     { flexDirection:'row', alignItems:'center', gap:3, paddingHorizontal:10, paddingVertical:5, borderRadius:10 },
  pillTxt:  { fontSize:11, fontWeight:'700' },

  chartCard:    { borderRadius:22, borderWidth:1, padding:18, marginBottom:20, elevation:0 },
  chartSummRow: { flexDirection:'row', justifyContent:'space-around', marginBottom:12 },
  summChip:     { flexDirection:'row', alignItems:'center', gap:5, paddingHorizontal:10, paddingVertical:7, borderRadius:20 },
  summDot:      { width:6, height:6, borderRadius:3 },
  summVal:      { fontSize:12, fontWeight:'800' },
  summLbl:      { fontSize:10, fontWeight:'500' },
  divider:      { height:StyleSheet.hairlineWidth, marginBottom:10 },
  chartFoot:    { fontSize:10, textAlign:'center', marginTop:10 },

  tapHint:    { flexDirection:'row', alignItems:'center', gap:6, paddingHorizontal:12, paddingVertical:8, borderRadius:12, marginBottom:12 },
  tapHintTxt: { fontSize:12, fontWeight:'600' },

  emptyCard:  { borderRadius:22, borderWidth:1, alignItems:'center', paddingVertical:42, gap:12, marginBottom:20, elevation:0 },
  emptyIcon:  { width:76, height:76, borderRadius:38, alignItems:'center', justifyContent:'center' },
  emptyTitle: { fontSize:16, fontWeight:'800', marginTop:4 },
  emptySub:   { fontSize:13, textAlign:'center', paddingHorizontal:24 },
});
