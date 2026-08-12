// src/screens/auth/RegisterScreen.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, Animated,
  StatusBar, Dimensions, Alert,
} from 'react-native';
import { LinearGradient }                            from 'expo-linear-gradient';
import { BlurView }                                  from 'expo-blur';
import { Ionicons }                                  from '@expo/vector-icons';
import { createUserWithEmailAndPassword, getAuth }   from 'firebase/auth';
import { doc, setDoc, serverTimestamp }              from 'firebase/firestore';
import { db }       from '../../firebase/config';
import { useTheme } from '../../context/ThemeContext';

const { height: SH } = Dimensions.get('window');
const IS_IOS = Platform.OS === 'ios';
type RoleKey = 'patient' | 'doctor' | 'admin';

const AUTH_ERRORS: Record<string, string> = {
  'auth/email-already-in-use':   'An account with this email already exists.',
  'auth/invalid-email':          'Please enter a valid email address.',
  'auth/weak-password':          'Password is too weak. Use a stronger password.',
  'auth/network-request-failed': 'Network error. Check your connection.',
};

// ══════════════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════════════
type FieldDef = {
  key:         string;
  label:       string;
  icon:        string;
  placeholder: string;
  type:        string;
  cap?:        string;
  secure?:     boolean;
};

type RoleConfigEntry = {
  label:    string;
  icon:     React.ComponentProps<typeof Ionicons>['name'];
  gradient: [string, string];
  fields:   FieldDef[];
};

