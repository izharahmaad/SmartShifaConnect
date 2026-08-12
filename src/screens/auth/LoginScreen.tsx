// src/screens/auth/LoginScreen.tsx
import React, {
  useState, useEffect, useRef, useCallback,
} from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, Animated,
  StatusBar, Dimensions, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView }       from 'expo-blur';
import { Ionicons }       from '@expo/vector-icons';
import FontAwesome        from '@expo/vector-icons/FontAwesome';
import { useTheme }       from '../../context/ThemeContext';
import { useAuth }        from '../../context/AuthContext';
import { ShifaLogo }      from '../../components/ShifaLogo';

const { height: SH } = Dimensions.get('window');
const IS_IOS = Platform.OS === 'ios';

const AUTH_ERRORS: Record<string, string> = {
  'auth/user-not-found':         'No account found with this email.',
  'auth/wrong-password':         'Incorrect password. Please try again.',
  'auth/invalid-email':          'Please enter a valid email address.',
  'auth/user-disabled':          'This account has been disabled.',
  'auth/too-many-requests':      'Too many attempts. Please try again later.',
  'auth/network-request-failed': 'Network error. Check your connection.',
  'auth/invalid-credential':     'Invalid email or password.',
};

// ══════════════════════════════════════════════════════════════════════
// INPUT FIELD
// ══════════════════════════════════════════════════════════════════════
const InputField: React.FC<{
  label: string;
  icon: string;
  placeholder: string;
  value: string;
  onChangeText: (t: string) => void;
  error?: string;
  secureEntry?: boolean;
  keyboardType?: any;
  editable?: boolean;
  rightIcon?: React.ReactNode;
  primaryColor: string;
}> = ({
  label, icon, placeholder, value, onChangeText,
  error, secureEntry, keyboardType = 'default',
  editable = true, rightIcon, primaryColor,
}) => {
  const [focused, setFocused] = useState(false);
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(glowAnim, {
      toValue: focused ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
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
          name={icon as any}
          size={17}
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
          autoCapitalize="none"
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
  wrap:  { marginBottom: 16 },
  label: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12, fontWeight: '600',
    marginBottom: 8, marginLeft: 2, letterSpacing: 0.3,
  },
  box: {
    flexDirection: 'row', alignItems: 'center',
    height: 54, borderRadius: 14, borderWidth: 1.5,
    paddingHorizontal: 14, gap: 10, overflow: 'hidden',
  },
  glassFill: { backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 14 },
  icon:      { width: 20 },
  input:     { flex: 1, color: '#FFF', fontSize: 15, fontWeight: '500' },
  errRow:    {
    flexDirection: 'row', alignItems: 'center',
    gap: 4, marginTop: 5, marginLeft: 2,
  },
  errTxt: { color: '#EF4444', fontSize: 11, fontWeight: '600' },
});

// ══════════════════════════════════════════════════════════════════════
// SOCIAL CIRCLE BUTTON
// ══════════════════════════════════════════════════════════════════════
const SocialCircle: React.FC<{
  faIcon: string;
  iconColor: string;
  ringColor: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}> = ({ faIcon, iconColor, ringColor, label, onPress, disabled }) => {
  const scale = useRef(new Animated.Value(1)).current;

  return (
    <Animated.View style={[SC.wrap, { transform: [{ scale }] }]}>
      <TouchableOpacity
        onPress={onPress}
        disabled={disabled}
        activeOpacity={1}
        onPressIn={() =>
          Animated.spring(scale, {
            toValue: 0.88, useNativeDriver: true, speed: 60,
          }).start()
        }
        onPressOut={() =>
          Animated.spring(scale, {
            toValue: 1, useNativeDriver: true, speed: 22,
          }).start()
        }
      >
        <View style={[SC.ring, { borderColor: ringColor + '55' }]}>
          <View style={SC.circle}>
            <View style={[StyleSheet.absoluteFillObject, SC.glassFill]} />
            <FontAwesome name={faIcon as any} size={20} color={iconColor} />
          </View>
        </View>
      </TouchableOpacity>
      <Text style={SC.lbl}>{label}</Text>
    </Animated.View>
  );
};

