// src/screens/doctor/DoctorSettingsScreen.tsx
import React, {
  useState, useEffect, useRef, useCallback,
} from 'react';
import {
  View, Text, StyleSheet, Switch, TouchableOpacity,
  Alert, Animated, Easing, Platform, StatusBar,
  ScrollView, Modal, TextInput, Image,
  ActivityIndicator, KeyboardAvoidingView,
} from 'react-native';
import { Ionicons }         from '@expo/vector-icons';
import { LinearGradient }   from 'expo-linear-gradient';
import * as ImagePicker     from 'expo-image-picker';
import { useTheme }         from '../../context/ThemeContext';
import { useAuth }          from '../../context/AuthContext';
import { GlassmorphicCard } from '../../components/GlassmorphicCard';
import { db }               from '../../firebase/config';
import {
  collection, query, where,
  onSnapshot, doc, setDoc, getDoc,
} from 'firebase/firestore';

// ── ImgBB ──────────────────────────────────────────
const IMGBB_KEY = 'e7c0f9b29f8e6158c3ea1a12f12300e5';

const uploadToImgBB = async (base64: string): Promise<string> => {
  const form = new FormData();
  form.append('key', IMGBB_KEY);
  form.append('image', base64);
  const res  = await fetch('https://api.imgbb.com/1/upload', {
    method: 'POST',
    body: form,
  });
  const json = await res.json();
  if (!json.success) throw new Error(json.error?.message ?? 'Image upload failed');
  // ✅ Use display_url — direct image URL, no HTML wrapper page
  return json.data.display_url as string;
};

// ── Layout ─────────────────────────────────────────
const PAD      = 16;
const STATUS_H = Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 50;
const TAB_H    = Platform.OS === 'ios' ? 90 : 70;