// ══════════════════════════════════════════════════════════════════════
// ROLE CONFIG
// ══════════════════════════════════════════════════════════════════════
const ROLE_CONFIG: Record<RoleKey, RoleConfigEntry> = {
  patient: {
    label:    'Patient',
    icon:     'heart-outline',
    gradient: ['#6366F1', '#8B5CF6'],
    fields: [
      { key: 'fullName',        label: 'Full Name',        icon: 'person-outline',           placeholder: 'Your full name',       type: 'default',       cap: 'words'      },
      { key: 'email',           label: 'Email Address',    icon: 'mail-outline',             placeholder: 'you@example.com',      type: 'email-address', cap: 'none'       },
      { key: 'phone',           label: 'Phone Number',     icon: 'call-outline',             placeholder: '+92 300 1234567',      type: 'phone-pad',     cap: 'none'       },
      { key: 'dateOfBirth',     label: 'Date of Birth',    icon: 'calendar-outline',         placeholder: 'DD/MM/YYYY',           type: 'default',       cap: 'none'       },
      { key: 'bloodGroup',      label: 'Blood Group',      icon: 'water-outline',            placeholder: 'e.g. A+, B-, O+',     type: 'default',       cap: 'characters' },
      { key: 'address',         label: 'Address',          icon: 'location-outline',         placeholder: 'Your city / area',     type: 'default',       cap: 'words'      },
      { key: 'password',        label: 'Password',         icon: 'lock-closed-outline',      placeholder: 'Create a password',    type: 'default',       secure: true      },
      { key: 'confirmPassword', label: 'Confirm Password', icon: 'shield-checkmark-outline', placeholder: 'Repeat your password', type: 'default',       secure: true      },
    ],
  },
  doctor: {
    label:    'Doctor',
    icon:     'medical-outline',
    gradient: ['#0EA5E9', '#06B6D4'],
    fields: [
      { key: 'fullName',        label: 'Full Name',              icon: 'person-outline',           placeholder: 'Dr. Your Name',         type: 'default',       cap: 'words'      },
      { key: 'email',           label: 'Email Address',          icon: 'mail-outline',             placeholder: 'doctor@hospital.com',   type: 'email-address', cap: 'none'       },
      { key: 'phone',           label: 'Phone Number',           icon: 'call-outline',             placeholder: '+92 300 1234567',       type: 'phone-pad',     cap: 'none'       },
      { key: 'specialization',  label: 'Specialization',         icon: 'ribbon-outline',           placeholder: 'e.g. Cardiologist',     type: 'default',       cap: 'words'      },
      { key: 'qualification',   label: 'Qualification',          icon: 'school-outline',           placeholder: 'e.g. MBBS, FCPS',       type: 'default',       cap: 'characters' },
      { key: 'licenseNumber',   label: 'PMDC License No.',       icon: 'card-outline',             placeholder: 'e.g. PMDC-12345',       type: 'default',       cap: 'characters' },
      { key: 'experience',      label: 'Years of Experience',    icon: 'time-outline',             placeholder: 'e.g. 5',                type: 'number-pad',    cap: 'none'       },
      { key: 'hospital',        label: 'Hospital / Clinic',      icon: 'business-outline',         placeholder: 'Hospital name',         type: 'default',       cap: 'words'      },
      { key: 'consultFee',      label: 'Consultation Fee (PKR)', icon: 'cash-outline',             placeholder: 'e.g. 1500',             type: 'number-pad',    cap: 'none'       },
      { key: 'password',        label: 'Password',               icon: 'lock-closed-outline',      placeholder: 'Create a password',     type: 'default',       secure: true      },
      { key: 'confirmPassword', label: 'Confirm Password',       icon: 'shield-checkmark-outline', placeholder: 'Repeat your password',  type: 'default',       secure: true      },
    ],
  },
  admin: {
    label:    'Admin',
    icon:     'shield-checkmark-outline',
    gradient: ['#F59E0B', '#EF4444'],
    fields: [
      { key: 'fullName',        label: 'Full Name',          icon: 'person-outline',           placeholder: 'Admin full name',         type: 'default',       cap: 'words'      },
      { key: 'email',           label: 'Email Address',      icon: 'mail-outline',             placeholder: 'admin@shifaconnect.com',  type: 'email-address', cap: 'none'       },
      { key: 'phone',           label: 'Phone Number',       icon: 'call-outline',             placeholder: '+92 300 1234567',         type: 'phone-pad',     cap: 'none'       },
      { key: 'department',      label: 'Department',         icon: 'business-outline',         placeholder: 'e.g. Operations',         type: 'default',       cap: 'words'      },
      { key: 'employeeId',      label: 'Employee ID',        icon: 'barcode-outline',          placeholder: 'e.g. EMP-001',            type: 'default',       cap: 'characters' },
      { key: 'adminCode',       label: 'Admin Access Code',  icon: 'key-outline',              placeholder: 'Secret admin code',       type: 'default',       secure: true      },
      { key: 'password',        label: 'Password',           icon: 'lock-closed-outline',      placeholder: 'Create a password',       type: 'default',       secure: true      },
      { key: 'confirmPassword', label: 'Confirm Password',   icon: 'shield-checkmark-outline', placeholder: 'Repeat your password',    type: 'default',       secure: true      },
    ],
  },
};

// ══════════════════════════════════════════════════════════════════════
// INPUT FIELD — identical glass style to LoginScreen
// ══════════════════════════════════════════════════════════════════════
const InputField: React.FC<{
  label: string; icon: string; placeholder: string;
  value: string; onChangeText: (t: string) => void;
  error?: string; secureEntry?: boolean; keyboardType?: any;
  autoCapitalize?: any; editable?: boolean;
  rightIcon?: React.ReactNode; primaryColor: string;
}> = ({
  label, icon, placeholder, value, onChangeText,
  error, secureEntry, keyboardType = 'default',
  autoCapitalize = 'none', editable = true, rightIcon, primaryColor,
}) => {
  const [focused, setFocused] = useState(false);
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(glowAnim, { toValue: focused ? 1 : 0, duration: 200, useNativeDriver: false }).start();
  }, [focused]);

  const borderColor = glowAnim.interpolate({
    inputRange:  [0, 1],
    outputRange: [
      error ? 'rgba(239,68,68,0.6)' : 'rgba(255,255,255,0.15)',
      error ? '#EF4444'              : primaryColor,
    ],
  });

  return (
    <View style={IF.wrap}>
      <Text style={IF.label}>{label}</Text>
      <Animated.View style={[IF.box, { borderColor }]}>
        <View style={[StyleSheet.absoluteFillObject, IF.glassFill]} />
        <Ionicons
          name={icon as any} size={17}
          color={focused ? primaryColor : 'rgba(255,255,255,0.45)'}
          style={IF.icon}
        />
        <TextInput
          style={IF.input}
          placeholder={placeholder}
          placeholderTextColor="rgba(255,255,255,0.3)"
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secureEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          editable={editable}
          onFocus={() => setFocused(true)}
          onBlur ={() => setFocused(false)}
        />
        {rightIcon}
      </Animated.View>
      {!!error && (
        <View style={IF.errRow}>
          <Ionicons name="alert-circle-outline" size={12} color="#EF4444" />
          <Text style={IF.errTxt}>{error}</Text>
        </View>
      )}
    </View>
  );
};
const IF = StyleSheet.create({
  wrap:      { marginBottom: 14 },
  label:     { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '600', marginBottom: 7, marginLeft: 2, letterSpacing: 0.3 },
  box:       { flexDirection: 'row', alignItems: 'center', height: 52, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 14, gap: 10, overflow: 'hidden' },
  glassFill: { backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 14 },
  icon:      { width: 20 },
  input:     { flex: 1, color: '#FFF', fontSize: 15, fontWeight: '500' },
  errRow:    { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, marginLeft: 2 },
  errTxt:    { color: '#EF4444', fontSize: 11, fontWeight: '600' },
});

