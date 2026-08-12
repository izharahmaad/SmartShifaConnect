// src/screens/patient/EditProfileScreen.tsx
import React, {
  useState, useEffect, useRef, useCallback, useMemo,
} from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Alert, Animated, Easing, Platform, StatusBar,
  ScrollView, Modal, TextInput, Image,
  ActivityIndicator, KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../firebase/config';
import {
  doc, onSnapshot, setDoc, serverTimestamp,
} from 'firebase/firestore';

// ── ImgBB ──────────────────────────────────────────
const IMGBB_KEY = 'e7c0f9b29f8e6158c3ea1a12f12300e5';

const uploadToImgBB = async (base64: string): Promise<string> => {
  const form = new FormData();
  form.append('key', IMGBB_KEY);
  form.append('image', base64);

  const res = await fetch('https://api.imgbb.com/1/upload', {
    method: 'POST',
    body: form,
  });

  const json = await res.json();
  if (!json.success) throw new Error(json.error?.message ?? 'Image upload failed');
  return json.data.display_url as string;
};

// ── Constants ──────────────────────────────────────
const IS_IOS = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;
const PAD = 16;

// ══════════════════════════════════════════════════
// PATIENT AVATAR
// ══════════════════════════════════════════════════
const PatientAvatar: React.FC<{
  url: string | null;
  initials: string;
  size: number;
  borderColor: string;
}> = ({ url, initials, size, borderColor }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  if (url && !failed) {
    return (
      <Image
        key={url}
        source={{ uri: url }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 3,
          borderColor,
        }}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: 'rgba(255,255,255,0.20)',
        borderWidth: 3,
        borderColor,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: '#FFF',
          fontSize: size * 0.32,
          fontWeight: '900',
        }}
      >
        {initials}
      </Text>
    </View>
  );
};

// ══════════════════════════════════════════════════
// TOP SUMMARY CHIP
// ══════════════════════════════════════════════════
const MiniChip: React.FC<{
  icon: string;
  label: string;
  value: string;
}> = ({ icon, label, value }) => (
  <View style={mc.wrap}>
    <Ionicons name={icon as any} size={13} color="#FFF" />
    <View style={{ marginLeft: 6 }}>
      <Text style={mc.lbl}>{label}</Text>
      <Text style={mc.val} numberOfLines={1}>{value || '—'}</Text>
    </View>
  </View>
);

const mc = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 18,
    paddingHorizontal: 10,
    paddingVertical: 9,
    flex: 1,
    minWidth: 0,
  },
  lbl: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  val: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 1,
  },
});