// ══════════════════════════════════════════════════
// BACK BUTTON
// ══════════════════════════════════════════════════
const BackButton: React.FC<{ navigation: any }> = ({ navigation }) => {
  const sc = useRef(new Animated.Value(1)).current;
  if (!navigation?.canGoBack?.()) return null;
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
// EDIT DIALOG
// ══════════════════════════════════════════════════
const EditDialog: React.FC<{
  visible:       boolean;
  title:         string;
  icon:          string;
  iconColor:     string;
  placeholder:   string;
  value:         string;
  keyboardType?: any;
  prefix?:       string;
  onClose:       () => void;
  onSave:        (val: string) => void;
  colors:        any;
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
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={ed.overlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={onClose}
          />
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
                : null
              }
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
  overlay:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.52)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26 },
  card:      { width: '100%', borderRadius: 26, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.28, shadowRadius: 22, elevation: 22 },
  hdr:       { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  iconCircle:{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  title:     { flex: 1, fontSize: 16, fontWeight: '800' },
  xBtn:      { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  divider:   { height: StyleSheet.hairlineWidth, marginBottom: 14 },
  inputBox:  { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 12, marginBottom: 16 },
  prefix:    { fontSize: 15, fontWeight: '700' },
  input:     { flex: 1, fontSize: 15, fontWeight: '600', padding: 0 },
  btnRow:    { flexDirection: 'row', gap: 10 },
  btnCancel: { flex: 1, paddingVertical: 13, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnSave:   { flex: 2, flexDirection: 'row', gap: 6, paddingVertical: 13, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnTxt:    { fontSize: 14, fontWeight: '700' },
});

// ══════════════════════════════════════════════════
// ABOUT MODAL — professional, no FYP / no Firebase
// ══════════════════════════════════════════════════
const ABOUT_POINTS = [
  {
    icon:  'heart-circle',
    color: '#EF4444',
    title: 'Our Mission',
    text:  'ShifaConnect bridges the gap between patients and qualified medical professionals, making quality healthcare accessible, efficient, and transparent across Pakistan.',
  },
  {
    icon:  'calendar',
    color: '#10B981',
    title: 'Smart Scheduling',
    text:  'Patients can discover doctors, view real-time availability, and book confirmed appointments in under a minute — no phone calls, no waiting.',
  },
  {
    icon:  'people',
    color: '#6366F1',
    title: 'Doctor Network',
    text:  'A growing network of verified, credentialed doctors across multiple specialisations, each with a detailed profile, ratings, and transparent consultation fees.',
  },
  {
    icon:  'medical',
    color: '#F59E0B',
    title: 'Health Records',
    text:  'Patients maintain a personal medical timeline — symptoms, visit history, and doctor notes — all in one secure, organised place.',
  },
  {
    icon:  'notifications',
    color: '#06B6D4',
    title: 'Live Notifications',
    text:  'Instant push alerts keep both doctors and patients informed — from new booking requests and confirmations to reminders and cancellations.',
  },
  {
    icon:  'shield-checkmark',
    color: '#8B5CF6',
    title: 'Privacy & Security',
    text:  'All personal health data is encrypted in transit and at rest. User authentication is multi-layered, ensuring only authorised access at every level.',
  },
  {
    icon:  'phone-portrait',
    color: '#0EA5E9',
    title: 'Cross-Platform',
    text:  'Built natively for both iOS and Android using React Native, ShifaConnect delivers a consistent, high-performance experience on every device.',
  },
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
          {/* Header */}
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

          {/* Version pill */}
          <View style={[am.versionRow, { backgroundColor: colors.surface }]}>
            <View style={[am.vPill, { backgroundColor: primary + '14' }]}>
              <Ionicons name="layers" size={13} color={primary} />
              <Text style={[am.vTxt, { color: primary }]}>Version 1.0.0</Text>
            </View>
            <View style={[am.vPill, { backgroundColor: '#10B98114' }]}>
              <Ionicons name="checkmark-circle" size={13} color="#10B981" />
              <Text style={[am.vTxt, { color: '#10B981' }]}>iOS & Android</Text>
            </View>
            <View style={[am.vPill, { backgroundColor: '#6366F114' }]}>
              <Ionicons name="globe" size={13} color="#6366F1" />
              <Text style={[am.vTxt, { color: '#6366F1' }]}>Pakistan</Text>
            </View>
          </View>

          <ScrollView contentContainerStyle={am.list} showsVerticalScrollIndicator={false}>
            {ABOUT_POINTS.map((p, i) => (
              <View key={i} style={[am.card, { backgroundColor: colors.surface }]}>
                <View style={[am.cardIcon, { backgroundColor: p.color + '14' }]}>
                  <Ionicons name={p.icon as any} size={20} color={p.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[am.cardTitle, { color: colors.text }]}>{p.title}</Text>
                  <Text style={[am.cardTxt, { color: colors.textSecondary }]}>{p.text}</Text>
                </View>
              </View>
            ))}

            {/* Footer */}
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

// ══════════════════════════════════════════════════
// SETTING ROW
// ══════════════════════════════════════════════════
const SettingRow: React.FC<{
  icon: string; iconBg: string; iconColor: string;
  title: string; subtitle: string;
  right: React.ReactNode;
  onPress?: () => void;
  colors: any;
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
const ch = StyleSheet.create({ c: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' } });

const SecLabel: React.FC<{ label: string; colors: any }> = ({ label, colors }) => (
  <Text style={[sl.t, { color: colors.textTertiary }]}>{label}</Text>
);
const sl = StyleSheet.create({ t: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3, marginBottom: 6, marginTop: 14, marginLeft: 6 } });

const SettingGroup: React.FC<{ children: React.ReactNode; colors: any }> = ({ children, colors }) => (
  <View style={{
    backgroundColor: colors.surface, borderRadius: 18, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  }}>
    {children}
  </View>
);

// ══════════════════════════════════════════════════
// AVATAR — handles load error, shows initials fallback
// ══════════════════════════════════════════════════
const DoctorAvatar: React.FC<{
  url: string | null; initials: string; size: number; borderColor: string;
}> = ({ url, initials, size, borderColor }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => { setFailed(false); }, [url]); // reset on new URL

  if (url && !failed) {
    return (
      <Image
        key={url}                         // ✅ Forces re-mount on URL change
        source={{ uri: url }}
        style={{
          width: size, height: size, borderRadius: size / 2,
          borderWidth: 3, borderColor,
        }}
        resizeMode="cover"
        onError={() => setFailed(true)}   // ✅ Falls back to initials if broken
      />
    );
  }

  return (
    <View style={{
      width: size, height: size, borderRadius: size / 2,
      backgroundColor: 'rgba(255,255,255,0.2)',
      borderWidth: 3, borderColor,
      alignItems: 'center', justifyContent: 'center',
    }}>
      <Text style={{ color: '#FFF', fontSize: size * 0.3, fontWeight: '800' }}>
        {initials}
      </Text>
    </View>
  );
};

// ══════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════
export const DoctorSettingsScreen: React.FC<{ navigation?: any }> = ({ navigation }) => {
  const { colors, theme, toggleTheme } = useTheme() as any;
  const { user, logout }               = useAuth() as any;

  const [unreadCount,  setUnreadCount]  = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [photoURL,     setPhotoURL]     = useState<string | null>(null);
  const [displayName,  setDisplayName]  = useState<string>(user?.fullName ?? 'Doctor');
  const [fee,          setFee]          = useState('500');
  const [available,    setAvailable]    = useState(true);
  const [notifOn,      setNotifOn]      = useState(true);
  const [uploading,    setUploading]    = useState(false);
  const [nameModal,    setNameModal]    = useState(false);
  const [feeModal,     setFeeModal]     = useState(false);
  const [aboutModal,   setAboutModal]   = useState(false);

  const fadeAnim   = useRef(new Animated.Value(0)).current;
  const slideAnim  = useRef(new Animated.Value(24)).current;
  const hScale     = useRef(new Animated.Value(0.97)).current;
  const photoScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
      Animated.spring(hScale,    { toValue: 1, tension: 60, friction: 9,  useNativeDriver: true }),
    ]).start();
  }, []);

  // Load profile + live updates
  useEffect(() => {
    if (!user?.uid) return;
    const unsub = onSnapshot(doc(db, 'users', user.uid), snap => {
      if (!snap.exists()) return;
      const d = snap.data() as any;
      if (d.photoURL)           setPhotoURL(d.photoURL);
      if (d.fullName)           setDisplayName(d.fullName);
      if (d.defaultFee != null) setFee(String(d.defaultFee));
      if (d.available  != null) setAvailable(d.available);
      if (d.notifOn    != null) setNotifOn(d.notifOn);
    });
    return unsub;
  }, [user?.uid]);

  // Notification + pending counts
  useEffect(() => {
    if (!user?.uid) return;
    const u1 = onSnapshot(
      query(collection(db, 'notifications'),
        where('userId', '==', user.uid), where('read', '==', false)),
      s => setUnreadCount(s.size)
    );
    const u2 = onSnapshot(
      query(collection(db, 'appointments'),
        where('doctorId', '==', user.uid), where('status', '==', 'pending')),
      s => setPendingCount(s.size)
    );
    return () => { u1(); u2(); };
  }, [user?.uid]);

  const save = useCallback(async (fields: Record<string, any>) => {
    if (!user?.uid) return;
    try { await setDoc(doc(db, 'users', user.uid), fields, { merge: true }); }
    catch (e) { console.error(e); Alert.alert('Error', 'Changes could not be saved.'); }
  }, [user?.uid]);

  const handleSaveName = async (name: string) => {
    setDisplayName(name);
    await save({ fullName: name });
  };

  const handleSaveFee = async (val: string) => {
    const n = parseInt(val, 10);
    if (isNaN(n) || n <= 0) { Alert.alert('Invalid', 'Please enter a valid consultation fee.'); return; }
    setFee(String(n));
    await save({ defaultFee: n });
  };

  const handleAvailability = async (v: boolean) => { setAvailable(v); await save({ available: v }); };
  const handleNotif        = async (v: boolean) => { setNotifOn(v);   await save({ notifOn: v }); };

  // ── Photo Upload via ImgBB ─────────────────────
  const handlePickPhoto = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please allow photo library access from device Settings.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (result.canceled || !result.assets?.length) return;

      const b64 = result.assets[0].base64;
      if (!b64) { Alert.alert('Error', 'Could not read image. Please try again.'); return; }

      Animated.sequence([
        Animated.spring(photoScale, { toValue: 0.88, useNativeDriver: true, speed: 60 }),
        Animated.spring(photoScale, { toValue: 1,    useNativeDriver: true, speed: 20 }),
      ]).start();

      setUploading(true);

      const url = await uploadToImgBB(b64);

      // ✅ Set local state immediately so UI updates without waiting for Firestore
      setPhotoURL(url);
      await save({ photoURL: url });
      setUploading(false);

    } catch (e: any) {
      setUploading(false);
      console.error('Upload error:', e);
      Alert.alert('Upload Failed', e.message ?? 'Something went wrong. Please try again.');
    }
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout', style: 'destructive',
        onPress: async () => {
          try { await logout(); }
          catch { Alert.alert('Error', 'Logout failed. Please try again.'); }
        },
      },
    ]);
  };

  const initials = (displayName || 'D')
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
          <View style={[S.glow, { top: -70, right: -40 }]}   pointerEvents="none" />
          <View style={[S.glow, { bottom: -50, left: -30, opacity: 0.04 }]} pointerEvents="none" />

          <View style={S.hRow}>
            <BackButton navigation={navigation} />
            <View style={{ flex: 1 }}>
              <Text style={S.hTitle}>Settings</Text>
              <Text style={S.hSub}>Account & preferences</Text>
            </View>
          </View>

          <View style={S.profileCard}>
            <Animated.View style={{ transform: [{ scale: photoScale }] }}>
              <TouchableOpacity
                onPress={handlePickPhoto}
                activeOpacity={0.82}
                disabled={uploading}
                style={{ position: 'relative' }}
              >
                {/* ✅ DoctorAvatar handles display_url correctly */}
                <DoctorAvatar
                  url={photoURL}
                  initials={initials}
                  size={70}
                  borderColor="rgba(255,255,255,0.5)"
                />
                <View style={S.camBadge}>
                  {uploading
                    ? <ActivityIndicator size="small" color="#FFF" />
                    : <Ionicons name="camera" size={12} color="#FFF" />
                  }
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
                <View style={S.roleBadge}>
                  <Ionicons name="medical" size={10} color="#FFF" />
                  <Text style={S.roleTxt}>Doctor</Text>
                </View>
                <View style={[S.availBadge, { backgroundColor: available ? '#10B981' : '#EF4444' }]}>
                  <View style={S.dot} />
                  <Text style={S.availTxt}>{available ? 'Available' : 'Offline'}</Text>
                </View>
              </View>
            </View>
          </View>

          <View style={S.statsStrip}>
            {[
              { icon: 'notifications', val: unreadCount,  lbl: 'Unread'  },
              { icon: 'time-outline',  val: pendingCount, lbl: 'Pending' },
            ].map((s, i) => (
              <React.Fragment key={i}>
                <View style={S.statItem}>
                  <Ionicons name={s.icon as any} size={14} color="rgba(255,255,255,0.8)" />
                  <Text style={S.statVal}>{s.val}</Text>
                  <Text style={S.statLbl}>{s.lbl}</Text>
                </View>
                {i === 0 && <View style={S.statDiv} />}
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
          <SecLabel label="PROFILE" colors={colors} />
          <SettingGroup colors={colors}>
            <SettingRow
              icon="person" iconBg={colors.primary + '18'} iconColor={colors.primary}
              title="Display Name" subtitle={displayName}
              colors={colors} isFirst onPress={() => setNameModal(true)}
              right={<Chevron color={colors.primary} bg={colors.primary + '14'} />}
            />
            <SettingRow
              icon="cash" iconBg={'#10B981' + '18'} iconColor="#10B981"
              title="Consultation Fee" subtitle={`Rs. ${fee} per visit`}
              colors={colors} isLast onPress={() => setFeeModal(true)}
              right={<Chevron color="#10B981" bg={'#10B98114'} />}
            />
          </SettingGroup>

          <SecLabel label="PREFERENCES" colors={colors} />
          <SettingGroup colors={colors}>
            <SettingRow
              icon={theme === 'dark' ? 'moon' : 'sunny'}
              iconBg={'#6366F1' + '18'} iconColor="#6366F1"
              title="Dark Mode"
              subtitle={theme === 'dark' ? 'Dark theme active' : 'Light theme active'}
              colors={colors} isFirst
              right={
                <Switch value={theme === 'dark'} onValueChange={toggleTheme}
                  thumbColor="#FFF" trackColor={{ false: colors.border, true: '#6366F1' }} />
              }
            />
            <SettingRow
              icon={available ? 'checkmark-circle' : 'close-circle'}
              iconBg={(available ? '#10B981' : '#EF4444') + '18'}
              iconColor={available ? '#10B981' : '#EF4444'}
              title="Availability"
              subtitle={available ? 'Visible to patients' : 'Hidden from patient search'}
              colors={colors}
              right={
                <Switch value={available} onValueChange={handleAvailability}
                  thumbColor="#FFF" trackColor={{ false: colors.border, true: '#10B981' }} />
              }
            />
            <SettingRow
              icon="notifications" iconBg={'#F59E0B' + '18'} iconColor="#F59E0B"
              title="Notification Alerts"
              subtitle={notifOn ? 'Alerts enabled for new bookings' : 'Notifications silenced'}
              colors={colors} isLast
              right={
                <Switch value={notifOn} onValueChange={handleNotif}
                  thumbColor="#FFF" trackColor={{ false: colors.border, true: '#F59E0B' }} />
              }
            />
          </SettingGroup>

          <SecLabel label="ABOUT" colors={colors} />
          <SettingGroup colors={colors}>
            <SettingRow
              icon="information-circle"
              iconBg={'#06B6D4' + '18'} iconColor="#06B6D4"
              title="About ShifaConnect" subtitle="Version 1.0.0 · Healthcare Platform"
              colors={colors} isFirst isLast
              onPress={() => setAboutModal(true)}
              right={<Chevron color="#06B6D4" bg={'#06B6D414'} />}
            />
          </SettingGroup>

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

      <EditDialog
        visible={nameModal} title="Edit Display Name"
        icon="person" iconColor={colors.primary}
        placeholder="Enter your full name" value={displayName}
        onClose={() => setNameModal(false)} onSave={handleSaveName} colors={colors}
      />
      <EditDialog
        visible={feeModal} title="Consultation Fee"
        icon="cash" iconColor="#10B981"
        placeholder="e.g. 500" value={fee}
        keyboardType="numeric" prefix="Rs."
        onClose={() => setFeeModal(false)} onSave={handleSaveFee} colors={colors}
      />
      <AboutModal
        visible={aboutModal} onClose={() => setAboutModal(false)}
        colors={colors} primary={colors.primary}
      />
    </View>
  );
};

const S = StyleSheet.create({
  root:          { flex: 1 },
  hdr:           { paddingTop: STATUS_H + 10, paddingHorizontal: PAD, paddingBottom: 18, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.22, shadowRadius: 20, elevation: 14 },
  glow:          { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.07)' },
  hRow:          { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  hTitle:        { color: '#FFF', fontSize: 20, fontWeight: '800' },
  hSub:          { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 },
  profileCard:   { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  camBadge:      { position: 'absolute', bottom: 0, right: 0, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)', borderWidth: 2, borderColor: '#FFF', alignItems: 'center', justifyContent: 'center' },
  profileInfo:   { flex: 1 },
  nameRow:       { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pName:         { color: '#FFF', fontSize: 17, fontWeight: '800', flex: 1 },
  pencil:        { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  pEmail:        { color: 'rgba(255,255,255,0.72)', fontSize: 12, marginTop: 3 },
  badgeRow:      { flexDirection: 'row', gap: 7, marginTop: 8 },
  roleBadge:     { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20 },
  roleTxt:       { color: '#FFF', fontSize: 11, fontWeight: '700' },
  availBadge:    { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20 },
  dot:           { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.85)' },
  availTxt:      { color: '#FFF', fontSize: 11, fontWeight: '700' },
  statsStrip:    { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14 },
  statItem:      { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  statVal:       { color: '#FFF', fontSize: 16, fontWeight: '800' },
  statLbl:       { color: 'rgba(255,255,255,0.75)', fontSize: 11 },
  statDiv:       { width: StyleSheet.hairlineWidth, height: 22, backgroundColor: 'rgba(255,255,255,0.3)' },
  body:          { flex: 1 },
  scroll:        { paddingHorizontal: PAD, paddingTop: 8 },
  logoutCard:    { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 13, borderRadius: 18, gap: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2 },
  logoutCircle:  { width: 44, height: 44, borderRadius: 22, backgroundColor: '#EF444416', alignItems: 'center', justifyContent: 'center' },
  logoutTxt:     { flex: 1, fontSize: 14, fontWeight: '700', color: '#EF4444' },
  logoutChev:    { width: 28, height: 28, borderRadius: 14, backgroundColor: '#EF444412', alignItems: 'center', justifyContent: 'center' },
});
