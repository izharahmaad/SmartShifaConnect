// src/screens/admin/ManageUsersScreen.tsx
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput,
  Animated, Platform, StatusBar, Dimensions, Alert, Modal,
  ScrollView, Easing, RefreshControl, PanResponder,
} from 'react-native';
import { Ionicons }         from '@expo/vector-icons';
import { LinearGradient }   from 'expo-linear-gradient';
import { useTheme }         from '../../context/ThemeContext';
import { useAuth }          from '../../context/AuthContext';
import { GlassmorphicCard } from '../../components/GlassmorphicCard';
import { db }               from '../../firebase/config';
import {
  collection, query, orderBy, onSnapshot,
  doc, updateDoc, deleteDoc, Timestamp,
} from 'firebase/firestore';

const { width: SW }   = Dimensions.get('window');
const STATUS_H        = Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 50;
const TAB_H           = Platform.OS === 'ios' ? 90 : 70;
const SWIPE_THRESHOLD = SW * 0.28;

type FilterRole = 'all' | 'patient' | 'doctor' | 'admin';
type UserRole   = 'patient' | 'doctor' | 'admin';
type UserStatus = 'active' | 'inactive' | 'suspended';

interface AppUser {
  id:                string;
  name:              string;
  email:             string;
  role:              UserRole;
  status:            UserStatus;
  phone?:            string;
  createdAt?:        Date;
  appointmentCount?: number;
}

const ROLE_META: Record<UserRole, { color: string; icon: string; bg: string }> = {
  admin:   { color: '#EF4444', icon: 'shield',  bg: '#EF444418' },
  doctor:  { color: '#6366F1', icon: 'medkit',  bg: '#6366F118' },
  patient: { color: '#06B6D4', icon: 'person',  bg: '#06B6D418' },
};

const STATUS_META: Record<UserStatus, { color: string; bg: string; label: string; icon: string }> = {
  active:    { color: '#10B981', bg: '#10B98118', label: 'Active',    icon: 'checkmark-circle' },
  inactive:  { color: '#9CA3AF', bg: '#9CA3AF18', label: 'Inactive',  icon: 'moon'             },
  suspended: { color: '#EF4444', bg: '#EF444418', label: 'Suspended', icon: 'ban'              },
};

const FILTERS: { key: FilterRole; label: string; icon: string }[] = [
  { key: 'all',     label: 'All',      icon: 'apps'   },
  { key: 'patient', label: 'Patients', icon: 'person' },
  { key: 'doctor',  label: 'Doctors',  icon: 'medkit' },
  { key: 'admin',   label: 'Admins',   icon: 'shield' },
];

const sc  = (c?: string, fb = '#6366F1') => (c && c.length >= 4 ? c : fb);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const timeAgo = (d?: Date) => {
  if (!d) return 'Unknown';
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60)    return 'Just now';
  if (s < 3600)  return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

// ══════════════════════════════════════════════════════════════════════
// SKELETON
// ══════════════════════════════════════════════════════════════════════
const Skeleton: React.FC<{ colors: any }> = ({ colors }) => {
  const pulse = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1,   duration: 800, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return (
    <Animated.View style={{ opacity: pulse, flex: 1, backgroundColor: colors.background }}>
      <View style={[SK.hdr, { backgroundColor: sc(colors.primary) }]} />
      <View style={{ padding: 16, gap: 10 }}>
        <View style={[SK.searchBar, { backgroundColor: colors.surface }]} />
        <View style={SK.chipRow}>
          {[76, 86, 76, 68].map((w, i) => (
            <View key={i} style={[SK.chip, { width: w, backgroundColor: colors.surface }]} />
          ))}
        </View>
        {[0, 1, 2, 3, 4].map(i => (
          <View key={i} style={[SK.card, { backgroundColor: colors.surface }]} />
        ))}
      </View>
    </Animated.View>
  );
};
const SK = StyleSheet.create({
  hdr:      { height: STATUS_H + 200, borderBottomLeftRadius: 34, borderBottomRightRadius: 34 },
  searchBar:{ height: 46, borderRadius: 14 },
  chipRow:  { flexDirection: 'row', gap: 8 },
  chip:     { height: 36, borderRadius: 18 },
  card:     { height: 120, borderRadius: 22 },
});

