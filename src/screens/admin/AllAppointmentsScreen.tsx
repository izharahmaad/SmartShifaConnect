// src/screens/admin/AllAppointmentsScreen.tsx
import React, {
  useState, useEffect, useRef, useMemo, useCallback,
} from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, Alert, Animated, Easing, Platform,
  StatusBar, Dimensions, TextInput, Modal, PanResponder,
  ScrollView,
} from 'react-native';
import { Ionicons }         from '@expo/vector-icons';
import { LinearGradient }   from 'expo-linear-gradient';
import { useTheme }         from '../../context/ThemeContext';
import { useAuth }          from '../../context/AuthContext';
import { GlassmorphicCard } from '../../components/GlassmorphicCard';
import { db }               from '../../firebase/config';
import {
  collection, query, orderBy,
  doc, updateDoc, deleteDoc,
  writeBatch, Timestamp, onSnapshot,
} from 'firebase/firestore';
import { Appointment } from '../../types';

// ── Layout ────────────────────────────────────────────────────────────
const { width: SW, height: SH } = Dimensions.get('window');
const STATUS_H        = Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 50;
const TAB_H           = Platform.OS === 'ios' ? 90 : 70;
const SWIPE_THRESHOLD = SW * 0.28;

// ── Filter config ─────────────────────────────────────────────────────
type FilterType = 'all' | 'pending' | 'confirmed' | 'completed' | 'cancelled';

const FILTERS: { key: FilterType; label: string; color: string; icon: string }[] = [
  { key: 'all',       label: 'All',       color: '#6366F1', icon: 'apps'                  },
  { key: 'pending',   label: 'Pending',   color: '#F59E0B', icon: 'time'                  },
  { key: 'confirmed', label: 'Confirmed', color: '#06B6D4', icon: 'checkmark-done-circle' },
  { key: 'completed', label: 'Completed', color: '#10B981', icon: 'checkmark-circle'      },
  { key: 'cancelled', label: 'Cancelled', color: '#EF4444', icon: 'close-circle'          },
];

const STATUS_META: Record<string, { color: string; icon: string; bg: string; label: string }> = {
  pending:   { color: '#F59E0B', icon: 'time',                  bg: '#F59E0B16', label: 'Pending'   },
  confirmed: { color: '#06B6D4', icon: 'checkmark-done-circle', bg: '#06B6D416', label: 'Confirmed' },
  completed: { color: '#10B981', icon: 'checkmark-circle',      bg: '#10B98116', label: 'Completed' },
  cancelled: { color: '#EF4444', icon: 'close-circle',          bg: '#EF444416', label: 'Cancelled' },
};

// ── Helpers ───────────────────────────────────────────────────────────
const fmtRev = (n: number) =>
  n >= 100000 ? `Rs.${(n / 100000).toFixed(1)}L`
  : n >= 1000  ? `Rs.${(n / 1000).toFixed(1)}k`
  : `Rs.${n.toLocaleString()}`;