// ══════════════════════════════════════════════════════════════════════
// FORM BODY
// ══════════════════════════════════════════════════════════════════════
const FormBody: React.FC<{
  config:         RoleConfigEntry;
  form:           Record<string, string>;
  errors:         Record<string, string>;
  setField:       (k: string, v: string) => void;
  showPass:       boolean; setShowPass:    (v: any) => void;
  showConfirm:    boolean; setShowConfirm: (v: any) => void;
  loading:        boolean;
  handleRegister: () => void;
  navigation:     any;
  primaryColor:   string;
  btnScale:       Animated.Value;
  role:           RoleKey;
}> = ({
  config, form, errors, setField,
  showPass, setShowPass, showConfirm, setShowConfirm,
  loading, handleRegister, navigation, primaryColor, btnScale, role,
}) => (
  <View style={FB.inner}>

    {/* Header */}
    <View style={FB.hdr}>
      <View style={[FB.hdrCircle, { backgroundColor: primaryColor + '22', borderColor: primaryColor + '44' }]}>
        <Ionicons name={config.icon} size={20} color={primaryColor} />
      </View>
      <View>
        <Text style={FB.title}>Your Details</Text>
        <Text style={FB.sub}>All required fields below</Text>
      </View>
    </View>
    <View style={FB.hairline} />

    {/* Dynamic fields */}
    {config.fields.map((f) => {
      const isPassword = f.key === 'password';
      const isConfirm  = f.key === 'confirmPassword';
      const secure = f.secure ? (isPassword ? !showPass : !showConfirm) : false;
      const rightIcon = isPassword ? (
        <TouchableOpacity onPress={() => setShowPass((v: boolean) => !v)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={18} color="rgba(255,255,255,0.4)" />
        </TouchableOpacity>
      ) : isConfirm ? (
        <TouchableOpacity onPress={() => setShowConfirm((v: boolean) => !v)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name={showConfirm ? 'eye-off-outline' : 'eye-outline'} size={18} color="rgba(255,255,255,0.4)" />
        </TouchableOpacity>
      ) : undefined;

      return (
        <InputField
          key={f.key}
          label={f.label.toUpperCase()}
          icon={f.icon}
          placeholder={f.placeholder}
          value={form[f.key] ?? ''}
          onChangeText={v => setField(f.key, v)}
          error={errors[f.key]}
          secureEntry={secure}
          keyboardType={f.type as any}
          autoCapitalize={f.cap as any ?? 'none'}
          editable={!loading}
          rightIcon={rightIcon}
          primaryColor={primaryColor}
        />
      );
    })}

    {/* Notice banners */}
    {role === 'doctor' && (
      <View style={[FB.notice, { backgroundColor: '#0EA5E915', borderColor: '#0EA5E940' }]}>
        <Ionicons name="information-circle-outline" size={15} color="#0EA5E9" />
        <Text style={[FB.noticeTxt, { color: '#7DD3FC' }]}>
          Doctor accounts require admin verification before activation.
        </Text>
      </View>
    )}
    {role === 'admin' && (
      <View style={[FB.notice, { backgroundColor: '#F59E0B15', borderColor: '#F59E0B40' }]}>
        <Ionicons name="warning-outline" size={15} color="#F59E0B" />
        <Text style={[FB.noticeTxt, { color: '#FCD34D' }]}>
          Admin accounts are subject to system review before access is granted.
        </Text>
      </View>
    )}

    {/* Create Account button — same pill style as LoginScreen */}
    <Animated.View style={[FB.btnWrap, { shadowColor: primaryColor, transform: [{ scale: btnScale }] }]}>
      <TouchableOpacity
        onPress={handleRegister} disabled={loading} activeOpacity={0.88}
        onPressIn ={() => Animated.spring(btnScale, { toValue: 0.97, useNativeDriver: true, speed: 60 }).start()}
        onPressOut={() => Animated.spring(btnScale, { toValue: 1,    useNativeDriver: true, speed: 22 }).start()}
      >
        <LinearGradient
          colors={loading
            ? ['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.06)']
            : [primaryColor, primaryColor + 'BB']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={FB.btn}
        >
          <View style={FB.btnRow}>
            <Text style={FB.btnTxt}>{loading ? 'Creating Account…' : 'Create Account'}</Text>
            {!loading && (
              <View style={FB.btnArrow}>
                <Ionicons name="arrow-forward" size={15} color="#FFF" />
              </View>
            )}
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>

    {/* Sign in link */}
    <View style={FB.signinRow}>
      <Text style={FB.signinTxt}>Already have an account?</Text>
      <TouchableOpacity
        onPress={() => navigation.navigate('Login')} disabled={loading}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Text style={[FB.signinLink, { color: primaryColor }]}> Sign In →</Text>
      </TouchableOpacity>
    </View>

  </View>
);

const FB = StyleSheet.create({
  inner:     { padding: 24 },
  hdr:       { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 },
  hdrCircle: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  title:     { color: '#FFF', fontSize: 18, fontWeight: '800', letterSpacing: -0.2 },
  sub:       { color: 'rgba(255,255,255,0.45)', fontSize: 12, marginTop: 2, fontWeight: '500' },
  hairline:  { height: 1, backgroundColor: 'rgba(255,255,255,0.08)', marginBottom: 20 },
  notice:    { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 18 },
  noticeTxt: { flex: 1, fontSize: 12, fontWeight: '500', lineHeight: 18 },
  btnWrap:   { marginBottom: 20, borderRadius: 28, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.4, shadowRadius: 20, elevation: 10 },
  btn:       { height: 54, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  btnRow:    { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btnTxt:    { color: '#FFF', fontSize: 16, fontWeight: '800', letterSpacing: 0.2 },
  btnArrow:  { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  signinRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  signinTxt: { color: 'rgba(255,255,255,0.45)', fontSize: 14 },
  signinLink:{ fontSize: 14, fontWeight: '800' },
});

// ══════════════════════════════════════════════════════════════════════
// REGISTER SCREEN
// ══════════════════════════════════════════════════════════════════════
export const RegisterScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const role: RoleKey  = route?.params?.role ?? 'patient';
  const config         = ROLE_CONFIG[role];
  const { colors }     = useTheme() as any;
  const firebaseAuth   = getAuth();

  const [form,        setFormState] = useState<Record<string, string>>(
    () => Object.fromEntries(config.fields.map(f => [f.key, '']))
  );
  const [errors,      setErrors]      = useState<Record<string, string>>({});
  const [showPass,    setShowPass]    = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading,     setLoading]     = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const cardY    = useRef(new Animated.Value(40)).current;
  const cardFade = useRef(new Animated.Value(0)).current;
  const btnScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(fadeAnim, { toValue: 1, duration: 280, useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(cardFade, { toValue: 1, duration: 380, delay: 80,  useNativeDriver: true }),
        Animated.spring(cardY,    { toValue: 0, tension: 58, friction: 12, delay: 80, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  const setField = useCallback((key: string, val: string) => {
    setFormState(p => ({ ...p, [key]: val }));
    setErrors(p => { const n = { ...p }; delete n[key]; return n; });
  }, []);

  const validate = useCallback((): boolean => {
    const e: Record<string, string> = {};
    if (!form.fullName?.trim() || form.fullName.trim().length < 3) e.fullName = 'Full name must be at least 3 characters';
    if (!form.email?.trim() || !/\S+@\S+\.\S+/.test(form.email))  e.email    = 'Enter a valid email address';
    if (!form.phone?.trim())                                        e.phone    = 'Phone number is required';
    if (!form.password || form.password.length < 6)                e.password = 'Password must be at least 6 characters';
    if (form.password !== form.confirmPassword)                     e.confirmPassword = 'Passwords do not match';
    if (role === 'doctor') {
      if (!form.specialization?.trim()) e.specialization = 'Specialization is required';
      if (!form.licenseNumber?.trim())  e.licenseNumber  = 'PMDC License number is required';
      if (!form.qualification?.trim())  e.qualification  = 'Qualification is required';
    }
    if (role === 'admin') {
      if (!form.adminCode?.trim())  e.adminCode  = 'Admin access code is required';
      if (!form.employeeId?.trim()) e.employeeId = 'Employee ID is required';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }, [form, role]);

  const handleRegister = useCallback(async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(firebaseAuth, form.email.trim(), form.password);
      const uid  = cred.user.uid;

      const baseDoc = {
        uid,
        fullName:  form.fullName.trim(),
        email:     form.email.trim(),
        phone:     form.phone.trim(),
        role,
        status:    role === 'admin' ? 'pending_review' : 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      let roleDoc: Record<string, any> = {};
      if (role === 'patient') {
        roleDoc = {
          dateOfBirth: form.dateOfBirth?.trim() || '',
          bloodGroup:  form.bloodGroup?.trim()  || '',
          address:     form.address?.trim()     || '',
          appointments: [], medicalHistory: [],
        };
      }
      if (role === 'doctor') {
        roleDoc = {
          specialization: form.specialization?.trim() || '',
          qualification:  form.qualification?.trim()  || '',
          licenseNumber:  form.licenseNumber?.trim()  || '',
          experience:     Number(form.experience)     || 0,
          hospital:       form.hospital?.trim()       || '',
          consultFee:     Number(form.consultFee)     || 0,
          rating: 0, totalReviews: 0, isVerified: false,
          availability: [], patients: [],
        };
      }
      if (role === 'admin') {
        roleDoc = {
          department:  form.department?.trim()  || '',
          employeeId:  form.employeeId?.trim()  || '',
          permissions: ['read', 'write', 'manage_users'],
          lastLogin: null,
        };
      }

      await setDoc(doc(db, 'users',    uid), { ...baseDoc, ...roleDoc });
      await setDoc(doc(db, `${role}s`, uid), { ...baseDoc, ...roleDoc });

      Alert.alert(
        'Account Created! 🎉',
        role === 'doctor'
          ? 'Your account is pending verification. You will be notified once approved.'
          : role === 'admin'
          ? 'Admin account created. Awaiting system review.'
          : 'Welcome to ShifaConnect! Your account is ready.',
        [{ text: 'Get Started' }],
      );
      // ✅ AuthContext onAuthStateChanged handles navigation automatically

    } catch (err: any) {
      Alert.alert('Registration Failed', AUTH_ERRORS[err.code] ?? 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [form, role, validate, firebaseAuth]);

  return (
    <View style={S.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* ── Same background as LoginScreen ── */}
      <LinearGradient
        colors={['#0D0D1A', '#1A1040', '#0D1F3C']}
        start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={[S.bloom,   { backgroundColor: config.gradient[0] + '44' }]} pointerEvents="none" />
      <View style={[S.bloomBL, { backgroundColor: '#06B6D430'                }]} pointerEvents="none" />

      <KeyboardAvoidingView behavior={IS_IOS ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={S.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Animated.View style={{ opacity: fadeAnim }}>

            {/* ── Top bar ── */}
            <View style={S.topBar}>
              <TouchableOpacity style={S.backCircle} onPress={() => navigation.goBack()} disabled={loading}>
                <Ionicons name="arrow-back" size={20} color="#FFF" />
              </TouchableOpacity>
              <Text style={S.topTitle}>Create Account</Text>
              <View style={{ width: 40 }} />
            </View>

            {/* ── Role hero — same ring style as LoginScreen logo ── */}
            <View style={S.roleHero}>
              <View style={S.roleBadgeRing}>
                <LinearGradient colors={config.gradient} style={S.roleBadge}>
                  <Ionicons name={config.icon} size={30} color="#FFF" />
                </LinearGradient>
              </View>
              <Text style={S.roleTitle}>{config.label} Account</Text>
              <Text style={S.roleSub}>Fill in your details below to get started</Text>
            </View>

            {/* ════ GLASS CARD — same as LoginScreen ════ */}
            <Animated.View style={[S.cardWrap, { opacity: cardFade, transform: [{ translateY: cardY }] }]}>
              {IS_IOS
                ? <BlurView intensity={55} tint="dark" style={S.blurBase}>
                    <FormBody
                      config={config} form={form} errors={errors} setField={setField}
                      showPass={showPass} setShowPass={setShowPass}
                      showConfirm={showConfirm} setShowConfirm={setShowConfirm}
                      loading={loading} handleRegister={handleRegister} navigation={navigation}
                      primaryColor={config.gradient[0]} btnScale={btnScale} role={role}
                    />
                  </BlurView>
                : <View style={[S.blurBase, { backgroundColor: 'rgba(13,13,26,0.88)' }]}>
                    <FormBody
                      config={config} form={form} errors={errors} setField={setField}
                      showPass={showPass} setShowPass={setShowPass}
                      showConfirm={showConfirm} setShowConfirm={setShowConfirm}
                      loading={loading} handleRegister={handleRegister} navigation={navigation}
                      primaryColor={config.gradient[0]} btnScale={btnScale} role={role}
                    />
                  </View>
              }
            </Animated.View>

            <Text style={S.footer}>
              By creating an account you agree to our{' '}
              <Text style={{ color: 'rgba(255,255,255,0.55)', fontWeight: '700' }}>Terms & Privacy Policy</Text>
            </Text>

          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const S = StyleSheet.create({
  root: { flex: 1 },
  bloom:   { position: 'absolute', width: 380, height: 380, borderRadius: 190, top: -140, right: -120, opacity: 0.5  },
  bloomBL: { position: 'absolute', width: 280, height: 280, borderRadius: 140, bottom: SH * 0.12, left: -100, opacity: 0.3 },
  scroll:  { flexGrow: 1, paddingHorizontal: 22, paddingTop: IS_IOS ? 60 : 44, paddingBottom: 36 },
  topBar:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
  backCircle: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  topTitle:    { color: '#FFF', fontSize: 17, fontWeight: '800' },
  roleHero:    { alignItems: 'center', marginBottom: 24 },
  roleBadgeRing: {
    width: 92, height: 92, borderRadius: 46,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3, shadowRadius: 20, elevation: 14,
  },
  roleBadge:   { width: 78, height: 78, borderRadius: 39, alignItems: 'center', justifyContent: 'center' },
  roleTitle:   { color: '#FFF', fontSize: 22, fontWeight: '800', letterSpacing: -0.3, marginBottom: 5 },
  roleSub:     { color: 'rgba(255,255,255,0.5)', fontSize: 13, fontWeight: '500' },
  cardWrap: {
    borderRadius: 26, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)',
    shadowColor: '#000', shadowOffset: { width: 0, height: 22 },
    shadowOpacity: 0.4, shadowRadius: 36, elevation: 18, marginBottom: 10,
  },
  blurBase: { borderRadius: 26 },
  footer:   { color: 'rgba(255,255,255,0.3)', fontSize: 11, textAlign: 'center', lineHeight: 17, marginTop: 14, paddingHorizontal: 10 },
});
