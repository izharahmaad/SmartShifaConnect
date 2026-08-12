// src/screens/admin/AdminNotificationsScreen.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, Animated, Platform,
  StatusBar, Alert,
} from 'react-native';
import { Ionicons }       from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme }       from '../../context/ThemeContext';
import { useAuth }        from '../../context/AuthContext';
import { db }             from '../../firebase/config';
import {
  collection, query, where, orderBy,
  onSnapshot, doc, updateDoc, writeBatch, getDocs,
} from 'firebase/firestore';

const STATUS_H = Platform.OS === 'android'
  ? StatusBar.currentHeight ?? 24 : 50;

// ── Types ────────────────────────────────────────────
interface Notif {
  id:        string;
  title:     string;
  body:      string;
  type:      string;
  read:      boolean;
  createdAt: any;
  timeLabel: string;
}

// ── Type config ───────────────────────────────────────
const TYPE_CFG: Record<string, { icon: string; color: string; bg: string }> = {
  appointment: { icon: 'calendar',            color: '#6366F1', bg: '#6366F118' },
  user:        { icon: 'person-add',          color: '#10B981', bg: '#10B98118' },
  doctor:      { icon: 'medkit',              color: '#06B6D4', bg: '#06B6D418' },
  payment:     { icon: 'cash',                color: '#F59E0B', bg: '#F59E0B18' },
  alert:       { icon: 'warning',             color: '#EF4444', bg: '#EF444418' },
  system:      { icon: 'settings',            color: '#8B5CF6', bg: '#8B5CF618' },
  default:     { icon: 'notifications',       color: '#6366F1', bg: '#6366F118' },
};