const SC = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 8 },
  ring: {
    width: 62, height: 62, borderRadius: 31,
    borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center',
    padding: 3,
  },
  circle: {
    width: 52, height: 52, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden',
  },
  glassFill: { backgroundColor: 'rgba(255,255,255,0.10)' },
  lbl: { color: 'rgba(255,255,255,0.55)', fontSize: 11, fontWeight: '600' },
});

// ══════════════════════════════════════════════════════════════════════
// CARD CONTENT
// ══════════════════════════════════════════════════════════════════════
const CardContent: React.FC<{
  colors: any;
  email: string;         setEmail: (v: string) => void;
  password: string;      setPassword: (v: string) => void;
  showPassword: boolean; setShowPassword: (v: any) => void;
  loading: boolean;
  errors: { email?: string; password?: string };
  setErrors: (v: any) => void;
  handleLogin: () => void;
  navigation: any;
}> = ({
  colors, email, setEmail, password, setPassword,
  showPassword, setShowPassword, loading, errors,
  setErrors, handleLogin, navigation,
}) => {
  const btnScale = useRef(new Animated.Value(1)).current;

  return (
    <View style={CC.inner}>

      {/* ── Header ── */}
      <View style={CC.hdr}>
        <View style={[CC.hdrIconCircle, {
          backgroundColor: colors.primary + '22',
          borderColor:     colors.primary + '40',
        }]}>
          <Ionicons name="finger-print" size={22} color={colors.primary} />
        </View>
        <View>
          <Text style={CC.title}>Welcome Back</Text>
          <Text style={CC.sub}>Sign in to your account</Text>
        </View>
      </View>

      {/* Hairline */}
      <View style={CC.hairline} />

      {/* ── Email ── */}
      <InputField
        label="EMAIL ADDRESS"
        icon="mail-outline"
        placeholder="you@example.com"
        value={email}
        onChangeText={t => {
          setEmail(t);
          setErrors((p: any) => ({ ...p, email: undefined }));
        }}
        error={errors.email}
        keyboardType="email-address"
        editable={!loading}
        primaryColor={colors.primary}
      />

      {/* ── Password ── */}
      <InputField
        label="PASSWORD"
        icon="lock-closed-outline"
        placeholder="Enter your password"
        value={password}
        onChangeText={t => {
          setPassword(t);
          setErrors((p: any) => ({ ...p, password: undefined }));
        }}
        error={errors.password}
        secureEntry={!showPassword}
        editable={!loading}
        primaryColor={colors.primary}
        rightIcon={
          <TouchableOpacity
            onPress={() => setShowPassword((v: boolean) => !v)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color="rgba(255,255,255,0.4)"
            />
          </TouchableOpacity>
        }
      />

      {/* ── Forgot password ── */}
      <TouchableOpacity
        style={CC.forgotRow}
        onPress={() => navigation.navigate('ForgotPassword')}
        disabled={loading}
      >
        <Text style={[CC.forgotTxt, { color: colors.primary }]}>
          Forgot password?
        </Text>
      </TouchableOpacity>

      {/* ── Sign In Button ── */}
      <Animated.View style={[CC.btnWrap, {
        shadowColor: colors.primary,
        transform: [{ scale: btnScale }],
      }]}>
        <TouchableOpacity
          onPress={handleLogin}
          disabled={loading}
          activeOpacity={0.88}
          onPressIn={() =>
            Animated.spring(btnScale, {
              toValue: 0.97, useNativeDriver: true, speed: 60,
            }).start()
          }
          onPressOut={() =>
            Animated.spring(btnScale, {
              toValue: 1, useNativeDriver: true, speed: 22,
            }).start()
          }
        >
          <LinearGradient
            colors={[colors.primary, colors.primary + 'BB']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={CC.btn}
          >
            {loading ? (
              <Text style={CC.btnTxt}>Signing In…</Text>
            ) : (
              <View style={CC.btnRow}>
                <Text style={CC.btnTxt}>Sign In</Text>
                <View style={CC.btnArrow}>
                  <Ionicons name="arrow-forward" size={15} color="#FFF" />
                </View>
              </View>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>

      {/* ── OR divider ── */}
      <View style={CC.orRow}>
        <View style={CC.orLine} />
        <Text style={CC.orTxt}>or continue with</Text>
        <View style={CC.orLine} />
      </View>

      {/* ── Social ── */}
      <View style={CC.socialRow}>
        <SocialCircle
          faIcon="google"   iconColor="#EA4335" ringColor="#EA4335"
          label="Google"    disabled={loading}
          onPress={() => Alert.alert('Coming Soon', 'Google login coming soon!')}
        />
        <SocialCircle
          faIcon="apple"    iconColor="#FFFFFF" ringColor="#FFFFFF"
          label="Apple"     disabled={loading}
          onPress={() => Alert.alert('Coming Soon', 'Apple login coming soon!')}
        />
        <SocialCircle
          faIcon="facebook" iconColor="#1877F2" ringColor="#1877F2"
          label="Facebook"  disabled={loading}
          onPress={() => Alert.alert('Coming Soon', 'Facebook login coming soon!')}
        />
      </View>

      {/* ── Register link ── */}
      <View style={CC.registerRow}>
        <Text style={CC.registerTxt}>Don't have an account?</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('RoleSelect')}
          disabled={loading}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={[CC.registerLink, { color: colors.primary }]}>
            {' '}Sign up →
          </Text>
        </TouchableOpacity>
      </View>

    </View>
  );
};

const CC = StyleSheet.create({
  inner: { padding: 24 },
  hdr: {
    flexDirection: 'row', alignItems: 'center',
    gap: 14, marginBottom: 18,
  },
  hdrIconCircle: {
    width: 48, height: 48, borderRadius: 24,
    borderWidth: 1.5, alignItems: 'center', justifyContent: 'center',
  },
  title: {
    color: '#FFF', fontSize: 19,
    fontWeight: '800', letterSpacing: -0.2,
  },
  sub: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 12, marginTop: 2, fontWeight: '500',
  },
  hairline:  { height: 1, backgroundColor: 'rgba(255,255,255,0.08)', marginBottom: 22 },
  forgotRow: { alignSelf: 'flex-end', marginBottom: 22, marginTop: -6 },
  forgotTxt: { fontSize: 13, fontWeight: '700' },
  btnWrap: {
    marginBottom: 22, borderRadius: 28,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4, shadowRadius: 20, elevation: 10,
  },
  btn: {
    height: 54, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center',
  },
  btnRow:  { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btnTxt:  { color: '#FFF', fontSize: 16, fontWeight: '800', letterSpacing: 0.2 },
  btnArrow: {
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  orRow: {
    flexDirection: 'row', alignItems: 'center',
    gap: 12, marginBottom: 22,
  },
  orLine: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  orTxt:  { color: 'rgba(255,255,255,0.35)', fontSize: 12, fontWeight: '600' },
  socialRow: {
    flexDirection: 'row', justifyContent: 'center',
    gap: 32, marginBottom: 26,
  },
  registerRow: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
  },
  registerTxt:  { color: 'rgba(255,255,255,0.45)', fontSize: 14 },
  registerLink: { fontSize: 14, fontWeight: '800' },
});

// ══════════════════════════════════════════════════════════════════════
// MAIN LOGIN SCREEN
// ══════════════════════════════════════════════════════════════════════
export const LoginScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme() as any;
  const { login }  = useAuth()  as any;

  const [email,        setEmail]        = useState('');
  const [password,     setPassword]     = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading,      setLoading]      = useState(false);
  const [errors,       setErrors]       = useState<{
    email?: string; password?: string;
  }>({});

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const heroY    = useRef(new Animated.Value(-20)).current;
  const cardY    = useRef(new Animated.Value(40)).current;
  const cardFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(fadeAnim, {
        toValue: 1, duration: 300, useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.spring(heroY, {
          toValue: 0, tension: 65, friction: 11, useNativeDriver: true,
        }),
        Animated.timing(cardFade, {
          toValue: 1, duration: 400, delay: 100, useNativeDriver: true,
        }),
        Animated.spring(cardY, {
          toValue: 0, tension: 58, friction: 12,
          delay: 100, useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, []);

  const validate = useCallback((): boolean => {
    const e: { email?: string; password?: string } = {};
    if (!email.trim())                     e.email    = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email))  e.email    = 'Enter a valid email address';
    if (!password)                         e.password = 'Password is required';
    else if (password.length < 6)          e.password = 'Minimum 6 characters';
    setErrors(e);
    return Object.keys(e).length === 0;
  }, [email, password]);

  const handleLogin = useCallback(async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err: any) {
      Alert.alert(
        'Sign In Failed',
        AUTH_ERRORS[err.code] ?? 'Login failed. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [email, password, validate, login]);

  return (
    <View style={S.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* ── Background gradient ── */}
      <LinearGradient
        colors={['#0D0D1A', '#1A1040', '#0D1F3C']}
        start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFillObject}
      />

      {/* ── Ambient orbs ── */}
      <View
        style={[S.bloom, { backgroundColor: colors.primary + '55' }]}
        pointerEvents="none"
      />
      <View
        style={[S.bloomBL, { backgroundColor: '#06B6D440' }]}
        pointerEvents="none"
      />

      <KeyboardAvoidingView
        behavior={IS_IOS ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={S.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View style={{ opacity: fadeAnim }}>

            {/* ════ HERO ════ */}
            <Animated.View style={[S.hero, { transform: [{ translateY: heroY }] }]}>
              <View style={S.logoWrap}>
                <ShifaLogo
                  size="lg"
                  ringVisible
                  primaryColor={colors.primary}
                  pulse
                />
              </View>
              <Text style={S.appName}>ShifaConnect</Text>
              <Text style={S.tagline}>Your Health, Our Priority</Text>
            </Animated.View>

            {/* ════ GLASS CARD ════ */}
            <Animated.View style={[S.cardWrap, {
              opacity:   cardFade,
              transform: [{ translateY: cardY }],
            }]}>
              {IS_IOS ? (
                <BlurView intensity={55} tint="dark" style={S.blurBase}>
                  <CardContent
                    colors={colors}
                    email={email}               setEmail={setEmail}
                    password={password}         setPassword={setPassword}
                    showPassword={showPassword} setShowPassword={setShowPassword}
                    loading={loading}
                    errors={errors}             setErrors={setErrors}
                    handleLogin={handleLogin}
                    navigation={navigation}
                  />
                </BlurView>
              ) : (
                <View style={[S.blurBase, { backgroundColor: 'rgba(13,13,26,0.88)' }]}>
                  <CardContent
                    colors={colors}
                    email={email}               setEmail={setEmail}
                    password={password}         setPassword={setPassword}
                    showPassword={showPassword} setShowPassword={setShowPassword}
                    loading={loading}
                    errors={errors}             setErrors={setErrors}
                    handleLogin={handleLogin}
                    navigation={navigation}
                  />
                </View>
              )}
            </Animated.View>

            {/* ── Footer ── */}
            <Text style={S.footer}>
              By signing in you agree to our{' '}
              <Text style={{ color: 'rgba(255,255,255,0.55)', fontWeight: '700' }}>
                Terms & Privacy Policy
              </Text>
            </Text>

          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════════
// SCREEN STYLES
// ══════════════════════════════════════════════════════════════════════
const S = StyleSheet.create({
  root: { flex: 1 },

  bloom: {
    position: 'absolute',
    width: 380, height: 380, borderRadius: 190,
    top: -140, right: -120, opacity: 0.55,
  },
  bloomBL: {
    position: 'absolute',
    width: 280, height: 280, borderRadius: 140,
    bottom: SH * 0.12, left: -100, opacity: 0.35,
  },

  scroll: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: IS_IOS ? 64 : 48,
    paddingBottom: 36,
  },

  hero: {
    alignItems: 'center',
    marginBottom: 28,
  },

  logoWrap: {
    marginBottom: 20,
  },

  appName: {
    color: '#FFF',
    fontSize: 28, fontWeight: '800',
    letterSpacing: -0.5, marginBottom: 6,
  },
  tagline: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13, fontWeight: '500',
  },

  cardWrap: {
    borderRadius: 26, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 22 },
    shadowOpacity: 0.4, shadowRadius: 36, elevation: 18,
    marginBottom: 10,
  },
  blurBase: { borderRadius: 26 },

  footer: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 11, textAlign: 'center',
    lineHeight: 17, marginTop: 14,
    paddingHorizontal: 10,
  },
});