// ══════════════════════════════════════════════════════════════════════
// BULK ACTION BAR
// ══════════════════════════════════════════════════════════════════════
const BulkBar: React.FC<{
  count: number; colors: any;
  onActivate: () => void; onSuspend: () => void;
  onDelete: () => void;   onExit: () => void;
}> = ({ count, colors, onActivate, onSuspend, onDelete, onExit }) => {
  const slideY = useRef(new Animated.Value(120)).current;
  useEffect(() => {
    Animated.spring(slideY, { toValue: 0, tension: 65, friction: 11, useNativeDriver: true }).start();
  }, []);
  const ACTIONS = [
    { label: 'Activate', icon: 'checkmark-circle', color: '#10B981', fn: onActivate },
    { label: 'Suspend',  icon: 'ban',              color: '#F59E0B', fn: onSuspend  },
    { label: 'Delete',   icon: 'trash',            color: '#EF4444', fn: onDelete   },
  ];
  return (
    <Animated.View style={[BB.wrap, { backgroundColor: colors.surface, transform: [{ translateY: slideY }] }]}>
      <LinearGradient colors={[sc(colors.primary), sc(colors.primary) + 'BB']} style={BB.topBar}>
        <TouchableOpacity onPress={onExit} style={BB.closeBtn}>
          <Ionicons name="close" size={18} color="#FFF" />
        </TouchableOpacity>
        <View style={{ alignItems: 'center' }}>
          <Text style={BB.title}>{count} selected</Text>
          <Text style={BB.sub}>Bulk actions</Text>
        </View>
        <View style={{ width: 34 }} />
      </LinearGradient>
      <View style={BB.btns}>
        {ACTIONS.map((a, i) => (
          <TouchableOpacity key={i} onPress={a.fn} style={[BB.btn, { backgroundColor: a.color + '10' }]}>
            <View style={[BB.btnIcon, { backgroundColor: a.color + '1A' }]}>
              <Ionicons name={a.icon as any} size={19} color={a.color} />
            </View>
            <Text style={[BB.btnTxt, { color: a.color }]}>{a.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </Animated.View>
  );
};
const BB = StyleSheet.create({
  wrap:    { position: 'absolute', bottom: 0, left: 0, right: 0, borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden', elevation: 28, shadowColor: '#000', shadowOffset: { width: 0, height: -5 }, shadowOpacity: 0.14, shadowRadius: 18 },
  topBar:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 13 },
  closeBtn:{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  title:   { color: '#FFF', fontSize: 15, fontWeight: '800' },
  sub:     { color: 'rgba(255,255,255,0.68)', fontSize: 11, marginTop: 1 },
  btns:    { flexDirection: 'row', padding: 14, gap: 10 },
  btn:     { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 14, gap: 5 },
  btnIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  btnTxt:  { fontSize: 11, fontWeight: '800' },
});

// ══════════════════════════════════════════════════════════════════════
// EDIT MODAL
// ══════════════════════════════════════════════════════════════════════
const EditModal: React.FC<{
  visible: boolean; user: AppUser | null; colors: any;
  onClose: () => void; onSave: (id: string, data: Partial<AppUser>) => void;
}> = ({ visible, user, colors, onClose, onSave }) => {
  const slideY = useRef(new Animated.Value(700)).current;
  const fadeA  = useRef(new Animated.Value(0)).current;
  const [name,   setName]   = useState('');
  const [email,  setEmail]  = useState('');
  const [phone,  setPhone]  = useState('');
  const [role,   setRole]   = useState<UserRole>('patient');
  const [status, setStatus] = useState<UserStatus>('active');

  useEffect(() => {
    if (user) {
      setName(user.name || ''); setEmail(user.email || '');
      setPhone(user.phone || ''); setRole(user.role || 'patient');
      setStatus(user.status || 'active');
    }
  }, [user]);

  useEffect(() => {
    const show = visible;
    Animated.parallel([
      Animated.timing(fadeA,  { toValue: show ? 1 : 0, duration: show ? 210 : 170, useNativeDriver: true }),
      show
        ? Animated.spring(slideY, { toValue: 0,   tension: 58, friction: 12, useNativeDriver: true })
        : Animated.timing(slideY, { toValue: 700, duration: 210, useNativeDriver: true }),
    ]).start();
  }, [visible]);

  if (!visible || !user) return null;

  const FIELDS = [
    { label: 'Full Name', icon: 'person-outline', val: name,  set: setName,  kb: 'default'       as any, ac: 'words' as any },
    { label: 'Email',     icon: 'mail-outline',   val: email, set: setEmail, kb: 'email-address' as any, ac: 'none'  as any },
    { label: 'Phone',     icon: 'call-outline',   val: phone, set: setPhone, kb: 'phone-pad'     as any, ac: 'none'  as any },
  ];

  return (
    <Modal transparent animationType="none" visible={visible} onRequestClose={onClose}>
      <Animated.View style={[EM.overlay, { opacity: fadeA }]}>
        <TouchableOpacity style={StyleSheet.absoluteFillObject} onPress={onClose} />
        <Animated.View style={[EM.sheet, { backgroundColor: colors.background, transform: [{ translateY: slideY }] }]}>
          <View style={[EM.handle, { backgroundColor: colors.border }]} />
          <LinearGradient
            colors={[sc(colors.primary), sc(colors.primary) + 'AA']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={EM.hdr}
          >
            <View style={EM.hdrAvatar}>
              <Text style={EM.hdrAvatarTxt}>{(user.name || '?').charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={EM.hdrTitle}>Edit User</Text>
              <Text style={EM.hdrEmail} numberOfLines={1}>{user.email}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={EM.closeBtn}>
              <Ionicons name="close" size={18} color="#FFF" />
            </TouchableOpacity>
          </LinearGradient>

          <ScrollView contentContainerStyle={EM.body} showsVerticalScrollIndicator={false}>
            {FIELDS.map((f, i) => (
              <View key={i} style={EM.fieldBlock}>
                <Text style={[EM.label, { color: colors.textSecondary }]}>{f.label}</Text>
                <View style={[EM.inputRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Ionicons name={f.icon as any} size={15} color={colors.textTertiary} />
                  <TextInput
                    value={f.val} onChangeText={f.set}
                    keyboardType={f.kb} autoCapitalize={f.ac}
                    placeholder={f.label} placeholderTextColor={colors.textTertiary}
                    style={[EM.input, { color: colors.text }]}
                  />
                </View>
              </View>
            ))}

            <Text style={[EM.label, { color: colors.textSecondary, marginTop: 16 }]}>Role</Text>
            <View style={EM.pillRow}>
              {(['patient', 'doctor', 'admin'] as UserRole[]).map(r => {
                const m = ROLE_META[r]; const on = role === r;
                return (
                  <TouchableOpacity key={r} onPress={() => setRole(r)}
                    style={[EM.pill, { backgroundColor: on ? m.color : m.bg, borderColor: on ? m.color : 'transparent' }]}>
                    <Ionicons name={m.icon as any} size={12} color={on ? '#FFF' : m.color} />
                    <Text style={[EM.pillTxt, { color: on ? '#FFF' : m.color }]}>{cap(r)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[EM.label, { color: colors.textSecondary, marginTop: 14 }]}>Status</Text>
            <View style={EM.pillRow}>
              {(['active', 'inactive', 'suspended'] as UserStatus[]).map(s => {
                const m = STATUS_META[s]; const on = status === s;
                return (
                  <TouchableOpacity key={s} onPress={() => setStatus(s)}
                    style={[EM.pill, { backgroundColor: on ? m.color : m.bg, borderColor: on ? m.color : 'transparent' }]}>
                    <Ionicons name={m.icon as any} size={12} color={on ? '#FFF' : m.color} />
                    <Text style={[EM.pillTxt, { color: on ? '#FFF' : m.color }]}>{m.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              onPress={() => onSave(user.id, { name, email, phone, role, status })}
              style={EM.saveBtn}
            >
              <LinearGradient
                colors={[sc(colors.primary), sc(colors.primary) + 'CC']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={EM.saveBtnInner}
              >
                <Ionicons name="checkmark-circle" size={17} color="#FFF" />
                <Text style={EM.saveTxt}>Save Changes</Text>
              </LinearGradient>
            </TouchableOpacity>
            <View style={{ height: 40 }} />
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};
const EM = StyleSheet.create({
  overlay:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.52)', justifyContent: 'flex-end' },
  sheet:       { height: '86%', borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  handle:      { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: 9, marginBottom: 2 },
  hdr:         { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 18, paddingVertical: 14 },
  hdrAvatar:   { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  hdrAvatarTxt:{ color: '#FFF', fontSize: 17, fontWeight: '900' },
  hdrTitle:    { color: '#FFF', fontSize: 16, fontWeight: '800' },
  hdrEmail:    { color: 'rgba(255,255,255,0.68)', fontSize: 11, marginTop: 1 },
  closeBtn:    { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  body:        { padding: 18, paddingTop: 14 },
  fieldBlock:  { marginBottom: 10 },
  label:       { fontSize: 11, fontWeight: '700', letterSpacing: 0.4, marginBottom: 6 },
  inputRow:    { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 13, paddingVertical: 12, borderRadius: 13, borderWidth: 1.2 },
  input:       { flex: 1, fontSize: 14, fontWeight: '500' },
  pillRow:     { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  pill:        { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 18, borderWidth: 1.5 },
  pillTxt:     { fontSize: 12, fontWeight: '700' },
  saveBtn:     { marginTop: 24, borderRadius: 16, overflow: 'hidden', elevation: 7, shadowColor: '#000', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.13, shadowRadius: 10 },
  saveBtnInner:{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 15 },
  saveTxt:     { color: '#FFF', fontSize: 15, fontWeight: '800' },
});

// ══════════════════════════════════════════════════════════════════════
// DETAIL SHEET
// ══════════════════════════════════════════════════════════════════════
const DetailSheet: React.FC<{
  visible: boolean; user: AppUser | null; colors: any;
  onClose: () => void; onEdit: () => void; onDelete: () => void;
}> = ({ visible, user, colors, onClose, onEdit, onDelete }) => {
  const slideY = useRef(new Animated.Value(700)).current;
  const fadeA  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const show = visible;
    Animated.parallel([
      Animated.timing(fadeA,  { toValue: show ? 1 : 0, duration: show ? 210 : 170, useNativeDriver: true }),
      show
        ? Animated.spring(slideY, { toValue: 0,   tension: 58, friction: 12, useNativeDriver: true })
        : Animated.timing(slideY, { toValue: 700, duration: 210, useNativeDriver: true }),
    ]).start();
  }, [visible]);

  if (!visible || !user) return null;
  const rm = ROLE_META[user.role]     ?? ROLE_META.patient;
  const sm = STATUS_META[user.status] ?? STATUS_META.active;

  return (
    <Modal transparent animationType="none" visible={visible} onRequestClose={onClose}>
      <Animated.View style={[DS.overlay, { opacity: fadeA }]}>
        <TouchableOpacity style={StyleSheet.absoluteFillObject} onPress={onClose} />
        <Animated.View style={[DS.sheet, { backgroundColor: colors.background, transform: [{ translateY: slideY }] }]}>
          <View style={[DS.handle, { backgroundColor: colors.border }]} />
          <LinearGradient
            colors={[sc(rm.color) + 'FF', sc(rm.color) + '44', 'transparent']}
            start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }}
            style={DS.hero}
          >
            <View style={[DS.avatarWrap, { borderColor: sc(rm.color) + '80' }]}>
              <LinearGradient colors={[sc(rm.color) + 'EE', sc(rm.color) + '66']} style={DS.avatarInner}>
                <Text style={DS.avatarTxt}>{(user.name || '?').charAt(0).toUpperCase()}</Text>
              </LinearGradient>
              <View style={[DS.statusDot, { backgroundColor: sm.color, borderColor: colors.background }]} />
            </View>
            <Text style={[DS.heroName, { color: colors.text }]}>{user.name}</Text>
            <Text style={[DS.heroEmail, { color: colors.textSecondary }]}>{user.email}</Text>
            <View style={DS.badges}>
              <View style={[DS.badge, { backgroundColor: rm.bg }]}>
                <Ionicons name={rm.icon as any} size={10} color={rm.color} />
                <Text style={[DS.badgeTxt, { color: rm.color }]}>{cap(user.role)}</Text>
              </View>
              <View style={[DS.badge, { backgroundColor: sm.bg }]}>
                <View style={[DS.badgeDot, { backgroundColor: sm.color }]} />
                <Text style={[DS.badgeTxt, { color: sm.color }]}>{sm.label}</Text>
              </View>
            </View>
          </LinearGradient>

          <View style={[DS.statsRow, { backgroundColor: colors.surface }]}>
            {[
              { label: 'Appointments', val: String(user.appointmentCount ?? 0), icon: 'calendar',    color: '#6366F1' },
              { label: 'Joined',       val: timeAgo(user.createdAt),            icon: 'time-outline', color: '#F59E0B' },
              { label: 'Phone',        val: user.phone || 'N/A',                icon: 'call-outline', color: '#10B981' },
            ].map((s, i) => (
              <View key={i} style={DS.statItem}>
                <View style={[DS.statIcon, { backgroundColor: s.color + '18' }]}>
                  <Ionicons name={s.icon as any} size={13} color={s.color} />
                </View>
                <Text style={[DS.statVal, { color: colors.text }]} numberOfLines={1}>{s.val}</Text>
                <Text style={[DS.statLbl, { color: colors.textTertiary }]}>{s.label}</Text>
              </View>
            ))}
          </View>

          <View style={DS.actions}>
            <TouchableOpacity
              onPress={() => { onClose(); setTimeout(onEdit, 280); }}
              style={[DS.actBtn, { backgroundColor: sc(colors.primary) + '12', borderColor: sc(colors.primary) + '28' }]}
            >
              <Ionicons name="create-outline" size={17} color={colors.primary} />
              <Text style={[DS.actTxt, { color: colors.primary }]}>Edit Profile</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => { onClose(); setTimeout(onDelete, 280); }}
              style={[DS.actBtn, { backgroundColor: '#EF444412', borderColor: '#EF444428' }]}
            >
              <Ionicons name="trash-outline" size={17} color="#EF4444" />
              <Text style={[DS.actTxt, { color: '#EF4444' }]}>Delete User</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};
const DS = StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.52)', justifyContent: 'flex-end' },
  sheet:      { borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden', paddingBottom: TAB_H },
  handle:     { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: 9, marginBottom: 3 },
  hero:       { alignItems: 'center', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 22, gap: 5 },
  avatarWrap: { width: 78, height: 78, borderRadius: 39, borderWidth: 2.5, padding: 3, marginBottom: 3 },
  avatarInner:{ flex: 1, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  avatarTxt:  { color: '#FFF', fontSize: 30, fontWeight: '900' },
  statusDot:  { position: 'absolute', bottom: 2, right: 2, width: 15, height: 15, borderRadius: 8, borderWidth: 2.5 },
  heroName:   { fontSize: 20, fontWeight: '900', letterSpacing: -0.3 },
  heroEmail:  { fontSize: 12, fontWeight: '500' },
  badges:     { flexDirection: 'row', gap: 7, marginTop: 3 },
  badge:      { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  badgeDot:   { width: 5, height: 5, borderRadius: 3 },
  badgeTxt:   { fontSize: 11, fontWeight: '700' },
  statsRow:   { flexDirection: 'row', marginHorizontal: 16, borderRadius: 18, padding: 14 },
  statItem:   { flex: 1, alignItems: 'center', gap: 5 },
  statIcon:   { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  statVal:    { fontSize: 12, fontWeight: '800', textAlign: 'center' },
  statLbl:    { fontSize: 9.5, fontWeight: '500', textAlign: 'center' },
  actions:    { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 14 },
  actBtn:     { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 14, borderRadius: 15, borderWidth: 1.2 },
  actTxt:     { fontSize: 14, fontWeight: '800' },
});

// ══════════════════════════════════════════════════════════════════════
// USER CARD  ← NO MORE COLORED BANNER STRIP
// ══════════════════════════════════════════════════════════════════════
const UserCard: React.FC<{
  user: AppUser; index: number; colors: any;
  selected: boolean; bulkMode: boolean;
  onPress: (u: AppUser) => void; onLongPress: (u: AppUser) => void;
  onEdit: (u: AppUser) => void;  onDelete: (u: AppUser) => void;
  onToggle: (u: AppUser) => void;
}> = ({ user, index, colors, selected, bulkMode, onPress, onLongPress, onEdit, onDelete, onToggle }) => {
  const fadeA      = useRef(new Animated.Value(0)).current;
  const slideA     = useRef(new Animated.Value(28)).current;
  const scaleA     = useRef(new Animated.Value(0.95)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const cardSc     = useRef(new Animated.Value(1)).current;
  const [swiped, setSwiped] = useState(false);

  const rm = ROLE_META[user.role]     ?? ROLE_META.patient;
  const sm = STATUS_META[user.status] ?? STATUS_META.active;

  useEffect(() => {
    const delay = Math.min(index * 55, 300);
    Animated.parallel([
      Animated.timing(fadeA,  { toValue: 1, duration: 340, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(slideA, { toValue: 0, tension: 65, friction: 10, delay, useNativeDriver: true } as any),
      Animated.spring(scaleA, { toValue: 1, tension: 65, friction: 10, delay, useNativeDriver: true } as any),
    ]).start();
  }, []);

  const resetSwipe = () =>
    Animated.spring(translateX, { toValue: 0, tension: 72, friction: 10, useNativeDriver: true })
      .start(() => setSwiped(false));

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dy) < 18 && !bulkMode,
    onPanResponderGrant: () => {
      setSwiped(true);
      Animated.spring(cardSc, { toValue: 0.985, useNativeDriver: true, speed: 50 }).start();
    },
    onPanResponderMove: (_, g) =>
      translateX.setValue(Math.max(-SW * 0.42, Math.min(0, g.dx))),
    onPanResponderRelease: (_, g) => {
      Animated.spring(cardSc, { toValue: 1, useNativeDriver: true, speed: 20 }).start();
      if (g.dx < -SWIPE_THRESHOLD)
        Animated.spring(translateX, { toValue: -SW * 0.36, tension: 70, friction: 10, useNativeDriver: true }).start();
      else resetSwipe();
    },
  }), [bulkMode]);

  const revealBg = translateX.interpolate({
    inputRange:  [-SW * 0.42, -SWIPE_THRESHOLD, 0],
    outputRange: ['#DC2626', '#EF4444AA', '#EF444415'],
    extrapolate: 'clamp',
  });

  return (
    <Animated.View style={[UC.wrap, { opacity: fadeA, transform: [{ translateY: slideA }, { scale: scaleA }] }]}>

      {/* Swipe-reveal layer */}
      <Animated.View style={[UC.reveal, { backgroundColor: revealBg }]}>
        <TouchableOpacity onPress={() => { resetSwipe(); onDelete(user); }} style={UC.revealBtn}>
          <View style={UC.revealCircle}><Ionicons name="trash" size={22} color="#FFF" /></View>
          <Text style={UC.revealTxt}>Delete</Text>
        </TouchableOpacity>
        <View style={UC.revealDivider} />
        <TouchableOpacity onPress={() => { resetSwipe(); onToggle(user); }} style={UC.revealBtn}>
          <View style={UC.revealCircle}><Ionicons name="ban" size={22} color="#FFF" /></View>
          <Text style={UC.revealTxt}>Suspend</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* Card */}
      <Animated.View style={{ transform: [{ translateX }, { scale: cardSc }] }} {...pan.panHandlers}>
        <TouchableOpacity
          onPress={() => { if (swiped) { resetSwipe(); return; } bulkMode ? onLongPress(user) : onPress(user); }}
          onLongPress={() => onLongPress(user)}
          activeOpacity={0.95}
        >
          <GlassmorphicCard style={[UC.card, selected && { borderWidth: 2, borderColor: sc(colors.primary) }] as any}>
            <View style={UC.body}>

              {/* ✅ ROW 1: Role pill (left) + Status pill / Checkbox (right) — NO banner bg */}
              <View style={UC.pillsRow}>
                <View style={[UC.roleTag, { backgroundColor: sc(rm.color) + '22', borderColor: sc(rm.color) + '44' }]}>
                  <Ionicons name={rm.icon as any} size={11} color={rm.color} />
                  <Text style={[UC.roleTagTxt, { color: rm.color }]}>{cap(user.role)}</Text>
                </View>

                <View style={{ flex: 1 }} />

                {bulkMode ? (
                  <View style={[UC.checkbox, {
                    backgroundColor: selected ? sc(colors.primary) : 'transparent',
                    borderColor:     selected ? sc(colors.primary) : colors.border,
                  }]}>
                    {selected && <Ionicons name="checkmark" size={11} color="#FFF" />}
                  </View>
                ) : (
                  <TouchableOpacity
                    onPress={() => onToggle(user)}
                    style={[UC.statusPill, { backgroundColor: sm.bg, borderColor: sm.color + '44' }]}
                  >
                    <View style={[UC.statusDot, { backgroundColor: sm.color }]} />
                    <Text style={[UC.statusTxt, { color: sm.color }]}>{sm.label}</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* ROW 2: Avatar + Name + Contact */}
              <View style={UC.topRow}>
                <View style={UC.avatarContainer}>
                  <LinearGradient
                    colors={[sc(rm.color) + 'EE', sc(rm.color) + '88']}
                    style={UC.avatar}
                  >
                    <Text style={UC.avatarLetter}>{(user.name || '?').charAt(0).toUpperCase()}</Text>
                  </LinearGradient>
                  <View style={[UC.avatarRing, { borderColor: sm.color }]} />
                </View>

                <View style={UC.infoBlock}>
                  <Text style={[UC.nameText, { color: colors.text }]} numberOfLines={1}>
                    {user.name}
                  </Text>
                  <View style={UC.contactRow}>
                    <Ionicons name="mail-outline" size={11} color={sc(rm.color)} />
                    <Text style={[UC.contactTxt, { color: colors.textSecondary }]} numberOfLines={1}>
                      {user.email}
                    </Text>
                  </View>
                  {!!user.phone && (
                    <View style={UC.contactRow}>
                      <Ionicons name="call-outline" size={11} color={sc(rm.color)} />
                      <Text style={[UC.contactTxt, { color: colors.textTertiary }]}>
                        {user.phone}
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Gradient divider */}
              <LinearGradient
                colors={['transparent', sc(rm.color) + '40', 'transparent']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={UC.divider}
              />

              {/* ROW 3: Footer — chips + circular action buttons */}
              <View style={UC.footer}>
                <View style={UC.footerLeft}>
                  <View style={[UC.metaChip, { backgroundColor: '#6366F114', borderColor: '#6366F130' }]}>
                    <Ionicons name="calendar" size={10} color="#6366F1" />
                    <Text style={[UC.metaTxt, { color: '#6366F1' }]}>
                      {user.appointmentCount ?? 0} appts
                    </Text>
                  </View>
                  {user.createdAt && (
                    <View style={[UC.metaChip, { backgroundColor: sc(colors.primary) + '0E', borderColor: sc(colors.primary) + '22' }]}>
                      <Ionicons name="time-outline" size={10} color={colors.textTertiary} />
                      <Text style={[UC.metaTxt, { color: colors.textTertiary }]}>
                        {timeAgo(user.createdAt)}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={UC.footerRight}>
                  <TouchableOpacity
                    onPress={() => onEdit(user)}
                    hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                    style={[UC.circAction, { backgroundColor: sc(colors.primary) + '18', borderColor: sc(colors.primary) + '35' }]}
                  >
                    <Ionicons name="create-outline" size={15} color={sc(colors.primary)} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => onDelete(user)}
                    hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                    style={[UC.circAction, { backgroundColor: '#EF444418', borderColor: '#EF444432' }]}
                  >
                    <Ionicons name="trash-outline" size={15} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Swipe hint — first 2 cards only */}
              {index < 2 && !bulkMode && (
                <View style={UC.swipeHint}>
                  <Ionicons name="arrow-back-outline" size={9} color={colors.textTertiary} />
                  <Text style={[UC.swipeHintTxt, { color: colors.textTertiary }]}>
                    Swipe left for quick actions
                  </Text>
                </View>
              )}

            </View>
          </GlassmorphicCard>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
};

const UC = StyleSheet.create({
  wrap:           { marginBottom: 12, position: 'relative' },
  // ✅ No overflow:hidden so no clipping, card has subtle left accent border
  card:           { borderRadius: 22, padding: 0 },
  reveal:         { position: 'absolute', top: 0, bottom: 12, right: 0, width: SW * 0.38, borderRadius: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' },
  revealBtn:      { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  revealDivider:  { width: 1, height: 50, backgroundColor: 'rgba(255,255,255,0.25)' },
  revealCircle:   { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.20)', alignItems: 'center', justifyContent: 'center' },
  revealTxt:      { color: '#FFF', fontSize: 10, fontWeight: '800', letterSpacing: 0.3 },

  body:           { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, gap: 10 },

  // ✅ Pills row — no gradient bg, just floats inside card
  pillsRow:       { flexDirection: 'row', alignItems: 'center' },
  roleTag:        { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  roleTagTxt:     { fontSize: 11, fontWeight: '800', letterSpacing: 0.3 },
  checkbox:       { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  statusPill:     { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  statusDot:      { width: 6, height: 6, borderRadius: 3 },
  statusTxt:      { fontSize: 10, fontWeight: '800' },

  // Avatar + info
  topRow:         { flexDirection: 'row', alignItems: 'center', gap: 13 },
  avatarContainer:{ position: 'relative', flexShrink: 0 },
  avatar:         { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  avatarLetter:   { color: '#FFF', fontSize: 21, fontWeight: '900', letterSpacing: -0.5 },
  avatarRing:     { position: 'absolute', top: -3, left: -3, width: 60, height: 60, borderRadius: 30, borderWidth: 2.5, backgroundColor: 'transparent' },
  infoBlock:      { flex: 1, minWidth: 0 },
  nameText:       { fontSize: 15, fontWeight: '800', letterSpacing: -0.2, marginBottom: 4 },
  contactRow:     { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 3 },
  contactTxt:     { fontSize: 11, fontWeight: '500', flex: 1 },

  // Divider
  divider:        { height: 1, marginVertical: 2 },

  // Footer
  footer:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footerLeft:     { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  footerRight:    { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  metaChip:       { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 10, borderWidth: 1 },
  metaTxt:        { fontSize: 10, fontWeight: '700' },
  circAction:     { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1.2 },

  // Swipe hint
  swipeHint:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, opacity: 0.35 },
  swipeHintTxt:   { fontSize: 9, fontWeight: '500' },
});

// ══════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════════
export const ManageUsersScreen: React.FC<{ navigation?: any }> = ({ navigation }) => {
  const { colors }   = useTheme() as any;
  const { user: me } = useAuth()  as any;

  const [users,         setUsers]         = useState<AppUser[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [refreshing,    setRefreshing]    = useState(false);
  const [searchQuery,   setSearchQuery]   = useState('');
  const [searchActive,  setSearchActive]  = useState(false);
  const [filter,        setFilter]        = useState<FilterRole>('all');
  const [editUser,      setEditUser]      = useState<AppUser | null>(null);
  const [editVisible,   setEditVisible]   = useState(false);
  const [detailUser,    setDetailUser]    = useState<AppUser | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [bulkMode,      setBulkMode]      = useState(false);
  const [selectedIds,   setSelectedIds]   = useState<Set<string>>(new Set());
  const [apptCounts,    setApptCounts]    = useState<Record<string, number>>({});

  const pulseA  = useRef(new Animated.Value(1)).current;
  const fadeA   = useRef(new Animated.Value(0)).current;
  const slideA  = useRef(new Animated.Value(18)).current;
  const hScaleA = useRef(new Animated.Value(0.97)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseA, { toValue: 1.9, duration: 950, useNativeDriver: true }),
        Animated.timing(pulseA, { toValue: 1,   duration: 950, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  useEffect(() => {
    if (!loading) {
      Animated.parallel([
        Animated.timing(fadeA,   { toValue: 1, duration: 360, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(slideA,  { toValue: 0, tension: 62, friction: 10, useNativeDriver: true }),
        Animated.spring(hScaleA, { toValue: 1, tension: 62, friction: 9,  useNativeDriver: true }),
      ]).start();
    }
  }, [loading]);

  useEffect(() => {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, snap => {
      setUsers(snap.docs.map(d => {
        const x = d.data() as any;
        return {
          id:        d.id,
          name:      x.fullName || x.name || x.displayName || 'Unknown',
          email:     x.email    || '',
          role:      (x.role   || 'patient') as UserRole,
          status:    (x.status || 'active')  as UserStatus,
          phone:     x.phone   || x.phoneNumber || '',
          createdAt: x.createdAt?.toDate?.() ?? undefined,
        };
      }));
      setLoading(false);
      setRefreshing(false);
    }, err => { console.error('users:', err.code); setLoading(false); });
  }, []);

  useEffect(() => {
    return onSnapshot(query(collection(db, 'appointments')), snap => {
      const c: Record<string, number> = {};
      snap.forEach(d => {
        const x = d.data() as any;
        if (x.patientId) c[x.patientId] = (c[x.patientId] || 0) + 1;
        if (x.doctorId)  c[x.doctorId]  = (c[x.doctorId]  || 0) + 1;
      });
      setApptCounts(c);
    }, err => console.warn('appts:', err.code));
  }, []);

  const stats = useMemo(() => ({
    total:     users.length,
    patients:  users.filter(u => u.role === 'patient').length,
    doctors:   users.filter(u => u.role === 'doctor').length,
    admins:    users.filter(u => u.role === 'admin').length,
    active:    users.filter(u => u.status === 'active').length,
    suspended: users.filter(u => u.status === 'suspended').length,
  }), [users]);

  const filtered = useMemo(() => {
    let list = filter === 'all' ? users : users.filter(u => u.role === filter);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(u =>
        u.name?.toLowerCase().includes(q)  ||
        u.email?.toLowerCase().includes(q) ||
        u.phone?.toLowerCase().includes(q)
      );
    }
    return list.map(u => ({ ...u, appointmentCount: apptCounts[u.id] ?? 0 }));
  }, [users, filter, searchQuery, apptCounts]);

  const handleEdit = useCallback((u: AppUser) => {
    setEditUser(u); setEditVisible(true);
  }, []);

  const handleSave = useCallback(async (id: string, data: Partial<AppUser>) => {
    try {
      await updateDoc(doc(db, 'users', id), { ...data, updatedAt: Timestamp.now() });
      setEditVisible(false);
    } catch { Alert.alert('Error', 'Failed to update user.'); }
  }, []);

  const handleDelete = useCallback((u: AppUser) => {
    if (u.id === me?.uid) { Alert.alert('Error', 'Cannot delete your own account.'); return; }
    Alert.alert(
      'Delete User',
      `Delete "${u.name}"?\n\nThis auto-logs out their session and cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await updateDoc(doc(db, 'users', u.id), {
              forceSignOut: true, status: 'deleted', deletedAt: Timestamp.now(),
            });
            await new Promise(r => setTimeout(r, 800));
            await deleteDoc(doc(db, 'users', u.id));
          } catch { Alert.alert('Error', 'Failed to delete user.'); }
        }},
      ]
    );
  }, [me]);

  const handleToggleStatus = useCallback((u: AppUser) => {
    if (u.id === me?.uid) { Alert.alert('Error', 'Cannot suspend yourself.'); return; }
    const next: UserStatus = u.status === 'active' ? 'suspended' : 'active';
    Alert.alert(
      `Mark as ${next}?`,
      next === 'suspended' ? `${u.name} will be auto-logged out.` : `Restore ${u.name}'s access?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm', onPress: async () => {
          try {
            const payload: any = { status: next, updatedAt: Timestamp.now() };
            if (next === 'suspended') payload.forceSignOut = true;
            if (next === 'active')    payload.forceSignOut = false;
            await updateDoc(doc(db, 'users', u.id), payload);
          } catch { Alert.alert('Error', 'Failed to update status.'); }
        }},
      ]
    );
  }, [me]);

  const toggleSelect = useCallback((u: AppUser) => {
    setSelectedIds(prev => {
      const n = new Set(prev);
      n.has(u.id) ? n.delete(u.id) : n.add(u.id);
      return n;
    });
  }, []);

  const exitBulk = () => { setBulkMode(false); setSelectedIds(new Set()); };

  const bulkAction = async (action: UserStatus | 'delete') => {
    if (!selectedIds.size) return;
    Alert.alert(`Bulk ${action}?`, `Apply to ${selectedIds.size} users?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', style: action === 'delete' ? 'destructive' : 'default',
        onPress: async () => {
          try {
            await Promise.all(Array.from(selectedIds).map(async id => {
              if (action === 'delete') {
                await updateDoc(doc(db, 'users', id), {
                  forceSignOut: true, status: 'deleted', deletedAt: Timestamp.now(),
                });
                await new Promise(r => setTimeout(r, 400));
                await deleteDoc(doc(db, 'users', id));
              } else {
                const payload: any = { status: action, updatedAt: Timestamp.now() };
                if (action === 'suspended') payload.forceSignOut = true;
                if (action === 'active')    payload.forceSignOut = false;
                await updateDoc(doc(db, 'users', id), payload);
              }
            }));
            exitBulk();
          } catch { Alert.alert('Error', 'Bulk action failed.'); }
        },
      },
    ]);
  };

  const filterCount = (k: FilterRole) =>
    k === 'all' ? stats.total : k === 'patient' ? stats.patients
    : k === 'doctor' ? stats.doctors : stats.admins;

  if (loading) return <Skeleton colors={colors} />;

  const STAT_BUBBLES = [
    { label: 'Total',    value: stats.total,     color: '#FFFFFF', icon: 'people'           },
    { label: 'Patients', value: stats.patients,  color: '#06B6D4', icon: 'person'           },
    { label: 'Doctors',  value: stats.doctors,   color: '#A78BFA', icon: 'medkit'           },
    { label: 'Active',   value: stats.active,    color: '#34D399', icon: 'checkmark-circle' },
    { label: 'Suspend',  value: stats.suspended, color: '#F87171', icon: 'ban'              },
  ];

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>

      {/* ════ HEADER ════ */}
      <Animated.View style={{ transform: [{ scale: hScaleA }] }}>
        <LinearGradient
          colors={[sc(colors.primary), sc(colors.primaryDark ?? colors.primary) + 'BB']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.glow1} pointerEvents="none" />
          <View style={S.glow2} pointerEvents="none" />

          <View style={S.hdrTop}>
            <TouchableOpacity
              onPress={() => navigation?.goBack()}
              style={S.circBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="arrow-back" size={19} color="#FFF" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={S.hdrTitle}>Manage Users</Text>
              <View style={S.hdrSubRow}>
                <Animated.View style={[S.liveDot, { transform: [{ scale: pulseA }] }]} />
                <Text style={S.hdrSub}>{users.length} users · live</Text>
              </View>
            </View>
            <TouchableOpacity
              style={[S.circBtn, searchActive && S.circBtnOn]}
              onPress={() => {
                if (searchActive) { setSearchQuery(''); setSearchActive(false); }
                else setSearchActive(true);
              }}
            >
              <Ionicons name={searchActive ? 'close' : 'search'} size={17} color="#FFF" />
            </TouchableOpacity>
            <TouchableOpacity
              style={[S.circBtn, bulkMode && S.circBtnOn]}
              onPress={() => bulkMode ? exitBulk() : setBulkMode(true)}
            >
              <Ionicons name={bulkMode ? 'close' : 'checkmark-done'} size={17} color="#FFF" />
            </TouchableOpacity>
          </View>

          {searchActive && (
            <View style={S.searchBar}>
              <Ionicons name="search" size={14} color="rgba(255,255,255,0.68)" />
              <TextInput
                value={searchQuery} onChangeText={setSearchQuery}
                placeholder="Search name, email, phone…"
                placeholderTextColor="rgba(255,255,255,0.48)"
                style={S.searchInput} autoFocus
              />
              {!!searchQuery && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={14} color="rgba(255,255,255,0.68)" />
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* ✅ Circular stat bubbles */}
          <View style={S.bubblesRow}>
            {STAT_BUBBLES.map((b, i) => (
              <View key={i} style={S.bubbleItem}>
                <View style={[S.bubbleCircle, { borderColor: b.color + '55', backgroundColor: b.color + '18' }]}>
                  <Ionicons name={b.icon as any} size={13} color={b.color} />
                  <Text style={[S.bubbleVal, { color: b.color }]}>{b.value}</Text>
                </View>
                <Text style={S.bubbleLabel}>{b.label}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ════ FILTER TABS ════ */}
      <Animated.View style={[S.filterWrap, { opacity: fadeA }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={S.filterScroll}>
          {FILTERS.map(f => {
            const on = filter === f.key;
            return (
              <TouchableOpacity key={f.key} onPress={() => setFilter(f.key)}
                style={[S.filterTab,
                  on ? { backgroundColor: sc(colors.primary), borderColor: sc(colors.primary) }
                     : { backgroundColor: colors.surface,    borderColor: colors.border },
                ]}>
                <Ionicons name={f.icon as any} size={12} color={on ? '#FFF' : colors.textSecondary} />
                <Text style={[S.filterTxt, { color: on ? '#FFF' : colors.text }]}>{f.label}</Text>
                <View style={[S.filterBadge, {
                  backgroundColor: on ? 'rgba(255,255,255,0.2)' : sc(colors.primary) + '14',
                }]}>
                  <Text style={[S.filterBadgeTxt, { color: on ? '#FFF' : sc(colors.primary) }]}>
                    {filterCount(f.key)}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </Animated.View>

      {/* ════ USER LIST ════ */}
      <Animated.View style={{ flex: 1, opacity: fadeA, transform: [{ translateY: slideA }] }}>
        <FlatList
          data={filtered}
          keyExtractor={item => item.id}
          contentContainerStyle={[S.list, { paddingBottom: bulkMode ? TAB_H + 130 : TAB_H + 16 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => setRefreshing(true)}
              tintColor={sc(colors.primary)}
              colors={[sc(colors.primary)]}
            />
          }
          ListEmptyComponent={
            <View style={S.empty}>
              <View style={[S.emptyIcon, { backgroundColor: sc(colors.primary) + '12' }]}>
                <Ionicons name="people-outline" size={34} color={sc(colors.primary)} />
              </View>
              <Text style={[S.emptyTitle, { color: colors.text }]}>No users found</Text>
              <Text style={[S.emptySub, { color: colors.textSecondary }]}>
                {searchQuery ? `No results for "${searchQuery}"` : 'No users in this category yet'}
              </Text>
            </View>
          }
          renderItem={({ item, index }) => (
            <UserCard
              user={item} index={index} colors={colors}
              selected={selectedIds.has(item.id)}
              bulkMode={bulkMode}
              onPress={u => { setDetailUser(u); setDetailVisible(true); }}
              onLongPress={u => { if (!bulkMode) setBulkMode(true); toggleSelect(u); }}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onToggle={handleToggleStatus}
            />
          )}
        />
      </Animated.View>

      {bulkMode && (
        <BulkBar
          count={selectedIds.size} colors={colors}
          onActivate={() => bulkAction('active')}
          onSuspend={()  => bulkAction('suspended')}
          onDelete={()   => bulkAction('delete')}
          onExit={exitBulk}
        />
      )}

      <DetailSheet
        visible={detailVisible} user={detailUser} colors={colors}
        onClose={() => setDetailVisible(false)}
        onEdit={() => { setEditUser(detailUser); setEditVisible(true); }}
        onDelete={() => detailUser && handleDelete(detailUser)}
      />

      <EditModal
        visible={editVisible} user={editUser} colors={colors}
        onClose={() => setEditVisible(false)}
        onSave={handleSave}
      />
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════════
// MAIN STYLES
// ══════════════════════════════════════════════════════════════════════
const S = StyleSheet.create({
  root:          { flex: 1 },
  hdr:           { paddingTop: STATUS_H + 10, paddingHorizontal: 18, paddingBottom: 18, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.2, shadowRadius: 18, elevation: 14 },
  glow1:         { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.07)', top: -70, right: -50 },
  glow2:         { position: 'absolute', width: 130, height: 130, borderRadius: 65,  backgroundColor: 'rgba(255,255,255,0.04)', bottom: 0, left: -40 },
  hdrTop:        { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  hdrTitle:      { color: '#FFF', fontSize: 20, fontWeight: '900', letterSpacing: -0.3 },
  hdrSubRow:     { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  hdrSub:        { color: 'rgba(255,255,255,0.7)', fontSize: 11 },
  liveDot:       { width: 6, height: 6, borderRadius: 3, backgroundColor: '#4ADE80' },
  circBtn:       { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  circBtnOn:     { backgroundColor: 'rgba(255,255,255,0.3)' },
  searchBar:     { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', marginBottom: 14 },
  searchInput:   { flex: 1, fontSize: 13, fontWeight: '500', color: '#FFF' },

  // Circular stat bubbles
  bubblesRow:    { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4, paddingTop: 4 },
  bubbleItem:    { alignItems: 'center', gap: 5, flex: 1 },
  bubbleCircle:  { width: 50, height: 50, borderRadius: 25, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', gap: 1 },
  bubbleVal:     { fontSize: 13, fontWeight: '900', lineHeight: 15 },
  bubbleLabel:   { color: 'rgba(255,255,255,0.62)', fontSize: 9, fontWeight: '600', textAlign: 'center' },

  filterWrap:    { paddingVertical: 10 },
  filterScroll:  { paddingHorizontal: 16, gap: 7 },
  filterTab:     { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1.2 },
  filterTxt:     { fontSize: 12, fontWeight: '700' },
  filterBadge:   { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 7 },
  filterBadgeTxt:{ fontSize: 10, fontWeight: '800' },
  list:          { paddingHorizontal: 14, paddingTop: 2 },
  empty:         { alignItems: 'center', paddingTop: 64, gap: 10 },
  emptyIcon:     { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  emptyTitle:    { fontSize: 17, fontWeight: '800' },
  emptySub:      { fontSize: 13, textAlign: 'center', paddingHorizontal: 36 },
});
