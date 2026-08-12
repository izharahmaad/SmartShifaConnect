// src/screens/admin/AdminSettingsScreen.tsx
import React, {
  useState, useEffect, useRef, useCallback,
} from 'react';
import {
  View, Text, StyleSheet, Switch, TouchableOpacity,
  Alert, Animated, Easing, Platform, StatusBar,
  ScrollView, Modal, TextInput, Image,
  ActivityIndicator, KeyboardAvoidingView,
} from 'react-native';
import { Ionicons }       from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker   from 'expo-image-picker';
import { useTheme }       from '../../context/ThemeContext';
import { useAuth }        from '../../context/AuthContext';
import { db }             from '../../firebase/config';
import {
  collection, query, where,
  onSnapshot, doc, setDoc,
} from 'firebase/firestore';

// ── ImgBB ──────────────────────────────────────────────────────────────
const IMGBB_KEY = 'e7c0f9b29f8e6158c3ea1a12f12300e5';

const uploadToImgBB = async (base64: string): Promise<string> => {
  const form = new FormData();
  form.append('key', IMGBB_KEY);
  form.append('image', base64);
  const res  = await fetch('https://api.imgbb.com/1/upload', { method: 'POST', body: form });
  const json = await res.json();
  if (!json.success) throw new Error(json.error?.message ?? 'Image upload failed');
  return json.data.display_url as string;
};

// ── Layout ─────────────────────────────────────────────────────────────
const PAD      = 16;
const STATUS_H = Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 50;
const TAB_H    = Platform.OS === 'ios' ? 90 : 70;