const timeAgo = (d: Date): string => {
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60)    return 'Just now';
  if (s < 3600)  return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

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
      <View style={[sk.hdr, { backgroundColor: colors.primary }]} />
      <View style={{ padding: 16, gap: 12 }}>
        {[56, 140, 48, 140, 140, 140].map((h, i) => (
          <View key={i} style={[sk.b, { height: h, backgroundColor: colors.surface }]} />
        ))}
      </View>
    </Animated.View>
  );
};
const sk = StyleSheet.create({
  hdr: { height: STATUS_H + 180, borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  b:   { borderRadius: 16 },
});

// ══════════════════════════════════════════════════════════════════════
// SWIPEABLE APPOINTMENT CARD
// ══════════════════════════════════════════════════════════════════════
const SwipeCard: React.FC<{
  item:           Appointment;
  colors:         any;
  selected:       boolean;
  bulkMode:       boolean;
  onLongPress:    () => void;
  onDelete:       () => void;
  onStatusChange: (s: Appointment['status']) => void;
  index:          number;
}> = ({ item, colors, selected, bulkMode, onLongPress, onDelete, onStatusChange, index }) => {
  const meta       = STATUS_META[item.status] ?? STATUS_META.pending;
  const translateX = useRef(new Animated.Value(0)).current;
  const cardScale  = useRef(new Animated.Value(0.96)).current;
  const fadeA      = useRef(new Animated.Value(0)).current;
  const [swiping,  setSwiping] = useState<'left' | 'right' | null>(null);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA, {
        toValue: 1, duration: 320,
        delay: Math.min(index * 55, 400),
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(cardScale, {
        toValue: 1, tension: 60, friction: 9,
        delay: Math.min(index * 55, 400),
        useNativeDriver: true,
      } as any),
    ]).start();
  }, []);

  const resetSwipe = () =>
    Animated.spring(translateX, {
      toValue: 0, tension: 70, friction: 10, useNativeDriver: true,
    }).start(() => setSwiping(null));

  const canConfirm  = item.status === 'pending';
  const canComplete = item.status === 'confirmed';
  const canAct      = canConfirm || canComplete;

  const panResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) =>
      Math.abs(g.dx) > 8 && Math.abs(g.dy) < 20 && !bulkMode,
    onPanResponderGrant: () =>
      Animated.spring(cardScale, { toValue: 0.985, useNativeDriver: true, speed: 50 }).start(),
    onPanResponderMove: (_, g) => {
      setSwiping(g.dx < 0 ? 'left' : 'right');
      translateX.setValue(Math.max(-SW * 0.45, Math.min(SW * 0.45, g.dx)));
    },
    onPanResponderRelease: (_, g) => {
      Animated.spring(cardScale, { toValue: 1, useNativeDriver: true, speed: 20 }).start();
      if (g.dx < -SWIPE_THRESHOLD)
        Animated.spring(translateX, { toValue: -SW * 0.38, tension: 70, friction: 10, useNativeDriver: true }).start();
      else if (g.dx > SWIPE_THRESHOLD && canAct)
        Animated.spring(translateX, { toValue: SW * 0.38, tension: 70, friction: 10, useNativeDriver: true }).start();
      else
        resetSwipe();
    },
  }), [bulkMode, canAct]);

  const leftBg  = translateX.interpolate({ inputRange: [-SW * 0.45, 0], outputRange: ['#EF4444', '#EF444430'], extrapolate: 'clamp' });
  const rightBg = translateX.interpolate({ inputRange: [0, SW * 0.45], outputRange: ['#06B6D430', '#06B6D4'],  extrapolate: 'clamp' });
  const leftIconScale  = translateX.interpolate({ inputRange: [-SW * 0.45, -SWIPE_THRESHOLD, 0], outputRange: [1.2, 1, 0.6], extrapolate: 'clamp' });
  const rightIconScale = translateX.interpolate({ inputRange: [0, SWIPE_THRESHOLD, SW * 0.45],   outputRange: [0.6, 1, 1.2], extrapolate: 'clamp' });

  const cardStyle = StyleSheet.flatten([
    sc.card,
    selected && {
      borderWidth:   2.5,
      borderColor:   colors.primary,
      shadowColor:   colors.primary,
      shadowOpacity: 0.25,
      shadowRadius:  12,
      elevation:     8,
    },
  ]);

  return (
    <Animated.View style={[sc.wrap, { opacity: fadeA, transform: [{ scale: cardScale }] }]}>

      {canAct && (
        <Animated.View style={[sc.actionBg, sc.actionRight, { backgroundColor: rightBg }]}>
          <Animated.View style={{ transform: [{ scale: rightIconScale }], alignItems: 'center', gap: 5 }}>
            <View style={sc.actionIconCircle}>
              <Ionicons
                name={canComplete ? 'checkmark-done-circle' : 'checkmark-circle'}
                size={30} color="#FFF"
              />
            </View>
            <Text style={sc.actionLbl}>{canComplete ? 'Complete' : 'Confirm'}</Text>
          </Animated.View>
        </Animated.View>
      )}

      <Animated.View style={[sc.actionBg, sc.actionLeft, { backgroundColor: leftBg }]}>
        <Animated.View style={{ transform: [{ scale: leftIconScale }], alignItems: 'center', gap: 8 }}>
          <TouchableOpacity onPress={() => { resetSwipe(); onDelete(); }} style={sc.leftActionBtn}>
            <View style={sc.actionIconCircle}>
              <Ionicons name="trash" size={24} color="#FFF" />
            </View>
            <Text style={sc.actionLbl}>Delete</Text>
          </TouchableOpacity>
          {item.status !== 'cancelled' && (
            <TouchableOpacity
              onPress={() => { resetSwipe(); onStatusChange('cancelled'); }}
              style={sc.leftActionBtn}
            >
              <View style={sc.actionIconCircle}>
                <Ionicons name="close-circle" size={24} color="#FFF" />
              </View>
              <Text style={sc.actionLbl}>Cancel</Text>
            </TouchableOpacity>
          )}
        </Animated.View>
      </Animated.View>

      <Animated.View style={{ transform: [{ translateX }] }} {...panResponder.panHandlers}>
        <TouchableOpacity
          onLongPress={onLongPress}
          onPress={() => {
            if (swiping) { resetSwipe(); return; }
            if (bulkMode) onLongPress();
          }}
          activeOpacity={0.97}
        >
          <GlassmorphicCard style={cardStyle}>

            <LinearGradient
              colors={[meta.color, meta.color + '55']}
              start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }}
              style={sc.strip}
            />

            <View style={sc.inner}>

              <View style={sc.hdr}>
                {bulkMode && (
                  <Animated.View style={[sc.selCircle, {
                    backgroundColor: selected ? colors.primary : 'transparent',
                    borderColor:     selected ? colors.primary : colors.border,
                    transform: [{ scale: selected ? 1.1 : 1 }],
                  }]}>
                    {selected && <Ionicons name="checkmark" size={11} color="#FFF" />}
                  </Animated.View>
                )}

                <LinearGradient
                  colors={[meta.color + 'EE', meta.color + '88']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={sc.avatar}
                >
                  <Text style={sc.avatarTxt}>
                    {item.patientName?.charAt(0)?.toUpperCase() ?? '?'}
                  </Text>
                  <View style={[sc.avatarDot, { backgroundColor: meta.color, borderColor: colors.surface }]} />
                </LinearGradient>

                <View style={{ flex: 1 }}>
                  <Text style={[sc.pName, { color: colors.text }]} numberOfLines={1}>
                    {item.patientName}
                  </Text>
                  <View style={sc.dRow}>
                    <View style={[sc.dIconWrap, { backgroundColor: meta.color + '18' }]}>
                      <Ionicons name="medkit-outline" size={10} color={meta.color} />
                    </View>
                    <Text style={[sc.dName, { color: colors.textSecondary }]} numberOfLines={1}>
                      {item.doctorName}
                    </Text>
                  </View>
                </View>

                <View style={[sc.pill, { backgroundColor: meta.bg }]}>
                  <View style={[sc.pillDot, { backgroundColor: meta.color }]} />
                  <Text style={[sc.pillTxt, { color: meta.color }]}>{meta.label}</Text>
                </View>
              </View>

              <LinearGradient
                colors={[meta.color + '30', 'transparent', meta.color + '30']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={sc.divider}
              />

              <View style={sc.chips}>
                {[
                  { icon: 'calendar-outline', v: item.date,                                c: '#6366F1' },
                  { icon: 'time-outline',     v: item.time,                                c: '#F59E0B' },
                  { icon: 'cash-outline',     v: `Rs.${(item.fee || 0).toLocaleString()}`, c: '#10B981' },
                  ...(item.type ? [{ icon: 'videocam-outline', v: item.type,              c: '#06B6D4' }] : []),
                ].map((c, i) => (
                  <View key={i} style={[sc.chip, { backgroundColor: c.c + '12' }]}>
                    <Ionicons name={c.icon as any} size={11} color={c.c} />
                    <Text style={[sc.chipTxt, { color: colors.textSecondary }]}>{c.v}</Text>
                  </View>
                ))}
                {item.createdAt && (
                  <View style={[sc.chip, { backgroundColor: colors.primary + '0C' }]}>
                    <View style={[sc.chipDot, { backgroundColor: colors.primary }]} />
                    <Text style={[sc.chipTxt, { color: colors.textTertiary }]}>
                      {timeAgo(item.createdAt instanceof Date ? item.createdAt : new Date())}
                    </Text>
                  </View>
                )}
              </View>

              {!!item.symptoms && (
                <View style={[sc.symptoms, {
                  backgroundColor: colors.primary + '08',
                  borderLeftColor: meta.color,
                }]}>
                  <Text style={[sc.sympLbl, { color: meta.color }]}>SYMPTOMS</Text>
                  <Text style={[sc.sympTxt, { color: colors.text }]} numberOfLines={2}>
                    {item.symptoms}
                  </Text>
                </View>
              )}

              {!bulkMode && item.status !== 'completed' && item.status !== 'cancelled' && (
                <View style={sc.actRow}>
                  {canConfirm && (
                    <TouchableOpacity
                      onPress={() => onStatusChange('confirmed')}
                      style={[sc.actBtn, { backgroundColor: '#06B6D412', borderColor: '#06B6D435' }]}
                    >
                      <Ionicons name="checkmark-circle" size={14} color="#06B6D4" />
                      <Text style={[sc.actTxt, { color: '#06B6D4' }]}>Confirm</Text>
                    </TouchableOpacity>
                  )}
                  {canComplete && (
                    <TouchableOpacity
                      onPress={() => onStatusChange('completed')}
                      style={[sc.actBtn, { backgroundColor: '#10B98112', borderColor: '#10B98135' }]}
                    >
                      <Ionicons name="checkmark-done-circle" size={14} color="#10B981" />
                      <Text style={[sc.actTxt, { color: '#10B981' }]}>Complete</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={() => onStatusChange('cancelled')}
                    style={[sc.actBtn, { backgroundColor: '#EF444412', borderColor: '#EF444435' }]}
                  >
                    <Ionicons name="close-circle" size={14} color="#EF4444" />
                    <Text style={[sc.actTxt, { color: '#EF4444' }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={onDelete}
                    style={[sc.actBtn, { backgroundColor: '#EF444412', borderColor: '#EF444435' }]}
                  >
                    <Ionicons name="trash-outline" size={14} color="#EF4444" />
                    <Text style={[sc.actTxt, { color: '#EF4444' }]}>Delete</Text>
                  </TouchableOpacity>
                </View>
              )}

              {index < 2 && !bulkMode && (
                <View style={sc.swipeHint}>
                  <Ionicons name="arrow-back-outline"    size={10} color={colors.textTertiary} />
                  <Text style={[sc.swipeHintTxt, { color: colors.textTertiary }]}>
                    Swipe for quick actions
                  </Text>
                  <Ionicons name="arrow-forward-outline" size={10} color={colors.textTertiary} />
                </View>
              )}

            </View>
          </GlassmorphicCard>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
};

const sc = StyleSheet.create({
  wrap:             { marginBottom: 14, position: 'relative' },
  card:             { flexDirection: 'row', padding: 0, overflow: 'hidden', borderRadius: 20 },
  strip:            { width: 5, alignSelf: 'stretch' },
  inner:            { flex: 1, padding: 15, gap: 11 },
  hdr:              { flexDirection: 'row', alignItems: 'center', gap: 10 },
  selCircle:        { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  avatar:           { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', flexShrink: 0, position: 'relative' },
  avatarTxt:        { color: '#FFF', fontSize: 20, fontWeight: '800' },
  avatarDot:        { position: 'absolute', bottom: 1, right: 1, width: 11, height: 11, borderRadius: 6, borderWidth: 2 },
  dRow:             { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  dIconWrap:        { width: 16, height: 16, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  pName:            { fontSize: 15, fontWeight: '800', letterSpacing: 0.1 },
  dName:            { fontSize: 12, fontWeight: '500', flex: 1 },
  pill:             { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12, flexShrink: 0 },
  pillDot:          { width: 5, height: 5, borderRadius: 3 },
  pillTxt:          { fontSize: 10, fontWeight: '700' },
  divider:          { height: 1 },
  chips:            { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip:             { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10 },
  chipTxt:          { fontSize: 11, fontWeight: '600' },
  chipDot:          { width: 5, height: 5, borderRadius: 3 },
  symptoms:         { borderRadius: 12, padding: 11, gap: 4, borderLeftWidth: 3 },
  sympLbl:          { fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  sympTxt:          { fontSize: 12, lineHeight: 18 },
  actRow:           { flexDirection: 'row', gap: 7, flexWrap: 'wrap' },
  actBtn:           { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 11, borderWidth: 1.2 },
  actTxt:           { fontSize: 11, fontWeight: '800' },
  swipeHint:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: 0.45, paddingTop: 2 },
  swipeHintTxt:     { fontSize: 10, fontWeight: '500' },
  actionBg:         { position: 'absolute', top: 0, bottom: 14, width: SW * 0.44, justifyContent: 'center', alignItems: 'center', borderRadius: 20 },
  actionRight:      { left: 0 },
  actionLeft:       { right: 0 },
  actionIconCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  actionLbl:        { color: '#FFF', fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  leftActionBtn:    { alignItems: 'center', gap: 4 },
});

// ══════════════════════════════════════════════════════════════════════
// BULK ACTION BAR
// ══════════════════════════════════════════════════════════════════════
const BulkBar: React.FC<{
  count:      number; colors: any;
  onConfirm:  () => void; onComplete: () => void;
  onCancel:   () => void; onDelete:   () => void;
  onExit:     () => void;
}> = ({ count, colors, onConfirm, onComplete, onCancel, onDelete, onExit }) => {
  const slideY = useRef(new Animated.Value(120)).current;
  useEffect(() => {
    Animated.spring(slideY, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={[bb.wrap, { backgroundColor: colors.surface, transform: [{ translateY: slideY }] }]}>
      <LinearGradient
        colors={[colors.primary, colors.primaryDark ?? colors.primary + 'CC']}
        style={bb.topBar}
      >
        <TouchableOpacity onPress={onExit} style={bb.closeBtn}>
          <Ionicons name="close" size={18} color="#FFF" />
        </TouchableOpacity>
        <View style={{ alignItems: 'center' }}>
          <Text style={bb.topTxt}>{count} selected</Text>
          <Text style={bb.topSub}>Choose an action below</Text>
        </View>
        <View style={{ width: 32 }} />
      </LinearGradient>
      <View style={bb.btns}>
        {[
          { label: 'Confirm',  icon: 'checkmark-circle',      color: '#06B6D4', fn: onConfirm  },
          { label: 'Complete', icon: 'checkmark-done-circle', color: '#10B981', fn: onComplete },
          { label: 'Cancel',   icon: 'close-circle',          color: '#F59E0B', fn: onCancel   },
          { label: 'Delete',   icon: 'trash',                 color: '#EF4444', fn: onDelete   },
        ].map((b, i) => (
          <TouchableOpacity
            key={i} onPress={b.fn}
            style={[bb.btn, { backgroundColor: b.color + '12' }]}
          >
            <View style={[bb.btnIcon, { backgroundColor: b.color + '18' }]}>
              <Ionicons name={b.icon as any} size={20} color={b.color} />
            </View>
            <Text style={[bb.btnTxt, { color: b.color }]}>{b.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </Animated.View>
  );
};
const bb = StyleSheet.create({
  wrap:     { position: 'absolute', bottom: 0, left: 0, right: 0, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden', elevation: 30, shadowColor: '#000', shadowOffset: { width: 0, height: -6 }, shadowOpacity: 0.15, shadowRadius: 20 },
  topBar:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  topTxt:   { color: '#FFF', fontSize: 16, fontWeight: '800' },
  topSub:   { color: 'rgba(255,255,255,0.7)', fontSize: 11, marginTop: 1 },
  btns:     { flexDirection: 'row', padding: 16, gap: 10 },
  btn:      { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 16, gap: 6 },
  btnIcon:  { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  btnTxt:   { fontSize: 11, fontWeight: '800' },
});

// ══════════════════════════════════════════════════════════════════════
// LIVE ANALYTICS BOTTOM SHEET - FIXED: No hooks inside loops
// ══════════════════════════════════════════════════════════════════════
const AnalyticsSheet: React.FC<{
  visible:      boolean;
  onClose:      () => void;
  appointments: Appointment[];
  colors:       any;
}> = ({ visible, onClose, appointments, colors }) => {
  const slideY = useRef(new Animated.Value(SH)).current;
  const fadeA  = useRef(new Animated.Value(0)).current;

  const statusBarAnim1 = useRef(new Animated.Value(0)).current;
  const statusBarAnim2 = useRef(new Animated.Value(0)).current;
  const statusBarAnim3 = useRef(new Animated.Value(0)).current;
  const statusBarAnim4 = useRef(new Animated.Value(0)).current;
  
  const dailyBarAnim1 = useRef(new Animated.Value(0)).current;
  const dailyBarAnim2 = useRef(new Animated.Value(0)).current;
  const dailyBarAnim3 = useRef(new Animated.Value(0)).current;
  const dailyBarAnim4 = useRef(new Animated.Value(0)).current;
  const dailyBarAnim5 = useRef(new Animated.Value(0)).current;
  const dailyBarAnim6 = useRef(new Animated.Value(0)).current;
  const dailyBarAnim7 = useRef(new Animated.Value(0)).current;

  const statusBarAnims = [statusBarAnim1, statusBarAnim2, statusBarAnim3, statusBarAnim4];
  const dailyBarAnims = [dailyBarAnim1, dailyBarAnim2, dailyBarAnim3, dailyBarAnim4, dailyBarAnim5, dailyBarAnim6, dailyBarAnim7];

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeA,  { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.spring(slideY, { toValue: 0, tension: 58, friction: 12, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeA,  { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(slideY, { toValue: SH, duration: 220, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  const now = new Date();

  const analytics = useMemo(() => {
    const completed = appointments.filter(a => a.status === 'completed');
    const pending   = appointments.filter(a => a.status === 'pending');
    const cancelled = appointments.filter(a => a.status === 'cancelled');
    const confirmed = appointments.filter(a => a.status === 'confirmed');

    const totalRev = completed.reduce((s, a) => s + (a.fee || 0), 0);
    const monthRev = completed
      .filter(a => {
        const d = a.createdAt instanceof Date ? a.createdAt : new Date();
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
      .reduce((s, a) => s + (a.fee || 0), 0);

    const avgFee     = completed.length ? Math.round(totalRev / completed.length) : 0;
    const convRate   = appointments.length ? Math.round((completed.length  / appointments.length) * 100) : 0;
    const cancelRate = appointments.length ? Math.round((cancelled.length  / appointments.length) * 100) : 0;

    const docMap: Record<string, { name: string; count: number; rev: number }> = {};
    completed.forEach(a => {
      if (!docMap[a.doctorId]) docMap[a.doctorId] = { name: a.doctorName, count: 0, rev: 0 };
      docMap[a.doctorId].count++;
      docMap[a.doctorId].rev += a.fee || 0;
    });
    const topDoctors = Object.values(docMap).sort((a, b) => b.rev - a.rev).slice(0, 5);

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const daily: Record<string, number> = {};
    appointments.forEach(a => {
      const d   = a.createdAt instanceof Date ? a.createdAt : new Date();
      const key = days[d.getDay()];
      daily[key] = (daily[key] || 0) + 1;
    });
    const maxDaily = Math.max(...Object.values(daily), 1);

    return {
      total: appointments.length,
      completed: completed.length, pending: pending.length,
      cancelled: cancelled.length, confirmed: confirmed.length,
      totalRev, monthRev, avgFee, convRate, cancelRate,
      topDoctors, daily, maxDaily,
    };
  }, [appointments]);

  useEffect(() => {
    const statusData = [analytics.completed, analytics.pending, analytics.confirmed, analytics.cancelled];
    statusData.forEach((value, index) => {
      const pct = analytics.total ? value / analytics.total : 0;
      Animated.spring(statusBarAnims[index], { 
        toValue: pct, 
        tension: 55, 
        friction: 10, 
        useNativeDriver: false 
      }).start();
    });
  }, [analytics]);

  useEffect(() => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    days.forEach((day, index) => {
      const count = analytics.daily[day] || 0;
      const pct = count / analytics.maxDaily;
      Animated.spring(dailyBarAnims[index], { 
        toValue: pct, 
        tension: 55, 
        friction: 10, 
        useNativeDriver: false 
      }).start();
    });
  }, [analytics]);

  if (!visible) return null;

  const statusConfig = [
    { label: 'Completed', value: analytics.completed, color: '#10B981', anim: statusBarAnim1 },
    { label: 'Pending',   value: analytics.pending,   color: '#F59E0B', anim: statusBarAnim2 },
    { label: 'Confirmed', value: analytics.confirmed, color: '#06B6D4', anim: statusBarAnim3 },
    { label: 'Cancelled', value: analytics.cancelled, color: '#EF4444', anim: statusBarAnim4 },
  ];

  const daysConfig = [
    { day: 'Sun', anim: dailyBarAnim1 },
    { day: 'Mon', anim: dailyBarAnim2 },
    { day: 'Tue', anim: dailyBarAnim3 },
    { day: 'Wed', anim: dailyBarAnim4 },
    { day: 'Thu', anim: dailyBarAnim5 },
    { day: 'Fri', anim: dailyBarAnim6 },
    { day: 'Sat', anim: dailyBarAnim7 },
  ];

  return (
    <Modal transparent animationType="none" visible={visible} onRequestClose={onClose}>
      <Animated.View style={[as.overlay, { opacity: fadeA }]}>
        <TouchableOpacity style={StyleSheet.absoluteFillObject} onPress={onClose} />

        <Animated.View style={[as.sheet, { backgroundColor: colors.background, transform: [{ translateY: slideY }] }]}>
          <View style={[as.handle, { backgroundColor: colors.border }]} />

          <LinearGradient
            colors={[colors.primary, colors.primaryDark ?? colors.primary + 'CC']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={as.sheetHdr}
          >
            <View>
              <Text style={as.sheetTitle}>Live Analytics</Text>
              <Text style={as.sheetSub}>Real-time appointment insights</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={as.closeBtn}>
              <Ionicons name="close" size={18} color="#FFF" />
            </TouchableOpacity>
          </LinearGradient>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={as.content}
            showsVerticalScrollIndicator={false}
          >
            <View style={as.kpiRow}>
              {[
                { label: 'Total Rev',  value: fmtRev(analytics.totalRev), color: '#10B981', icon: 'cash'        },
                { label: 'This Month', value: fmtRev(analytics.monthRev), color: '#6366F1', icon: 'calendar'    },
                { label: 'Avg. Fee',   value: fmtRev(analytics.avgFee),   color: '#F59E0B', icon: 'stats-chart' },
                { label: 'Conv. Rate', value: `${analytics.convRate}%`,   color: '#06B6D4', icon: 'trending-up' },
              ].map((k, i) => (
                <View key={i} style={[as.kpi, { backgroundColor: k.color + '12' }]}>
                  <View style={[as.kpiIcon, { backgroundColor: k.color + '18' }]}>
                    <Ionicons name={k.icon as any} size={16} color={k.color} />
                  </View>
                  <Text style={[as.kpiVal, { color: k.color }]}>{k.value}</Text>
                  <Text style={[as.kpiLbl, { color: colors.textSecondary }]}>{k.label}</Text>
                </View>
              ))}
            </View>

            <Text style={[as.secTitle, { color: colors.text }]}>Status Breakdown</Text>
            {statusConfig.map((b, i) => {
              const pct = analytics.total ? b.value / analytics.total : 0;
              return (
                <View key={i} style={as.barRow}>
                  <Text style={[as.barLbl, { color: colors.text }]}>{b.label}</Text>
                  <View style={[as.barTrack, { backgroundColor: colors.border + '80' }]}>
                    <Animated.View style={[as.barFill, {
                      width:           b.anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                      backgroundColor: b.color,
                    }]} />
                  </View>
                  <View style={as.barRight}>
                    <Text style={[as.barVal, { color: b.color }]}>{b.value}</Text>
                    <Text style={[as.barPct, { color: colors.textTertiary }]}>{Math.round(pct * 100)}%</Text>
                  </View>
                </View>
              );
            })}

            <Text style={[as.secTitle, { color: colors.text }]}>Daily Distribution</Text>
            <GlassmorphicCard style={as.chartCard}>
              <View style={as.dayBars}>
                {daysConfig.map((d, i) => {
                  const count  = analytics.daily[d.day] || 0;
                  const isNow  = i === now.getDay();
                  return (
                    <View key={d.day} style={as.dayCol}>
                      <Text style={[as.dayCount, { color: isNow ? colors.primary : colors.textTertiary }]}>
                        {count || ''}
                      </Text>
                      <View style={[as.dayTrack, { backgroundColor: colors.primary + '14' }]}>
                        <Animated.View style={[as.dayBar, {
                          height:          d.anim.interpolate({ inputRange: [0, 1], outputRange: ['4%', '100%'] }),
                          backgroundColor: isNow ? colors.primary : colors.primary + '55',
                          borderRadius:    8,
                        }]} />
                      </View>
                      <Text style={[as.dayLbl, {
                        color:      isNow ? colors.primary : colors.textTertiary,
                        fontWeight: isNow ? '800' : '500',
                      }]}>{d.day[0]}</Text>
                      {isNow && <View style={[as.dayDot, { backgroundColor: colors.primary }]} />}
                    </View>
                  );
                })}
              </View>
            </GlassmorphicCard>

            {analytics.topDoctors.length > 0 && (
              <>
                <Text style={[as.secTitle, { color: colors.text }]}>Top Doctors by Revenue</Text>
                {analytics.topDoctors.map((d, i) => (
                  <View key={i} style={[as.docRow, { backgroundColor: colors.surface }]}>
                    <View style={[as.rank, {
                      backgroundColor:
                        i === 0 ? '#F59E0B'
                        : i === 1 ? '#9CA3AF'
                        : i === 2 ? '#CD7C2F'
                        : colors.primary + '20',
                    }]}>
                      <Text style={as.rankTxt}>#{i + 1}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[as.docName, { color: colors.text }]}>{d.name}</Text>
                      <Text style={[as.docSub,  { color: colors.textSecondary }]}>
                        {d.count} completed appointment{d.count !== 1 ? 's' : ''}
                      </Text>
                    </View>
                    <Text style={[as.docRev, { color: '#10B981' }]}>{fmtRev(d.rev)}</Text>
                  </View>
                ))}
              </>
            )}

            <View style={as.summaryRow}>
              <View style={[as.summaryChip, { backgroundColor: '#EF444414' }]}>
                <Ionicons name="close-circle" size={14} color="#EF4444" />
                <Text style={[as.summaryTxt, { color: '#EF4444' }]}>
                  {analytics.cancelRate}% cancel rate
                </Text>
              </View>
              <View style={[as.summaryChip, { backgroundColor: '#10B98114' }]}>
                <Ionicons name="trending-up" size={14} color="#10B981" />
                <Text style={[as.summaryTxt, { color: '#10B981' }]}>
                  {analytics.convRate}% conversion
                </Text>
              </View>
            </View>

            <View style={{ height: 40 }} />
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

const as = StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet:      { height: SH * 0.88, borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden' },
  handle:     { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: 10 },
  sheetHdr:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16 },
  sheetTitle: { color: '#FFF', fontSize: 18, fontWeight: '800' },
  sheetSub:   { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 2 },
  closeBtn:   { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  content:    { padding: 16, gap: 12 },
  kpiRow:     { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 4 },
  kpi:        { width: (SW - 52) / 2, borderRadius: 16, padding: 14, gap: 6 },
  kpiIcon:    { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  kpiVal:     { fontSize: 20, fontWeight: '800' },
  kpiLbl:     { fontSize: 11, fontWeight: '500' },
  secTitle:   { fontSize: 15, fontWeight: '800', marginTop: 8 },
  barRow:     { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  barLbl:     { width: 70, fontSize: 12, fontWeight: '600' },
  barTrack:   { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill:    { height: '100%', borderRadius: 4 },
  barRight:   { width: 56, alignItems: 'flex-end' },
  barVal:     { fontSize: 13, fontWeight: '800' },
  barPct:     { fontSize: 10, fontWeight: '500' },
  chartCard:  { padding: 14 },
  dayBars:    { flexDirection: 'row', alignItems: 'flex-end', height: 90, gap: 4 },
  dayCol:     { flex: 1, alignItems: 'center', gap: 3 },
  dayCount:   { fontSize: 9, fontWeight: '700' },
  dayTrack:   { flex: 1, width: '75%', borderRadius: 8, overflow: 'hidden', justifyContent: 'flex-end' },
  dayBar:     { width: '100%' },
  dayLbl:     { fontSize: 10 },
  dayDot:     { width: 4, height: 4, borderRadius: 2 },
  docRow:     { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, marginBottom: 8 },
  rank:       { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  rankTxt:    { color: '#FFF', fontSize: 11, fontWeight: '800' },
  docName:    { fontSize: 14, fontWeight: '700' },
  docSub:     { fontSize: 11, marginTop: 2 },
  docRev:     { fontSize: 13, fontWeight: '800' },
  summaryRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  summaryChip:{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12, borderRadius: 14 },
  summaryTxt: { fontSize: 12, fontWeight: '700' },
});

// ══════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════════
export const AllAppointmentsScreen: React.FC<{ navigation?: any }> = ({ navigation }) => {
  const { colors } = useTheme() as any;
  const { user }   = useAuth()  as any;

  const [appointments,  setAppointments]  = useState<Appointment[]>([]);
  const [filter,        setFilter]        = useState<FilterType>('all');
  const [loading,       setLoading]       = useState(true);
  const [refreshing,    setRefreshing]    = useState(false);
  const [searchQuery,   setSearchQuery]   = useState('');
  const [searchActive,  setSearchActive]  = useState(false);
  const [bulkMode,      setBulkMode]      = useState(false);
  const [selectedIds,   setSelectedIds]   = useState<Set<string>>(new Set());
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [newIds,        setNewIds]        = useState<Set<string>>(new Set());
  const prevIdsRef = useRef<Set<string>>(new Set());

  const pulseA  = useRef(new Animated.Value(1)).current;
  const fadeA   = useRef(new Animated.Value(0)).current;
  const slideA  = useRef(new Animated.Value(20)).current;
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

  useEffect(() => {
    const q = query(collection(db, 'appointments'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, snap => {
      const list: Appointment[] = snap.docs.map(d => {
        const x = d.data() as any;
        return {
          id:          d.id,
          patientId:   x.patientId,
          patientName: x.patientName,
          doctorId:    x.doctorId,
          doctorName:  x.doctorName,
          date:        x.date,
          time:        x.time,
          status:      x.status,
          type:        x.type,
          fee:         x.fee,
          symptoms:    x.symptoms,
          createdAt:   x.createdAt?.toDate(),
        } as Appointment;
      });

      const currentIds = new Set(list.map(a => a.id));
      const added      = new Set<string>();
      currentIds.forEach(id => { if (!prevIdsRef.current.has(id)) added.add(id); });
      if (added.size > 0 && prevIdsRef.current.size > 0) {
        setNewIds(added);
        setTimeout(() => setNewIds(new Set()), 3000);
      }
      prevIdsRef.current = currentIds;

      setAppointments(list);
      setLoading(false);
      setRefreshing(false);
    }, err => {
      console.error(err);
      setLoading(false);
      Alert.alert('Error', 'Failed to load appointments.');
    });
  }, []);

  const filteredAppointments = useMemo(() => {
    let list = filter === 'all' ? appointments : appointments.filter(a => a.status === filter);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(a =>
        a.patientName?.toLowerCase().includes(q) ||
        a.doctorName?.toLowerCase().includes(q)  ||
        a.date?.toLowerCase().includes(q)        ||
        a.symptoms?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [appointments, filter, searchQuery]);

  const filterCounts = useMemo(() => ({
    all:       appointments.length,
    pending:   appointments.filter(a => a.status === 'pending').length,
    confirmed: appointments.filter(a => a.status === 'confirmed').length,
    completed: appointments.filter(a => a.status === 'completed').length,
    cancelled: appointments.filter(a => a.status === 'cancelled').length,
  }), [appointments]);

  const revenueSummary = useMemo(() => {
    const completed = appointments.filter(a => a.status === 'completed');
    const now       = new Date();
    const month     = completed
      .filter(a => {
        const d = a.createdAt instanceof Date ? a.createdAt : new Date();
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
      .reduce((s, a) => s + (a.fee || 0), 0);
    const total  = completed.reduce((s, a) => s + (a.fee || 0), 0);
    const avgFee = completed.length ? Math.round(total / completed.length) : 0;
    return { total, month, avgFee, count: completed.length };
  }, [appointments]);

  const handleStatusChange = async (id: string, status: Appointment['status']) => {
    try {
      await updateDoc(doc(db, 'appointments', id), { status, updatedAt: Timestamp.now() });
    } catch { Alert.alert('Error', 'Failed to update status.'); }
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Appointment', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try { await deleteDoc(doc(db, 'appointments', id)); }
        catch { Alert.alert('Error', 'Failed to delete.'); }
      }},
    ]);
  };

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const exitBulk = () => { setBulkMode(false); setSelectedIds(new Set()); };

  const bulkStatusChange = async (status: Appointment['status']) => {
    if (!selectedIds.size) return;
    Alert.alert(`Mark ${selectedIds.size} as ${status}?`, '', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', onPress: async () => {
        try {
          const batch = writeBatch(db);
          selectedIds.forEach(id =>
            batch.update(doc(db, 'appointments', id), { status, updatedAt: Timestamp.now() })
          );
          await batch.commit(); exitBulk();
        } catch { Alert.alert('Error', 'Bulk update failed.'); }
      }},
    ]);
  };

  const bulkDelete = () => {
    if (!selectedIds.size) return;
    Alert.alert(`Delete ${selectedIds.size}?`, 'Cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          const batch = writeBatch(db);
          selectedIds.forEach(id => batch.delete(doc(db, 'appointments', id)));
          await batch.commit(); exitBulk();
        } catch { Alert.alert('Error', 'Bulk delete failed.'); }
      }},
    ]);
  };

  if (user?.role !== 'admin') {
    return (
      <View style={[S.center, { backgroundColor: colors.background }]}>
        <Ionicons name="lock-closed" size={48} color="#EF4444" />
        <Text style={[S.guardTxt, { color: colors.text }]}>Admin access only.</Text>
      </View>
    );
  }
  if (loading) return <Skeleton colors={colors} />;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>

      <Animated.View style={{ transform: [{ scale: hScaleA }] }}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark ?? colors.primary + 'CC']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.hdrGlow}  pointerEvents="none" />
          <View style={S.hdrGlow2} pointerEvents="none" />

          <View style={S.hdrRow}>
            {navigation && (
              <TouchableOpacity onPress={() => navigation.goBack()} style={S.circBtn}>
                <Ionicons name="arrow-back" size={18} color="#FFF" />
              </TouchableOpacity>
            )}
            <View style={{ flex: 1 }}>
              <Text style={S.hdrTitle}>All Appointments</Text>
              <View style={S.hdrSubRow}>
                <Animated.View style={[S.liveDot, { transform: [{ scale: pulseA }] }]} />
                <Text style={S.hdrSub}>{appointments.length} records · real-time</Text>
              </View>
            </View>

            <TouchableOpacity
              style={[S.circBtn, searchActive && S.circBtnActive]}
              onPress={() => {
                if (searchActive) { setSearchQuery(''); setSearchActive(false); }
                else setSearchActive(true);
              }}
            >
              <Ionicons name={searchActive ? 'close' : 'search'} size={17} color="#FFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[S.circBtn, bulkMode && S.circBtnActive]}
              onPress={() => bulkMode ? exitBulk() : setBulkMode(true)}
            >
              <Ionicons name={bulkMode ? 'close' : 'checkmark-done'} size={17} color="#FFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[S.circBtn, analyticsOpen && S.circBtnActive]}
              onPress={() => setAnalyticsOpen(true)}
            >
              <Ionicons name="bar-chart" size={17} color="#FFF" />
            </TouchableOpacity>
          </View>

          {searchActive && (
            <View style={[S.searchBar, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
              <Ionicons name="search" size={15} color="rgba(255,255,255,0.7)" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search patient, doctor, date…"
                placeholderTextColor="rgba(255,255,255,0.5)"
                style={[S.searchInput, { color: '#FFF' }]}
                autoFocus
              />
              {!!searchQuery && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={15} color="rgba(255,255,255,0.7)" />
                </TouchableOpacity>
              )}
            </View>
          )}

          <View style={S.revRow}>
            {[
              { label: 'Total Rev',  value: fmtRev(revenueSummary.total),  icon: 'cash'             },
              { label: 'This Month', value: fmtRev(revenueSummary.month),  icon: 'calendar'         },
              { label: 'Avg Fee',    value: fmtRev(revenueSummary.avgFee), icon: 'stats-chart'      },
              { label: 'Completed',  value: String(revenueSummary.count),  icon: 'checkmark-circle' },
            ].map((r, i) => (
              <TouchableOpacity key={i} style={S.revChip} onPress={() => setAnalyticsOpen(true)}>
                <Ionicons name={r.icon as any} size={13} color="rgba(255,255,255,0.75)" />
                <Text style={S.revVal}>{r.value}</Text>
                <Text style={S.revLbl}>{r.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </LinearGradient>
      </Animated.View>

      <Animated.View style={[S.body, { opacity: fadeA, transform: [{ translateY: slideA }] }]}>

        {/* ════ COMPACT FILTER TABS - REDESIGNED ════ */}
        <View style={S.filterContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={S.filterList}
          >
            {FILTERS.map((f) => {
              const active = filter === f.key;
              const count  = filterCounts[f.key];
              return (
                <TouchableOpacity
                  key={f.key}
                  onPress={() => setFilter(f.key)}
                  style={[
                    S.filterChip,
                    active && S.filterChipActive,
                    { 
                      backgroundColor: active ? f.color : colors.surface,
                      borderColor: active ? f.color : colors.border,
                    }
                  ]}
                  activeOpacity={0.8}
                >
                  <View style={[
                    S.filterIconWrap,
                    { backgroundColor: active ? 'rgba(255,255,255,0.2)' : f.color + '15' }
                  ]}>
                    <Ionicons 
                      name={f.icon as any} 
                      size={14} 
                      color={active ? '#FFF' : f.color} 
                    />
                  </View>
                  <View style={S.filterTextWrap}>
                    <Text style={[
                      S.filterTxt, 
                      { color: active ? '#FFF' : colors.text }
                    ]}>
                      {f.label}
                    </Text>
                    <View style={[
                      S.filterBadge,
                      { backgroundColor: active ? 'rgba(255,255,255,0.25)' : f.color + '12' }
                    ]}>
                      <Text style={[
                        S.filterBadgeTxt, 
                        { color: active ? '#FFF' : f.color }
                      ]}>
                        {count}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={S.resultsRow}>
          <Text style={[S.resultsTxt, { color: colors.textSecondary }]}>
            {filteredAppointments.length} result{filteredAppointments.length !== 1 ? 's' : ''}
            {searchQuery ? ` for "${searchQuery}"` : ''}
          </Text>
          <View style={S.resultsRight}>
            {newIds.size > 0 && (
              <View style={[S.newBadge, { backgroundColor: '#10B98114' }]}>
                <Animated.View style={[S.newDot, { transform: [{ scale: pulseA }] }]} />
                <Text style={S.newTxt}>+{newIds.size} new</Text>
              </View>
            )}
            {bulkMode && selectedIds.size > 0 && (
              <Text style={[S.resultsTxt, { color: colors.primary, fontWeight: '700' }]}>
                {selectedIds.size} selected
              </Text>
            )}
          </View>
        </View>

        <FlatList
          data={filteredAppointments}
          keyExtractor={i => i.id}
          contentContainerStyle={[
            S.listContent,
            { paddingBottom: bulkMode ? TAB_H + 150 : TAB_H + 24 },
          ]}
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
            <SwipeCard
              item={item}
              colors={colors}
              selected={selectedIds.has(item.id)}
              bulkMode={bulkMode}
              index={index}
              onLongPress={() => {
                if (!bulkMode) { setBulkMode(true); toggleSelect(item.id); }
                else toggleSelect(item.id);
              }}
              onDelete={() => handleDelete(item.id)}
              onStatusChange={s => handleStatusChange(item.id, s)}
            />
          )}
          ListEmptyComponent={
            <View style={S.empty}>
              <View style={[S.emptyIcon, { backgroundColor: colors.primary + '12' }]}>
                <Ionicons name="calendar-outline" size={40} color={colors.primary} />
              </View>
              <Text style={[S.emptyTitle, { color: colors.text }]}>No appointments found</Text>
              <Text style={[S.emptySub,   { color: colors.textSecondary }]}>
                {searchQuery
                  ? `No results for "${searchQuery}"`
                  : filter === 'all'
                    ? 'No appointments yet.'
                    : `No ${filter} appointments.`}
              </Text>
            </View>
          }
        />
      </Animated.View>

      {bulkMode && (
        <BulkBar
          count={selectedIds.size}
          colors={colors}
          onConfirm={()  => bulkStatusChange('confirmed')}
          onComplete={() => bulkStatusChange('completed')}
          onCancel={()   => bulkStatusChange('cancelled')}
          onDelete={bulkDelete}
          onExit={exitBulk}
        />
      )}

      <AnalyticsSheet
        visible={analyticsOpen}
        onClose={() => setAnalyticsOpen(false)}
        appointments={appointments}
        colors={colors}
      />
    </View>
  );
};

const S = StyleSheet.create({
  root:          { flex: 1 },
  center:        { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  guardTxt:      { fontSize: 16, fontWeight: '700' },
  hdr:           { paddingTop: STATUS_H + 10, paddingHorizontal: 16, paddingBottom: 0, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.22, shadowRadius: 20, elevation: 14 },
  hdrGlow:       { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.07)', top: -70, right: -50 },
  hdrGlow2:      { position: 'absolute', width: 160, height: 160, borderRadius: 80,  backgroundColor: 'rgba(255,255,255,0.04)', bottom: 0, left: -40 },
  hdrRow:        { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  hdrTitle:      { color: '#FFF', fontSize: 20, fontWeight: '800' },
  hdrSubRow:     { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  hdrSub:        { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
  liveDot:       { width: 6, height: 6, borderRadius: 3, backgroundColor: '#4ADE80' },
  circBtn:       { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.28)', alignItems: 'center', justifyContent: 'center' },
  circBtnActive: { backgroundColor: 'rgba(255,255,255,0.38)' },
  searchBar:     { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12 },
  searchInput:   { flex: 1, fontSize: 14, fontWeight: '500', paddingVertical: 0 },
  revRow:        { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.15)' },
  revChip:       { flex: 1, alignItems: 'center', gap: 3 },
  revVal:        { color: '#FFF', fontSize: 13, fontWeight: '800' },
  revLbl:        { color: 'rgba(255,255,255,0.6)', fontSize: 9, fontWeight: '500', textAlign: 'center' },
  body:          { flex: 1 },
  
  // ════ NEW COMPACT FILTER STYLES ════
  filterContainer: { 
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  filterList: { 
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    minWidth: 85,
  },
  filterChipActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  filterIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterTextWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterTxt: {
    fontSize: 12,
    fontWeight: '600',
  },
  filterBadge: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 8,
    minWidth: 18,
    alignItems: 'center',
  },
  filterBadgeTxt: {
    fontSize: 10,
    fontWeight: '700',
  },
  
  resultsRow:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  resultsRight:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resultsTxt:    { fontSize: 12, fontWeight: '500' },
  newBadge:      { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  newDot:        { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' },
  newTxt:        { color: '#10B981', fontSize: 11, fontWeight: '800' },
  listContent:   { paddingHorizontal: 16, paddingTop: 4 },
  empty:         { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyIcon:     { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  emptyTitle:    { fontSize: 18, fontWeight: '800' },
  emptySub:      { fontSize: 13, textAlign: 'center', lineHeight: 20, paddingHorizontal: 32 },
});