// ══════════════════════════════════════════════════
// EDIT DIALOG
// ══════════════════════════════════════════════════
const EditDialog: React.FC<{
  visible: boolean;
  title: string;
  icon: string;
  iconColor: string;
  placeholder: string;
  value: string;
  keyboardType?: any;
  prefix?: string;
  multiline?: boolean;
  onClose: () => void;
  onSave: (val: string) => void;
  colors: any;
}> = ({
  visible, title, icon, iconColor, placeholder,
  value, keyboardType = 'default', prefix, multiline,
  onClose, onSave, colors,
}) => {
  const [text, setText] = useState(value);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      setText(value);
      const t = setTimeout(() => inputRef.current?.focus(), 280);
      return () => clearTimeout(t);
    }
  }, [visible, value]);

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
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={IS_IOS ? 'padding' : 'height'}>
        <View style={ed.overlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={onClose}
          />

          <View style={[ed.card, { backgroundColor: colors.surface }]}>
            <View style={ed.hdr}>
              <View style={[ed.iconCircle, { backgroundColor: `${iconColor}18` }]}>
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

            <View
              style={[
                ed.inputBox,
                {
                  borderColor: ok ? `${iconColor}60` : colors.border,
                  backgroundColor: `${iconColor}08`,
                  alignItems: multiline ? 'flex-start' : 'center',
                },
              ]}
            >
              {prefix && (
                <Text style={[ed.prefix, { color: colors.textSecondary }]}>{prefix}</Text>
              )}

              <TextInput
                ref={inputRef}
                style={[
                  ed.input,
                  {
                    color: colors.text,
                    height: multiline ? 92 : undefined,
                    textAlignVertical: multiline ? 'top' : 'center',
                  },
                ]}
                value={text}
                onChangeText={setText}
                placeholder={placeholder}
                placeholderTextColor={colors.textTertiary}
                keyboardType={keyboardType}
                returnKeyType={multiline ? 'default' : 'done'}
                multiline={multiline}
                onSubmitEditing={multiline ? undefined : handleSave}
              />

              {text.length > 0 && !multiline && (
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
                style={[
                  ed.btnSave,
                  { backgroundColor: ok ? iconColor : `${iconColor}40` },
                ]}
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
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.54)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    borderRadius: 28,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.28,
    shadowRadius: 22,
    elevation: 22,
  },
  hdr: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
  },
  xBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginBottom: 14,
  },
  inputBox: {
    flexDirection: 'row',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 12,
    marginBottom: 16,
  },
  prefix: {
    fontSize: 15,
    fontWeight: '700',
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    padding: 0,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  btnCancel: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSave: {
    flex: 2,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnTxt: {
    fontSize: 14,
    fontWeight: '700',
  },
});

// ══════════════════════════════════════════════════
// PROFILE ROW
// ══════════════════════════════════════════════════
const ProfileRow: React.FC<{
  icon: string;
  iconColor: string;
  label: string;
  value: string;
  subtitle?: string;
  onPress: () => void;
  colors: any;
  isFirst?: boolean;
  isLast?: boolean;
  locked?: boolean;
}> = ({
  icon, iconColor, label, value, subtitle,
  onPress, colors, isFirst, isLast, locked,
}) => (
  <>
    <TouchableOpacity
      onPress={locked ? undefined : onPress}
      activeOpacity={locked ? 1 : 0.8}
      style={[
        pr.row,
        { backgroundColor: colors.card ?? colors.surface },
        isFirst && pr.firstRow,
        isLast && pr.lastRow,
      ]}
    >
      <View style={[pr.iconWrap, { backgroundColor: `${iconColor}16` }]}>
        <Ionicons name={icon as any} size={18} color={iconColor} />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={[pr.label, { color: colors.textTertiary }]}>{label}</Text>
        <Text
          style={[pr.value, { color: locked ? colors.textSecondary : colors.text }]}
          numberOfLines={2}
        >
          {value || '—'}
        </Text>
        {!!subtitle && (
          <Text style={[pr.sub, { color: colors.textTertiary }]} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>

      {locked ? (
        <View style={[pr.lockBtn, { backgroundColor: colors.border }]}>
          <Ionicons name="lock-closed" size={11} color={colors.textTertiary} />
        </View>
      ) : (
        <View style={[pr.chevBtn, { backgroundColor: `${iconColor}14` }]}>
          <Ionicons name="chevron-forward" size={14} color={iconColor} />
        </View>
      )}
    </TouchableOpacity>

    {!isLast && (
      <View
        style={[
          pr.sep,
          {
            backgroundColor: colors.border,
            marginLeft: 14 + 46 + 12,
          },
        ]}
      />
    )}
  </>
);

const pr = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
  },
  firstRow: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
  },
  lastRow: {
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  label: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.65,
    marginBottom: 3,
  },
  value: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  sub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 3,
  },
  lockBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sep: {
    height: StyleSheet.hairlineWidth,
  },
});

// ══════════════════════════════════════════════════
// SECTION LABEL
// ══════════════════════════════════════════════════
const SecLabel: React.FC<{ label: string; icon: string; colors: any }> = ({ label, icon, colors }) => (
  <View style={sl.row}>
    <View style={[sl.badge, { backgroundColor: `${colors.primary}14` }]}>
      <Ionicons name={icon as any} size={12} color={colors.primary} />
    </View>
    <Text style={[sl.txt, { color: colors.textTertiary }]}>{label}</Text>
  </View>
);