// ══════════════════════════════════════════════════════════════════════
// BACK BUTTON
// ══════════════════════════════════════════════════════════════════════
const BackButton: React.FC<{ navigation: any }> = ({ navigation }) => {
  const sc = useRef(new Animated.Value(1)).current;
  if (!navigation?.canGoBack?.()) return null;
  return (
    <Animated.View style={{ transform: [{ scale: sc }] }}>
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        onPressIn={() =>
          Animated.spring(sc, { toValue: 0.88, useNativeDriver: true, speed: 50 }).start()}
        onPressOut={() =>
          Animated.spring(sc, { toValue: 1, useNativeDriver: true, speed: 20 }).start()}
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

// ══════════════════════════════════════════════════════════════════════
// EDIT DIALOG
// ══════════════════════════════════════════════════════════════════════
const EditDialog: React.FC<{
  visible: boolean; title: string; icon: string;
  iconColor: string; placeholder: string; value: string;
  keyboardType?: any; prefix?: string;
  onClose: () => void; onSave: (val: string) => void; colors: any;
}> = ({
  visible, title, icon, iconColor, placeholder,
  value, keyboardType = 'default', prefix,
  onClose, onSave, colors,
}) => {
  const [text, setText] = useState(value);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      setText(value);
      const t = setTimeout(() => inputRef.current?.focus(), 300);
      return () => clearTimeout(t);
    }
  }, [visible]);

  const ok = text.trim().length > 0;

  const handleSave = () => {
    if (!ok) return;
    onSave(text.trim());
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade"
      onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={ed.overlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
          <View style={[ed.card, { backgroundColor: colors.surface }]}>
            <View style={ed.hdr}>
              <View style={[ed.iconCircle, { backgroundColor: iconColor + '18' }]}>
                <Ionicons name={icon as any} size={22} color={iconColor} />
              </View>
              <Text style={[ed.title, { color: colors.text }]}>{title}</Text>
              <TouchableOpacity
                onPress={onClose}
                style={[ed.xBtn, { backgroundColor: colors.border }]}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={14} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={[ed.divider, { backgroundColor: colors.border }]} />
            <View style={[ed.inputBox, {
              borderColor: ok ? iconColor + '60' : colors.border,
              backgroundColor: iconColor + '07',
            }]}>
              {prefix
                ? <Text style={[ed.prefix, { color: colors.textSecondary }]}>{prefix}</Text>
                : null}
              <TextInput
                ref={inputRef}
                style={[ed.input, { color: colors.text }]}
                value={text}
                onChangeText={setText}
                placeholder={placeholder}
                placeholderTextColor={colors.textTertiary}
                keyboardType={keyboardType}
                returnKeyType="done"
                onSubmitEditing={handleSave}
              />
              {text.length > 0 && (
                <TouchableOpacity
                  onPress={() => setText('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close-circle" size={17} color={colors.textTertiary} />
                </TouchableOpacity>
              )}
            </View>
            <View style={ed.btnRow}>
              <TouchableOpacity
                onPress={onClose}
                style={[ed.btnCancel, { backgroundColor: colors.border }]}
              >
                <Text style={[ed.btnTxt, { color: colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSave}
                disabled={!ok}
                style={[ed.btnSave, { backgroundColor: ok ? iconColor : iconColor + '40' }]}
              >
                <Ionicons name="checkmark" size={15} color="#FFF" />
                <Text style={[ed.btnTxt, { color: '#FFF' }]}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
const ed = StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.52)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26 },
  card:       { width: '100%', borderRadius: 26, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.28, shadowRadius: 22, elevation: 22 },
  hdr:        { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  iconCircle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  title:      { flex: 1, fontSize: 16, fontWeight: '800' },
  xBtn:       { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  divider:    { height: StyleSheet.hairlineWidth, marginBottom: 14 },
  inputBox:   { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 12, marginBottom: 16 },
  prefix:     { fontSize: 15, fontWeight: '700' },
  input:      { flex: 1, fontSize: 15, fontWeight: '600', padding: 0 },
  btnRow:     { flexDirection: 'row', gap: 10 },
  btnCancel:  { flex: 1, paddingVertical: 13, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnSave:    { flex: 2, flexDirection: 'row', gap: 6, paddingVertical: 13, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnTxt:     { fontSize: 14, fontWeight: '700' },
});

// ══════════════════════════════════════════════════════════════════════
// ABOUT MODAL
// ══════════════════════════════════════════════════════════════════════
const ABOUT_POINTS = [
  { icon: 'heart-circle',     color: '#EF4444', title: 'Our Mission',       text: 'ShifaConnect bridges the gap between patients and qualified medical professionals, making quality healthcare accessible and transparent across Pakistan.' },
  { icon: 'calendar',         color: '#10B981', title: 'Smart Scheduling',  text: 'Patients can discover doctors, view real-time availability, and book confirmed appointments in under a minute — no phone calls, no waiting.' },
  { icon: 'people',           color: '#6366F1', title: 'Doctor Network',    text: 'A growing network of verified, credentialed doctors across multiple specialisations, each with a detailed profile, ratings, and transparent fees.' },
  { icon: 'medical',          color: '#F59E0B', title: 'Health Records',    text: 'Patients maintain a personal medical timeline — symptoms, visit history, and doctor notes — all in one secure, organised place.' },
  { icon: 'notifications',    color: '#06B6D4', title: 'Live Notifications',text: 'Instant push alerts keep both doctors and patients informed — from new booking requests to reminders and cancellations.' },
  { icon: 'shield-checkmark', color: '#8B5CF6', title: 'Privacy & Security',text: 'All personal health data is encrypted in transit and at rest. User authentication is multi-layered, ensuring only authorised access at every level.' },
  { icon: 'phone-portrait',   color: '#0EA5E9', title: 'Cross-Platform',    text: 'Built natively for both iOS and Android using React Native, ShifaConnect delivers a consistent, high-performance experience on every device.' },
];

const AboutModal: React.FC<{
  visible: boolean; onClose: () => void; colors: any; primary: string;
}> = ({ visible, onClose, colors, primary }) => {
  const slide = useRef(new Animated.Value(700)).current;
  const fade  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fade,  { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.spring(slide, { toValue: 0, tension: 60, friction: 11, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fade,  { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(slide, { toValue: 700, duration: 200, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="none"
      onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[am.overlay, { opacity: fade }]}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
        <Animated.View style={[am.sheet, {
          backgroundColor: colors.background,
          transform: [{ translateY: slide }],
        }]}>
          <LinearGradient
            colors={[primary, primary + 'AA']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={am.hdr}
          >
            <View style={am.logoWrap}>
              <Ionicons name="heart-circle" size={34} color="#FFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={am.appName}>ShifaConnect</Text>
              <Text style={am.appTag}>Healthcare, simplified.</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={am.xBtn}>
              <Ionicons name="close" size={16} color="#FFF" />
            </TouchableOpacity>
          </LinearGradient>

          <View style={[am.versionRow, { backgroundColor: colors.surface }]}>
            {[
              { icon: 'layers',           color: primary,     bg: primary + '14',    label: 'Version 1.0.0' },
              { icon: 'checkmark-circle', color: '#10B981',   bg: '#10B98114',       label: 'iOS & Android' },
              { icon: 'globe',            color: '#6366F1',   bg: '#6366F114',       label: 'Pakistan' },
            ].map((p, i) => (
              <View key={i} style={[am.vPill, { backgroundColor: p.bg }]}>
                <Ionicons name={p.icon as any} size={13} color={p.color} />
                <Text style={[am.vTxt, { color: p.color }]}>{p.label}</Text>
              </View>
            ))}
          </View>

          <ScrollView contentContainerStyle={am.list} showsVerticalScrollIndicator={false}>
            {ABOUT_POINTS.map((p, i) => (
              <View key={i} style={[am.card, { backgroundColor: colors.surface }]}>
                <View style={[am.cardIcon, { backgroundColor: p.color + '14' }]}>
                  <Ionicons name={p.icon as any} size={20} color={p.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[am.cardTitle, { color: colors.text }]}>{p.title}</Text>
                  <Text style={[am.cardTxt,   { color: colors.textSecondary }]}>{p.text}</Text>
                </View>
              </View>
            ))}
            <View style={[am.footer, { borderTopColor: colors.border }]}>
              <Ionicons name="heart" size={14} color="#EF4444" />
              <Text style={[am.footerTxt, { color: colors.textTertiary }]}>
                © 2026 ShifaConnect. All rights reserved.
              </Text>
            </View>
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};
const am = StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet:      { borderTopLeftRadius: 30, borderTopRightRadius: 30, maxHeight: '92%', overflow: 'hidden' },
  hdr:        { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 20 },
  logoWrap:   { width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  appName:    { color: '#FFF', fontSize: 18, fontWeight: '800' },
  appTag:     { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 2 },
  xBtn:       { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  versionRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  vPill:      { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  vTxt:       { fontSize: 11, fontWeight: '700' },
  list:       { padding: 14, gap: 10, paddingBottom: 40 },
  card:       { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: 16, padding: 14 },
  cardIcon:   { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 },
  cardTitle:  { fontSize: 14, fontWeight: '800', marginBottom: 4 },
  cardTxt:    { fontSize: 12.5, lineHeight: 18 },
  footer:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, marginTop: 4 },
  footerTxt:  { fontSize: 11 },
});

// ══════════════════════════════════════════════════════════════════════
// SETTING ROW / GROUP / HELPERS
// ══════════════════════════════════════════════════════════════════════
const SettingRow: React.FC<{
  icon: string; iconBg: string; iconColor: string;
  title: string; subtitle: string;
  right: React.ReactNode;
  onPress?: () => void; colors: any;
  isFirst?: boolean; isLast?: boolean;
}> = ({ icon, iconBg, iconColor, title, subtitle, right, onPress, colors, isFirst, isLast }) => (
  <>
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      style={[
        rw.row, { backgroundColor: colors.surface },
        isFirst && rw.firstRow,
        isLast  && rw.lastRow,
      ]}
    >
      <View style={[rw.circle, { backgroundColor: iconBg }]}>
        <Ionicons name={icon as any} size={19} color={iconColor} />
      </View>
      <View style={rw.col}>
        <Text style={[rw.title, { color: colors.text }]}>{title}</Text>
        <Text style={[rw.sub, { color: colors.textSecondary }]} numberOfLines={1}>{subtitle}</Text>
      </View>
      {right}
    </TouchableOpacity>
    {!isLast && (
      <View style={[rw.sep, { backgroundColor: colors.border, marginLeft: 14 + 44 + 12 }]} />
    )}
  </>
);
const rw = StyleSheet.create({
  row:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 13 },
  firstRow: { borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  lastRow:  { borderBottomLeftRadius: 18, borderBottomRightRadius: 18 },
  circle:   { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  col:      { flex: 1, marginLeft: 12 },
  title:    { fontSize: 14, fontWeight: '700' },
  sub:      { fontSize: 12, marginTop: 2 },
  sep:      { height: StyleSheet.hairlineWidth },
});

const Chevron: React.FC<{ color: string; bg: string }> = ({ color, bg }) => (
  <View style={[ch.c, { backgroundColor: bg }]}>
    <Ionicons name="chevron-forward" size={13} color={color} />
  </View>
);
const ch = StyleSheet.create({
  c: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});

const SecLabel: React.FC<{ label: string; colors: any }> = ({ label, colors }) => (
  <Text style={[sl.t, { color: colors.textTertiary }]}>{label}</Text>
);
const sl = StyleSheet.create({
  t: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3, marginBottom: 6, marginTop: 14, marginLeft: 6 },
});

const SettingGroup: React.FC<{ children: React.ReactNode; colors: any }> = ({ children, colors }) => (
  <View style={{
    backgroundColor: colors.surface, borderRadius: 18, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  }}>
    {children}
  </View>
);

// ══════════════════════════════════════════════════════════════════════
// ADMIN AVATAR
// ══════════════════════════════════════════════════════════════════════
const AdminAvatar: React.FC<{
  url: string | null; initials: string; size: number; borderColor: string;
}> = ({ url, initials, size, borderColor }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [url]);

  if (url && !failed) {
    return (
      <Image
        key={url}
        source={{ uri: url }}
        style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor }}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <View style={{
      width: size, height: size, borderRadius: size / 2,
      backgroundColor: 'rgba(255,255,255,0.22)',
      borderWidth: 3, borderColor,
      alignItems: 'center', justifyContent: 'center',
    }}>
      <Text style={{ color: '#FFF', fontSize: size * 0.3, fontWeight: '800' }}>{initials}</Text>
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════════
export const AdminSettingsScreen: React.FC<{ navigation?: any }> = ({ navigation }) => {
  const { colors, theme, toggleTheme } = useTheme() as any;
  const { user, logout }               = useAuth() as any;

  // ── Stats ──────────────────────────────────────────────────────────
  const [totalUsers,   setTotalUsers]   = useState(0);
  const [totalDoctors, setTotalDoctors] = useState(0);
  const [pendingAppts, setPendingAppts] = useState(0);
  const [unreadCount,  setUnreadCount]  = useState(0);

  // ── Profile ─────────────────────────────────────────────────────────
  const [photoURL,     setPhotoURL]     = useState<string | null>(null);
  const [displayName,  setDisplayName]  = useState<string>(user?.fullName ?? 'Admin');
  const [uploading,    setUploading]    = useState(false);

  // ── System toggles ──────────────────────────────────────────────────
  const [notifOn,          setNotifOn]          = useState(true);
  const [maintenanceMode,  setMaintenanceMode]  = useState(false);
  const [allowNewDoctors,  setAllowNewDoctors]  = useState(true);
  const [allowNewPatients, setAllowNewPatients] = useState(true);

  // ── Modals ──────────────────────────────────────────────────────────
  const [nameModal,    setNameModal]    = useState(false);
  const [aboutModal,   setAboutModal]   = useState(false);

  // ── Animations ──────────────────────────────────────────────────────
  const fadeAnim   = useRef(new Animated.Value(0)).current;
  const slideAnim  = useRef(new Animated.Value(24)).current;
  const hScale     = useRef(new Animated.Value(0.97)).current;
  const photoScale = useRef(new Animated.Value(1)).current;
  const pulseA     = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
      Animated.spring(hScale,    { toValue: 1, tension: 60, friction: 9,  useNativeDriver: true }),
    ]).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseA, { toValue: 1.6, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseA, { toValue: 1,   duration: 900, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  // ── Load admin profile ───────────────────────────────────────────────
  useEffect(() => {
    if (!user?.uid) return;
    return onSnapshot(doc(db, 'users', user.uid), snap => {
      if (!snap.exists()) return;
      const d = snap.data() as any;
      if (d.photoURL)           setPhotoURL(d.photoURL);
      if (d.fullName)           setDisplayName(d.fullName);
      if (d.notifOn    != null) setNotifOn(d.notifOn);
    });
  }, [user?.uid]);

  // ── Load system config ───────────────────────────────────────────────
  useEffect(() => {
    return onSnapshot(doc(db, 'config', 'system'), snap => {
      if (!snap.exists()) return;
      const d = snap.data() as any;
      if (d.maintenanceMode   != null) setMaintenanceMode(d.maintenanceMode);
      if (d.allowNewDoctors   != null) setAllowNewDoctors(d.allowNewDoctors);
      if (d.allowNewPatients  != null) setAllowNewPatients(d.allowNewPatients);
    });
  }, []);

  // ── Live stats ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!user?.uid) return;
    const subs: (() => void)[] = [];

    subs.push(onSnapshot(collection(db, 'users'), snap => {
      let docs = 0;
      snap.forEach(d => { if ((d.data() as any).role === 'doctor') docs++; });
      setTotalUsers(snap.size);
      setTotalDoctors(docs);
    }));

    subs.push(onSnapshot(
      query(collection(db, 'appointments'), where('status', '==', 'pending')),
      snap => setPendingAppts(snap.size)
    ));

    subs.push(onSnapshot(
      query(collection(db, 'notifications'),
        where('userId', '==', user.uid), where('read', '==', false)),
      snap => setUnreadCount(snap.size)
    ));

    return () => subs.forEach(u => u());
  }, [user?.uid]);

  // ── Save helpers ─────────────────────────────────────────────────────
  const saveProfile = useCallback(async (fields: Record<string, any>) => {
    if (!user?.uid) return;
    try { await setDoc(doc(db, 'users', user.uid), fields, { merge: true }); }
    catch { Alert.alert('Error', 'Changes could not be saved.'); }
  }, [user?.uid]);

  const saveSystem = useCallback(async (fields: Record<string, any>) => {
    try { await setDoc(doc(db, 'config', 'system'), fields, { merge: true }); }
    catch { Alert.alert('Error', 'System config could not be updated.'); }
  }, []);

  const handleSaveName = async (name: string) => {
    setDisplayName(name);
    await saveProfile({ fullName: name });
  };

  const handleNotif = async (v: boolean) => {
    setNotifOn(v);
    await saveProfile({ notifOn: v });
  };

  const handleMaintenance = (v: boolean) => {
    if (v) {
      Alert.alert(
        '⚠️ Enable Maintenance Mode?',
        'The app will be inaccessible to all patients and doctors until you disable this.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Enable', style: 'destructive',
            onPress: async () => {
              setMaintenanceMode(true);
              await saveSystem({ maintenanceMode: true });
            },
          },
        ]
      );
    } else {
      setMaintenanceMode(false);
      saveSystem({ maintenanceMode: false });
    }
  };

  const handleAllowDoctors = async (v: boolean) => {
    setAllowNewDoctors(v);
    await saveSystem({ allowNewDoctors: v });
  };

  const handleAllowPatients = async (v: boolean) => {
    setAllowNewPatients(v);
    await saveSystem({ allowNewPatients: v });
  };

  // ── Photo upload ──────────────────────────────────────────────────────
  const handlePickPhoto = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please allow photo library access from Settings.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: true,
        aspect: [1, 1], quality: 0.8, base64: true,
      });
      if (result.canceled || !result.assets?.length) return;
      const b64 = result.assets[0].base64;
      if (!b64) { Alert.alert('Error', 'Could not read image.'); return; }

      Animated.sequence([
        Animated.spring(photoScale, { toValue: 0.88, useNativeDriver: true, speed: 60 }),
        Animated.spring(photoScale, { toValue: 1,    useNativeDriver: true, speed: 20 }),
      ]).start();

      setUploading(true);
      const url = await uploadToImgBB(b64);
      setPhotoURL(url);
      await saveProfile({ photoURL: url });
      setUploading(false);
    } catch (e: any) {
      setUploading(false);
      Alert.alert('Upload Failed', e.message ?? 'Something went wrong.');
    }
  };

  // ── Logout ────────────────────────────────────────────────────────────
  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout', style: 'destructive',
        onPress: async () => {
          try { await logout(); }
          catch { Alert.alert('Error', 'Logout failed.'); }
        },
      },
    ]);
  };

  const initials = (displayName || 'A')
    .split(' ').map((w: string) => w[0] ?? '').slice(0, 2).join('').toUpperCase();

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>

      {/* ════ GRADIENT HEADER ════ */}
      <Animated.View style={{ transform: [{ scale: hScale }] }}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark ?? colors.primary + 'CC']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={[S.glow, { top: -70, right: -40 }]}      pointerEvents="none" />
          <View style={[S.glow, { bottom: -50, left: -30, opacity: 0.04 }]} pointerEvents="none" />

          {/* Row 1 — back + title */}
          <View style={S.hRow}>
            <BackButton navigation={navigation} />
            <View style={{ flex: 1 }}>
              <Text style={S.hTitle}>Admin Settings</Text>
              <Text style={S.hSub}>System & account configuration</Text>
            </View>
            {/* Live dot */}
            <View style={S.liveBadge}>
              <Animated.View style={[S.liveDot, { transform: [{ scale: pulseA }] }]} />
              <Text style={S.liveTxt}>LIVE</Text>
            </View>
          </View>

          {/* Profile card */}
          <View style={S.profileCard}>
            <Animated.View style={{ transform: [{ scale: photoScale }] }}>
              <TouchableOpacity
                onPress={handlePickPhoto}
                activeOpacity={0.82}
                disabled={uploading}
                style={{ position: 'relative' }}
              >
                <AdminAvatar
                  url={photoURL} initials={initials}
                  size={70} borderColor="rgba(255,255,255,0.5)"
                />
                <View style={S.camBadge}>
                  {uploading
                    ? <ActivityIndicator size="small" color="#FFF" />
                    : <Ionicons name="camera" size={12} color="#FFF" />}
                </View>
              </TouchableOpacity>
            </Animated.View>

            <View style={S.profileInfo}>
              <View style={S.nameRow}>
                <Text style={S.pName} numberOfLines={1}>{displayName}</Text>
                <TouchableOpacity
                  onPress={() => setNameModal(true)}
                  style={S.pencil}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="pencil" size={11} color="#FFF" />
                </TouchableOpacity>
              </View>
              <Text style={S.pEmail} numberOfLines={1}>{user?.email}</Text>
              <View style={S.badgeRow}>
                {/* Admin shield badge */}
                <View style={S.adminBadge}>
                  <Ionicons name="shield-checkmark" size={10} color="#FFF" />
                  <Text style={S.adminTxt}>Super Admin</Text>
                </View>
                {/* Maintenance badge */}
                <View style={[S.statusBadge, { backgroundColor: maintenanceMode ? '#EF4444' : '#10B981' }]}>
                  <View style={S.dot} />
                  <Text style={S.statusTxt}>{maintenanceMode ? 'Maintenance' : 'System OK'}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Stats strip */}
          <View style={S.statsStrip}>
            {[
              { icon: 'people',       val: totalUsers,   lbl: 'Users'   },
              { icon: 'medkit',       val: totalDoctors, lbl: 'Doctors' },
              { icon: 'time-outline', val: pendingAppts, lbl: 'Pending' },
              { icon: 'notifications',val: unreadCount,  lbl: 'Alerts'  },
            ].map((s, i) => (
              <React.Fragment key={i}>
                <View style={S.statItem}>
                  <Ionicons name={s.icon as any} size={13} color="rgba(255,255,255,0.8)" />
                  <Text style={S.statVal}>{s.val}</Text>
                  <Text style={S.statLbl}>{s.lbl}</Text>
                </View>
                {i < 3 && <View style={S.statDiv} />}
              </React.Fragment>
            ))}
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ════ BODY ════ */}
      <Animated.View style={[S.body, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
        <ScrollView
          contentContainerStyle={[S.scroll, { paddingBottom: TAB_H + 24 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >

          {/* ── PROFILE ── */}
          <SecLabel label="PROFILE" colors={colors} />
          <SettingGroup colors={colors}>
            <SettingRow
              icon="person" iconBg={colors.primary + '18'} iconColor={colors.primary}
              title="Display Name" subtitle={displayName}
              colors={colors} isFirst isLast
              onPress={() => setNameModal(true)}
              right={<Chevron color={colors.primary} bg={colors.primary + '14'} />}
            />
          </SettingGroup>

          {/* ── APPEARANCE ── */}
          <SecLabel label="APPEARANCE" colors={colors} />
          <SettingGroup colors={colors}>
            <SettingRow
              icon={theme === 'dark' ? 'moon' : 'sunny'}
              iconBg="#6366F118" iconColor="#6366F1"
              title="Dark Mode"
              subtitle={theme === 'dark' ? 'Dark theme active' : 'Light theme active'}
              colors={colors} isFirst isLast
              right={
                <Switch
                  value={theme === 'dark'} onValueChange={toggleTheme}
                  thumbColor="#FFF" trackColor={{ false: colors.border, true: '#6366F1' }}
                />
              }
            />
          </SettingGroup>

          {/* ── NOTIFICATIONS ── */}
          <SecLabel label="NOTIFICATIONS" colors={colors} />
          <SettingGroup colors={colors}>
            <SettingRow
              icon="notifications" iconBg="#F59E0B18" iconColor="#F59E0B"
              title="Admin Alerts"
              subtitle={notifOn ? 'Receive system & activity alerts' : 'All notifications silenced'}
              colors={colors} isFirst isLast
              right={
                <Switch
                  value={notifOn} onValueChange={handleNotif}
                  thumbColor="#FFF" trackColor={{ false: colors.border, true: '#F59E0B' }}
                />
              }
            />
          </SettingGroup>

          {/* ── SYSTEM CONTROL ── */}
          <SecLabel label="SYSTEM CONTROL" colors={colors} />
          <SettingGroup colors={colors}>
            <SettingRow
              icon="construct"
              iconBg={maintenanceMode ? '#EF444418' : '#8B5CF618'}
              iconColor={maintenanceMode ? '#EF4444' : '#8B5CF6'}
              title="Maintenance Mode"
              subtitle={maintenanceMode
                ? '⚠️ App is offline for all users'
                : 'App is running normally'}
              colors={colors} isFirst
              right={
                <Switch
                  value={maintenanceMode} onValueChange={handleMaintenance}
                  thumbColor="#FFF" trackColor={{ false: colors.border, true: '#EF4444' }}
                />
              }
            />
            <SettingRow
              icon="medkit"
              iconBg={allowNewDoctors ? '#10B98118' : '#EF444418'}
              iconColor={allowNewDoctors ? '#10B981' : '#EF4444'}
              title="Doctor Registrations"
              subtitle={allowNewDoctors ? 'New doctor accounts allowed' : 'Doctor sign-ups blocked'}
              colors={colors}
              right={
                <Switch
                  value={allowNewDoctors} onValueChange={handleAllowDoctors}
                  thumbColor="#FFF" trackColor={{ false: colors.border, true: '#10B981' }}
                />
              }
            />
            <SettingRow
              icon="person-add"
              iconBg={allowNewPatients ? '#06B6D418' : '#EF444418'}
              iconColor={allowNewPatients ? '#06B6D4' : '#EF4444'}
              title="Patient Registrations"
              subtitle={allowNewPatients ? 'New patient accounts allowed' : 'Patient sign-ups blocked'}
              colors={colors} isLast
              right={
                <Switch
                  value={allowNewPatients} onValueChange={handleAllowPatients}
                  thumbColor="#FFF" trackColor={{ false: colors.border, true: '#06B6D4' }}
                />
              }
            />
          </SettingGroup>

          {/* ── QUICK NAVIGATION ── */}
          <SecLabel label="QUICK NAVIGATION" colors={colors} />
          <SettingGroup colors={colors}>
            <SettingRow
              icon="people" iconBg="#6366F118" iconColor="#6366F1"
              title="Manage Users" subtitle="View & control all user accounts"
              colors={colors} isFirst
              onPress={() => navigation?.navigate('ManageUsers')}
              right={<Chevron color="#6366F1" bg="#6366F114" />}
            />
            <SettingRow
              icon="medkit" iconBg="#10B98118" iconColor="#10B981"
              title="Manage Doctors" subtitle="Approve, suspend & verify doctors"
              colors={colors}
              onPress={() => navigation?.navigate('ManageDoctors')}
              right={<Chevron color="#10B981" bg="#10B98114" />}
            />
            <SettingRow
              icon="calendar" iconBg="#06B6D418" iconColor="#06B6D4"
              title="All Appointments" subtitle="View & manage appointment records"
              colors={colors}
              onPress={() => navigation?.navigate('AllAppointments')}
              right={<Chevron color="#06B6D4" bg="#06B6D414" />}
            />
            <SettingRow
              icon="bar-chart" iconBg="#F59E0B18" iconColor="#F59E0B"
              title="Analytics" subtitle="Revenue, growth & trends"
              colors={colors} isLast
              onPress={() => navigation?.navigate('Analytics')}
              right={<Chevron color="#F59E0B" bg="#F59E0B14" />}
            />
          </SettingGroup>

          {/* ── ABOUT ── */}
          <SecLabel label="ABOUT" colors={colors} />
          <SettingGroup colors={colors}>
            <SettingRow
              icon="information-circle" iconBg="#06B6D418" iconColor="#06B6D4"
              title="About ShifaConnect" subtitle="Version 1.0.0 · Healthcare Platform"
              colors={colors} isFirst isLast
              onPress={() => setAboutModal(true)}
              right={<Chevron color="#06B6D4" bg="#06B6D414" />}
            />
          </SettingGroup>

          {/* ── LOGOUT ── */}
          <SecLabel label="ACCOUNT" colors={colors} />
          <TouchableOpacity
            onPress={handleLogout}
            activeOpacity={0.75}
            style={[S.logoutCard, { backgroundColor: colors.surface }]}
          >
            <View style={S.logoutCircle}>
              <Ionicons name="log-out-outline" size={20} color="#EF4444" />
            </View>
            <Text style={S.logoutTxt}>Logout</Text>
            <View style={S.logoutChev}>
              <Ionicons name="chevron-forward" size={13} color="#EF4444" />
            </View>
          </TouchableOpacity>

        </ScrollView>
      </Animated.View>

      {/* ── DIALOGS ── */}
      <EditDialog
        visible={nameModal} title="Edit Admin Name"
        icon="person" iconColor={colors.primary}
        placeholder="Enter your full name" value={displayName}
        onClose={() => setNameModal(false)} onSave={handleSaveName} colors={colors}
      />
      <AboutModal
        visible={aboutModal} onClose={() => setAboutModal(false)}
        colors={colors} primary={colors.primary}
      />
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════════════════════════
const S = StyleSheet.create({
  root:         { flex: 1 },
  hdr:          { paddingTop: STATUS_H + 10, paddingHorizontal: PAD, paddingBottom: 18, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.22, shadowRadius: 20, elevation: 14 },
  glow:         { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.07)' },
  hRow:         { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  hTitle:       { color: '#FFF', fontSize: 20, fontWeight: '800' },
  hSub:         { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 },
  liveBadge:    { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20, gap: 4 },
  liveDot:      { width: 7, height: 7, borderRadius: 4, backgroundColor: '#4ADE80' },
  liveTxt:      { color: '#FFF', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  profileCard:  { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  camBadge:     { position: 'absolute', bottom: 0, right: 0, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)', borderWidth: 2, borderColor: '#FFF', alignItems: 'center', justifyContent: 'center' },
  profileInfo:  { flex: 1 },
  nameRow:      { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pName:        { color: '#FFF', fontSize: 17, fontWeight: '800', flex: 1 },
  pencil:       { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  pEmail:       { color: 'rgba(255,255,255,0.72)', fontSize: 12, marginTop: 3 },
  badgeRow:     { flexDirection: 'row', gap: 7, marginTop: 8 },
  adminBadge:   { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20 },
  adminTxt:     { color: '#FFF', fontSize: 11, fontWeight: '700' },
  statusBadge:  { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20 },
  dot:          { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.85)' },
  statusTxt:    { color: '#FFF', fontSize: 11, fontWeight: '700' },
  statsStrip:   { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 6 },
  statItem:     { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  statVal:      { color: '#FFF', fontSize: 15, fontWeight: '800' },
  statLbl:      { color: 'rgba(255,255,255,0.75)', fontSize: 10 },
  statDiv:      { width: StyleSheet.hairlineWidth, height: 22, backgroundColor: 'rgba(255,255,255,0.3)' },
  body:         { flex: 1 },
  scroll:       { paddingHorizontal: PAD, paddingTop: 8 },
  logoutCard:   { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 13, borderRadius: 18, gap: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2 },
  logoutCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#EF444416', alignItems: 'center', justifyContent: 'center' },
  logoutTxt:    { flex: 1, fontSize: 14, fontWeight: '700', color: '#EF4444' },
  logoutChev:   { width: 28, height: 28, borderRadius: 14, backgroundColor: '#EF444412', alignItems: 'center', justifyContent: 'center' },
});