const timeAgo = (d: Date): string => {
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60)    return 'Just now';
  if (s < 3600)  return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800)return `${Math.floor(s / 86400)}d ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

// ── Notification Card ─────────────────────────────────
const NotifCard: React.FC<{
  item: Notif; colors: any;
  onRead: () => void; onDelete: () => void;
}> = ({ item, colors, onRead, onDelete }) => {
  const sc  = useRef(new Animated.Value(1)).current;
  const cfg = TYPE_CFG[item.type] ?? TYPE_CFG.default;

  return (
    <Animated.View style={{ transform: [{ scale: sc }] }}>
      <TouchableOpacity
        onPress={onRead}
        onPressIn={() =>
          Animated.spring(sc, { toValue: 0.97, useNativeDriver: true, speed: 50 }).start()}
        onPressOut={() =>
          Animated.spring(sc, { toValue: 1, useNativeDriver: true, speed: 20 }).start()}
        activeOpacity={1}
        style={[
          NC.card,
          {
            backgroundColor: colors.surface,
            borderLeftColor: item.read ? colors.border : cfg.color,
            opacity: item.read ? 0.75 : 1,
          },
        ]}
      >
        {/* Unread dot */}
        {!item.read && (
          <View style={[NC.unreadDot, { backgroundColor: cfg.color }]} />
        )}

        {/* Icon */}
        <View style={[NC.iconWrap, { backgroundColor: cfg.bg }]}>
          <Ionicons name={cfg.icon as any} size={20} color={cfg.color} />
        </View>

        {/* Content */}
        <View style={NC.content}>
          <View style={NC.topRow}>
            <Text style={[NC.title, { color: colors.text }]} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={[NC.time, { color: colors.textTertiary }]}>
              {item.timeLabel}
            </Text>
          </View>
          <Text style={[NC.body, { color: colors.textSecondary }]} numberOfLines={2}>
            {item.body}
          </Text>
          {/* Type pill */}
          <View style={[NC.typePill, { backgroundColor: cfg.bg }]}>
            <Text style={[NC.typeTxt, { color: cfg.color }]}>
              {item.type.charAt(0).toUpperCase() + item.type.slice(1)}
            </Text>
          </View>
        </View>

        {/* Delete */}
        <TouchableOpacity
          style={NC.deleteBtn}
          onPress={onDelete}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="close" size={16} color={colors.textTertiary} />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
};

const NC = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'flex-start',
    padding: 14, marginBottom: 8, borderRadius: 18,
    borderLeftWidth: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute', top: 14, right: 40,
    width: 8, height: 8, borderRadius: 4,
  },
  iconWrap: {
    width: 44, height: 44, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
    marginRight: 12, flexShrink: 0,
  },
  content:  { flex: 1, gap: 4 },
  topRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title:    { fontSize: 14, fontWeight: '800', flex: 1, marginRight: 8 },
  time:     { fontSize: 11, fontWeight: '500' },
  body:     { fontSize: 13, fontWeight: '400', lineHeight: 18 },
  typePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, alignSelf: 'flex-start' },
  typeTxt:  { fontSize: 10, fontWeight: '700' },
  deleteBtn:{ padding: 4, marginLeft: 6 },
});

// ══════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════
export const AdminNotificationsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme() as any;
  const { user }   = useAuth()  as any;

  const [notifs,   setNotifs]   = useState<Notif[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [filter,   setFilter]   = useState<'all' | 'unread'>('all');

  const fadeA  = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(20)).current;
  const hScale = useRef(new Animated.Value(0.97)).current;

  // Entry animation
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA,  { toValue: 1, duration: 420, useNativeDriver: true }),
      Animated.spring(slideA, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
      Animated.spring(hScale, { toValue: 1, tension: 60, friction: 9,  useNativeDriver: true }),
    ]).start();
  }, []);

  // Firestore real-time
  useEffect(() => {
    if (!user?.uid) { setLoading(false); return; }

    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsub = onSnapshot(q, snap => {
      const list: Notif[] = snap.docs.map(d => {
        const x = d.data() as any;
        const ts = x.createdAt?.toDate?.() ?? new Date();
        return {
          id:        d.id,
          title:     x.title    ?? 'Notification',
          body:      x.body     ?? x.message ?? '',
          type:      x.type     ?? 'default',
          read:      x.read     ?? false,
          createdAt: ts,
          timeLabel: timeAgo(ts),
        };
      });
      setNotifs(list);
      setLoading(false);
    }, () => setLoading(false));

    return unsub;
  }, [user?.uid]);

  // Mark single as read
  const markRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch {}
  };

  // Delete single
  const deleteNotif = (id: string) =>
    Alert.alert('Delete', 'Remove this notification?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            const { deleteDoc } = await import('firebase/firestore');
            await deleteDoc(doc(db, 'notifications', id));
          } catch {}
        },
      },
    ]);

  // Mark all as read
  const markAllRead = async () => {
    try {
      const q    = query(
        collection(db, 'notifications'),
        where('userId', '==', user.uid),
        where('read',   '==', false)
      );
      const snap = await getDocs(q);
      const batch = writeBatch(db);
      snap.docs.forEach(d => batch.update(d.ref, { read: true }));
      await batch.commit();
    } catch {}
  };

  const unreadCount = notifs.filter(n => !n.read).length;
  const displayed   = filter === 'unread' ? notifs.filter(n => !n.read) : notifs;

  return (
    <View style={[S.container, { backgroundColor: colors.background }]}>

      {/* ── HEADER ── */}
      <Animated.View style={{ transform: [{ scale: hScale }] }}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark ?? colors.primary + 'CC']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.hGlow}  pointerEvents="none" />
          <View style={S.hGlow2} pointerEvents="none" />

          <View style={S.hRow}>
            {/* Back */}
            <TouchableOpacity style={S.circBtn} onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>

            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={S.hTitle}>Notifications</Text>
              <Text style={S.hSub}>
                {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              </Text>
            </View>

            {/* Unread badge */}
            {unreadCount > 0 && (
              <View style={S.unreadBadge}>
                <Text style={S.unreadBadgeTxt}>{unreadCount}</Text>
              </View>
            )}

            {/* Mark all read */}
            {unreadCount > 0 && (
              <TouchableOpacity style={S.circBtn} onPress={markAllRead}>
                <Ionicons name="checkmark-done" size={20} color="#FFF" />
              </TouchableOpacity>
            )}
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ── FILTER TABS ── */}
      <View style={[S.filterBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        {(['all', 'unread'] as const).map(f => {
          const active = filter === f;
          return (
            <TouchableOpacity
              key={f}
              onPress={() => setFilter(f)}
              style={[
                S.filterTab,
                {
                  backgroundColor: active ? colors.primary + '18' : 'transparent',
                  borderColor:     active ? colors.primary        : colors.border,
                },
              ]}
            >
              <Text style={[S.filterTxt, { color: active ? colors.primary : colors.textSecondary }]}>
                {f === 'all' ? `All  (${notifs.length})` : `Unread  (${unreadCount})`}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ── LIST ── */}
      <Animated.View style={[S.body, { opacity: fadeA, transform: [{ translateY: slideA }] }]}>
        {loading ? (
          <View style={S.center}>
            <Ionicons name="notifications-outline" size={48} color={colors.primary} />
            <Text style={[S.centerTxt, { color: colors.textSecondary }]}>Loading…</Text>
          </View>
        ) : displayed.length === 0 ? (
          <View style={S.center}>
            <View style={[S.emptyIcon, { backgroundColor: colors.primary + '12' }]}>
              <Ionicons name="notifications-off-outline" size={40} color={colors.primary} />
            </View>
            <Text style={[S.emptyTitle, { color: colors.text }]}>
              {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            </Text>
            <Text style={[S.emptySub, { color: colors.textSecondary }]}>
              Alerts will appear here automatically
            </Text>
          </View>
        ) : (
          <FlatList
            data={displayed}
            keyExtractor={item => item.id}
            contentContainerStyle={S.list}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <NotifCard
                item={item}
                colors={colors}
                onRead={() => markRead(item.id)}
                onDelete={() => deleteNotif(item.id)}
              />
            )}
          />
        )}
      </Animated.View>
    </View>
  );
};

// ══════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════
const S = StyleSheet.create({
  container: { flex: 1 },

  hdr: {
    paddingTop: STATUS_H + 10, paddingHorizontal: 16, paddingBottom: 20,
    borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18, shadowRadius: 16, elevation: 10,
  },
  hGlow:  { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.07)', top: -70, right: -40 },
  hGlow2: { position: 'absolute', width: 140, height: 140, borderRadius: 70,  backgroundColor: 'rgba(255,255,255,0.04)', bottom: 0, left: -30 },
  hRow:   { flexDirection: 'row', alignItems: 'center', gap: 8 },
  circBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center', justifyContent: 'center',
  },
  hTitle: { color: '#FFF', fontSize: 18, fontWeight: '800' },
  hSub:   { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 },
  unreadBadge: {
    minWidth: 26, height: 26, borderRadius: 13,
    backgroundColor: '#EF4444',
    alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 6,
  },
  unreadBadgeTxt: { color: '#FFF', fontSize: 12, fontWeight: '800' },

  // Filter
  filterBar: {
    flexDirection: 'row', padding: 10, gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  filterTab: {
    flex: 1, alignItems: 'center', paddingVertical: 8,
    borderRadius: 20, borderWidth: 1.5,
  },
  filterTxt: { fontSize: 13, fontWeight: '700' },

  // Body
  body: { flex: 1 },
  list: { padding: 14, paddingBottom: 100 },

  // Empty / center
  center:     { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  centerTxt:  { fontSize: 14, fontWeight: '500' },
  emptyIcon:  { width: 80, height: 80, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '800' },
  emptySub:   { fontSize: 13, textAlign: 'center' },
});