const sl = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 22,
    marginBottom: 10,
    marginLeft: 2,
  },
  badge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txt: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 1.15,
  },
});

// ══════════════════════════════════════════════════
// GROUP WRAPPER
// ══════════════════════════════════════════════════
const FieldGroup: React.FC<{ children: React.ReactNode; colors: any }> = ({ children, colors }) => (
  <View
    style={{
      backgroundColor: colors.card ?? colors.surface,
      borderRadius: 22,
      overflow: 'hidden',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.05,
      shadowRadius: 10,
      elevation: 2,
    }}
  >
    {children}
  </View>
);

// ══════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════
export const EditProfileScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme() as any;
  const { user } = useAuth() as any;
  const primary = colors.primary ?? '#6366F1';
  const primaryDark = colors.primaryDark ?? primary;
  const accent = colors.accent ?? '#F59E0B';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [allergies, setAllergies] = useState('');
  const [medHistory, setMedHistory] = useState('');
  const [emergName, setEmergName] = useState('');
  const [emergPhone, setEmergPhone] = useState('');
  const [photoURL, setPhotoURL] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [activeDialog, setActiveDialog] = useState<string | null>(null);

  const fadeA = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(24)).current;
  const hScale = useRef(new Animated.Value(0.97)).current;
  const photoScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(slideA, {
        toValue: 0,
        tension: 60,
        friction: 10,
        useNativeDriver: true,
      }),
      Animated.spring(hScale, {
        toValue: 1,
        tension: 60,
        friction: 9,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeA, slideA, hScale]);

  useEffect(() => {
    if (!user?.uid) return;

    const unsub = onSnapshot(
      doc(db, 'users', user.uid),
      snap => {
        if (!snap.exists()) return;
        const d = snap.data();

        setFullName(String(d.fullName ?? d.name ?? ''));
        setEmail(String(d.email ?? user?.email ?? ''));
        setPhone(String(d.phone ?? d.phoneNumber ?? ''));
        setAge(String(d.age ?? ''));
        setGender(String(d.gender ?? ''));
        setBloodGroup(String(d.bloodGroup ?? ''));
        setCity(String(d.city ?? ''));
        setAddress(String(d.address ?? ''));
        setAllergies(String(d.allergies ?? ''));
        setMedHistory(String(d.medHistory ?? ''));
        setEmergName(String(d.emergencyContactName ?? ''));
        setEmergPhone(String(d.emergencyContactPhone ?? ''));
        setPhotoURL(d.photoURL ?? null);
      },
      err => console.warn('EditProfile listener:', err.message),
    );

    return unsub;
  }, [user?.uid, user?.email]);

  const save = useCallback(async (fields: Record<string, any>) => {
    if (!user?.uid) return;
    try {
      await setDoc(
        doc(db, 'users', user.uid),
        {
          ...fields,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not save changes.');
    }
  }, [user?.uid]);

  const handlePickPhoto = async () => {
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
    if (!b64) {
      Alert.alert('Error', 'Could not read image. Please try again.');
      return;
    }

    Animated.sequence([
      Animated.spring(photoScale, { toValue: 0.9, useNativeDriver: true, speed: 60 }),
      Animated.spring(photoScale, { toValue: 1, useNativeDriver: true, speed: 20 }),
    ]).start();

    setUploading(true);
    try {
      const url = await uploadToImgBB(b64);
      setPhotoURL(url);
      await save({ photoURL: url });
    } catch (e: any) {
      Alert.alert('Upload Failed', e?.message ?? 'Something went wrong. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const completeness = useMemo(() => {
    const fields = [
      fullName, phone, age, gender, bloodGroup,
      city, address, emergName, emergPhone,
    ];
    const filled = fields.filter(f => f.trim().length > 0);
    return Math.round((filled.length / fields.length) * 100);
  }, [fullName, phone, age, gender, bloodGroup, city, address, emergName, emergPhone]);

  const initials = (fullName || user?.email || 'P')
    .split(' ')
    .slice(0, 2)
    .map((w: string) => w[0]?.toUpperCase() ?? '')
    .join('') || 'P';

  const basicInfoCount = [fullName, phone, age, gender, city, address].filter(v => v.trim()).length;
  const medicalCount = [bloodGroup, allergies, medHistory].filter(v => v.trim()).length;
  const emergencyCount = [emergName, emergPhone].filter(v => v.trim()).length;

  const DIALOGS: Record<string, {
    title: string;
    icon: string;
    iconColor: string;
    placeholder: string;
    value: string;
    keyboardType?: any;
    prefix?: string;
    multiline?: boolean;
    onSave: (v: string) => void;
  }> = {
    fullName: {
      title: 'Full Name',
      icon: 'person-outline',
      iconColor: '#6366F1',
      placeholder: 'Enter your full name',
      value: fullName,
      onSave: v => { setFullName(v); save({ fullName: v, name: v }); },
    },
    phone: {
      title: 'Phone Number',
      icon: 'call-outline',
      iconColor: '#10B981',
      placeholder: '+92 300 0000000',
      value: phone,
      keyboardType: 'phone-pad',
      onSave: v => { setPhone(v); save({ phone: v }); },
    },
    age: {
      title: 'Age',
      icon: 'calendar-outline',
      iconColor: '#F59E0B',
      placeholder: 'e.g. 28',
      value: age,
      keyboardType: 'number-pad',
      onSave: v => { setAge(v); save({ age: v }); },
    },
    gender: {
      title: 'Gender',
      icon: 'male-female-outline',
      iconColor: '#8B5CF6',
      placeholder: 'Male / Female / Other',
      value: gender,
      onSave: v => { setGender(v); save({ gender: v }); },
    },
    bloodGroup: {
      title: 'Blood Group',
      icon: 'water-outline',
      iconColor: '#EF4444',
      placeholder: 'A+ / B- / O+ / AB+',
      value: bloodGroup,
      onSave: v => { setBloodGroup(v); save({ bloodGroup: v }); },
    },
    city: {
      title: 'City',
      icon: 'location-outline',
      iconColor: '#06B6D4',
      placeholder: 'Lahore / Karachi / Islamabad...',
      value: city,
      onSave: v => { setCity(v); save({ city: v }); },
    },
    address: {
      title: 'Home Address',
      icon: 'home-outline',
      iconColor: '#10B981',
      placeholder: 'Street, area, city',
      value: address,
      multiline: true,
      onSave: v => { setAddress(v); save({ address: v }); },
    },
    allergies: {
      title: 'Known Allergies',
      icon: 'alert-circle-outline',
      iconColor: '#F59E0B',
      placeholder: 'e.g. Penicillin, dust, pollen',
      value: allergies,
      multiline: true,
      onSave: v => { setAllergies(v); save({ allergies: v }); },
    },
    medHistory: {
      title: 'Medical History',
      icon: 'document-text-outline',
      iconColor: '#8B5CF6',
      placeholder: 'Conditions, surgeries, notes',
      value: medHistory,
      multiline: true,
      onSave: v => { setMedHistory(v); save({ medHistory: v }); },
    },
    emergName: {
      title: 'Emergency Contact',
      icon: 'person-add-outline',
      iconColor: '#EF4444',
      placeholder: 'Contact full name',
      value: emergName,
      onSave: v => { setEmergName(v); save({ emergencyContactName: v }); },
    },
    emergPhone: {
      title: 'Emergency Phone',
      icon: 'call-outline',
      iconColor: '#EF4444',
      placeholder: '+92 300 0000000',
      value: emergPhone,
      keyboardType: 'phone-pad',
      onSave: v => { setEmergPhone(v); save({ emergencyContactPhone: v }); },
    },
  };

  const activeConf = activeDialog ? DIALOGS[activeDialog] : null;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <Animated.View style={{ transform: [{ scale: hScale }] }}>
        <LinearGradient
          colors={[primary, primaryDark, `${accent}CC`]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.glow1} pointerEvents="none" />
          <View style={S.glow2} pointerEvents="none" />
          <View style={S.glow3} pointerEvents="none" />
          <View style={S.ring1} pointerEvents="none" />
          <View style={S.ring2} pointerEvents="none" />

          <View style={S.navRow}>
            <TouchableOpacity
              style={S.navBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.88}
            >
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>

            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={S.navTitle}>Edit Profile</Text>
            </View>

            <View
              style={[
                S.navBadge,
                {
                  backgroundColor:
                    completeness === 100 ? '#10B981' : 'rgba(255,255,255,0.18)',
                },
              ]}
            >
              <Text style={S.navBadgeTxt}>{completeness}%</Text>
            </View>
          </View>

          <View style={S.avatarSection}>
            <Animated.View style={{ transform: [{ scale: photoScale }] }}>
              <TouchableOpacity
                onPress={handlePickPhoto}
                activeOpacity={0.88}
                disabled={uploading}
                style={S.avatarTouch}
              >
                <View style={S.avatarOuter}>
                  <PatientAvatar
                    url={photoURL}
                    initials={initials}
                    size={96}
                    borderColor="rgba(255,255,255,0.52)"
                  />
                </View>

                <View
                  style={[
                    S.camBadge,
                    {
                      backgroundColor: uploading ? 'rgba(0,0,0,0.48)' : '#FFF',
                    },
                  ]}
                >
                  {uploading ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Ionicons name="camera" size={14} color={primary} />
                  )}
                </View>
              </TouchableOpacity>
            </Animated.View>

            <View style={{ flex: 1 }}>
              <Text style={S.avatarName} numberOfLines={1}>
                {fullName || 'Your Name'}
              </Text>

              <Text style={S.avatarEmail} numberOfLines={1}>
                {email || user?.email || 'No email'}
              </Text>

              <View style={S.patientBadge}>
                <Ionicons name="person" size={10} color="#FFF" />
                <Text style={S.patientBadgeTxt}>Patient</Text>
              </View>

              <Text style={S.avatarHint}>Tap photo to change display picture</Text>
            </View>
          </View>

          <View style={S.progressWrap}>
            <View style={S.progressTop}>
              <Text style={S.progressLabel}>Profile Completeness</Text>
              <Text style={[S.progressLabel, { color: completeness === 100 ? '#4ADE80' : '#FFF' }]}>
                {completeness}%
              </Text>
            </View>

            <View style={S.progressTrack}>
              <View
                style={[
                  S.progressFill,
                  {
                    width: `${completeness}%` as any,
                    backgroundColor: completeness === 100 ? '#4ADE80' : '#FFF',
                  },
                ]}
              />
            </View>
          </View>

          <View style={S.topChips}>
            <MiniChip icon="call-outline" label="Phone" value={phone || 'Add phone'} />
            <MiniChip icon="location-outline" label="City" value={city || 'Add city'} />
            <MiniChip icon="water-outline" label="Blood" value={bloodGroup || 'Add group'} />
          </View>
        </LinearGradient>
      </Animated.View>

      <Animated.ScrollView
        style={{ opacity: fadeA, transform: [{ translateY: slideA }] }}
        contentContainerStyle={{ paddingHorizontal: PAD, paddingTop: 8, paddingBottom: 80 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            S.heroCard,
            {
              backgroundColor: colors.card ?? colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={S.heroCardTop}>
            <View style={[S.heroIcon, { backgroundColor: `${primary}16` }]}>
              <Ionicons name="sparkles-outline" size={18} color={primary} />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={[S.heroTitle, { color: colors.text }]}>Basic Info</Text>
              <Text style={[S.heroSub, { color: colors.textSecondary }]}>
                Keep your patient profile clean, complete, and easy for doctors to review.
              </Text>
            </View>

            <View style={[S.heroCount, { backgroundColor: `${primary}12` }]}>
              <Text style={[S.heroCountTxt, { color: primary }]}>{basicInfoCount}/6</Text>
            </View>
          </View>
        </View>

        <SecLabel label="BASIC INFORMATION" icon="person-outline" colors={colors} />
        <FieldGroup colors={colors}>
          <ProfileRow
            icon="person-outline"
            iconColor="#6366F1"
            label="Full Name"
            value={fullName}
            subtitle="This name appears across your patient profile"
            onPress={() => setActiveDialog('fullName')}
            colors={colors}
            isFirst
          />
          <ProfileRow
            icon="mail-outline"
            iconColor="#10B981"
            label="Email"
            value={email}
            subtitle="Email is locked for account safety"
            onPress={() => {}}
            colors={colors}
            locked
          />
          <ProfileRow
            icon="call-outline"
            iconColor="#10B981"
            label="Phone Number"
            value={phone}
            subtitle="Used for appointment coordination"
            onPress={() => setActiveDialog('phone')}
            colors={colors}
          />
          <ProfileRow
            icon="calendar-outline"
            iconColor="#F59E0B"
            label="Age"
            value={age}
            subtitle="Helps personalize medical context"
            onPress={() => setActiveDialog('age')}
            colors={colors}
          />
          <ProfileRow
            icon="male-female-outline"
            iconColor="#8B5CF6"
            label="Gender"
            value={gender}
            subtitle="Update as needed"
            onPress={() => setActiveDialog('gender')}
            colors={colors}
          />
          <ProfileRow
            icon="location-outline"
            iconColor="#06B6D4"
            label="City"
            value={city}
            subtitle="Useful for nearby doctor suggestions"
            onPress={() => setActiveDialog('city')}
            colors={colors}
          />
          <ProfileRow
            icon="home-outline"
            iconColor="#10B981"
            label="Home Address"
            value={address}
            subtitle="For records and patient identity details"
            onPress={() => setActiveDialog('address')}
            colors={colors}
            isLast
          />
        </FieldGroup>

        <SecLabel label="MEDICAL INFORMATION" icon="medkit-outline" colors={colors} />
        <View
          style={[
            S.inlineHeader,
            {
              backgroundColor: colors.card ?? colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[S.inlineHeaderText, { color: colors.textSecondary }]}>
            Completed {medicalCount}/3
          </Text>
        </View>

        <FieldGroup colors={colors}>
          <ProfileRow
            icon="water-outline"
            iconColor="#EF4444"
            label="Blood Group"
            value={bloodGroup}
            subtitle="Important in emergency situations"
            onPress={() => setActiveDialog('bloodGroup')}
            colors={colors}
            isFirst
          />
          <ProfileRow
            icon="alert-circle-outline"
            iconColor="#F59E0B"
            label="Known Allergies"
            value={allergies}
            subtitle="Medicine or environmental allergies"
            onPress={() => setActiveDialog('allergies')}
            colors={colors}
          />
          <ProfileRow
            icon="document-text-outline"
            iconColor="#8B5CF6"
            label="Medical History"
            value={medHistory}
            subtitle="Conditions, surgeries, or important notes"
            onPress={() => setActiveDialog('medHistory')}
            colors={colors}
            isLast
          />
        </FieldGroup>

        <SecLabel label="EMERGENCY CONTACT" icon="warning-outline" colors={colors} />
        <View
          style={[
            S.inlineHeader,
            {
              backgroundColor: colors.card ?? colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[S.inlineHeaderText, { color: colors.textSecondary }]}>
            Completed {emergencyCount}/2
          </Text>
        </View>

        <FieldGroup colors={colors}>
          <ProfileRow
            icon="person-add-outline"
            iconColor="#EF4444"
            label="Contact Name"
            value={emergName}
            subtitle="Trusted person for emergencies"
            onPress={() => setActiveDialog('emergName')}
            colors={colors}
            isFirst
          />
          <ProfileRow
            icon="call-outline"
            iconColor="#EF4444"
            label="Contact Phone"
            value={emergPhone}
            subtitle="Reachable number for urgent cases"
            onPress={() => setActiveDialog('emergPhone')}
            colors={colors}
            isLast
          />
        </FieldGroup>

        <View
          style={[
            S.note,
            {
              backgroundColor: `${primary}0D`,
              borderColor: `${primary}28`,
            },
          ]}
        >
          <View style={[S.noteIcon, { backgroundColor: `${primary}12` }]}>
            <Ionicons name="shield-checkmark-outline" size={16} color={primary} />
          </View>

          <Text style={[S.noteText, { color: colors.textSecondary }]}>
            Your medical information is stored in your patient profile and can support doctor review during appointments.
          </Text>
        </View>
      </Animated.ScrollView>

      {activeConf && (
        <EditDialog
          visible={!!activeDialog}
          title={activeConf.title}
          icon={activeConf.icon}
          iconColor={activeConf.iconColor}
          placeholder={activeConf.placeholder}
          value={activeConf.value}
          keyboardType={activeConf.keyboardType}
          prefix={activeConf.prefix}
          multiline={activeConf.multiline}
          onClose={() => setActiveDialog(null)}
          onSave={activeConf.onSave}
          colors={colors}
        />
      )}
    </View>
  );
};

// ══════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════
const S = StyleSheet.create({
  root: {
    flex: 1,
  },

  hdr: {
    paddingTop: STATUS_H + 12,
    paddingHorizontal: 16,
    paddingBottom: 24,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: 'hidden',
    gap: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 20,
    elevation: 14,
  },
  glow1: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(255,255,255,0.07)',
    top: -70,
    right: -55,
  },
  glow2: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.05)',
    bottom: -42,
    left: -26,
  },
  glow3: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255,255,255,0.05)',
    top: 56,
    left: 120,
  },
  ring1: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    top: -80,
    left: -50,
  },
  ring2: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    right: 10,
    bottom: 28,
  },

  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  navTitle: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '900',
  },
  navBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBadge: {
    minWidth: 54,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 16,
    alignItems: 'center',
  },
  navBadgeTxt: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '900',
  },

  avatarSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarTouch: {
    position: 'relative',
  },
  avatarOuter: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  camBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#FFF',
  },
  avatarName: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '900',
  },
  avatarEmail: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
    marginTop: 3,
  },
  patientBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginTop: 8,
  },
  patientBadgeTxt: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
  },
  avatarHint: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 11,
    marginTop: 8,
    fontWeight: '600',
  },

  progressWrap: {
    gap: 0,
  },
  progressTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  progressLabel: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 11,
    fontWeight: '800',
  },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.20)',
    overflow: 'hidden',
  },
  progressFill: {
    height: 7,
    borderRadius: 999,
  },

  topChips: {
    flexDirection: 'row',
    gap: 8,
  },

  heroCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 14,
    marginTop: 2,
  },
  heroCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  heroSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
    lineHeight: 18,
  },
  heroCount: {
    minWidth: 56,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 16,
    alignItems: 'center',
  },
  heroCountTxt: {
    fontSize: 12,
    fontWeight: '900',
  },

  inlineHeader: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
  },
  inlineHeaderText: {
    fontSize: 12,
    fontWeight: '700',
  },

  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    marginTop: 22,
  },
  noteIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '500',
  },
});

export default EditProfileScreen;
