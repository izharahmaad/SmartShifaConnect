// src/screens/auth/ForgotPasswordScreen.tsx
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, Animated,
  StatusBar, Dimensions, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView }       from 'expo-blur';
import { Ionicons }       from '@expo/vector-icons';
import { useTheme }       from '../../context/ThemeContext';
import { useAuth }        from '../../context/AuthContext';

const { height: SH } = Dimensions.get('window');
const IS_IOS = Platform.OS === 'ios';

// ══════════════════════════════════════════════════════════════════════
// SUCCESS STATE SCREEN
// ══════════════════════════════════════════════════════════════════════
const SuccessView: React.FC<{
  email: string;
  navigation: any;
  colors: any;
}> = ({ email, navigation, colors }) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scaleAnim, { toValue: 1, tension: 55, friction: 10, useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(fadeAnim,  { toValue: 1, duration: 350, useNativeDriver: true }),
        Animated.spring(slideAnim, { toValue: 0, tension: 58, friction: 12, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  return (
    <Animated.View style={[SV.wrap, { opacity: fadeAnim }]}>

      {/* ── Animated checkmark circle ── */}
      <Animated.View style={[SV.iconRing, { transform: [{ scale: scaleAnim }] }]}>
        <LinearGradient
          colors={[colors.primary + 'CC', colors.primary + '55']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={SV.iconBg}
        >
          <Ionicons name="mail" size={38} color="#FFF" />
        </LinearGradient>
      </Animated.View>

      <Animated.View style={{ transform: [{ translateY: slideAnim }] }}>
        <Text style={SV.title}>Email Sent!</Text>
        <Text style={SV.body}>
          We've sent a password reset link to
        </Text>
        <Text style={[SV.email, { color: colors.primary }]}>{email}</Text>
        <Text style={SV.hint}>
          Please check your inbox and follow the instructions to reset your password.
        </Text>
      </Animated.View>

      {/* ── Back to Login button — same pill style ── */}
      <View style={[SV.btnWrap, { shadowColor: colors.primary }]}>
        <TouchableOpacity
          onPress={() => navigation.navigate('Login')}
          activeOpacity={0.88}
        >
          <LinearGradient
            colors={[colors.primary, colors.primary + 'BB']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={SV.btn}
          >
            <View style={SV.btnRow}>
              <Ionicons name="arrow-back" size={15} color="#FFF" />
              <Text style={SV.btnTxt}>Back to Login</Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </View>

    </Animated.View>
  );
};

const SV = StyleSheet.create({
  wrap:    { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  iconRing:{
    width: 92, height: 92, borderRadius: 46,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 28,
    shadowColor: '#000', shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3, shadowRadius: 20, elevation: 14,
  },
  iconBg:  { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  title:   { color: '#FFF', fontSize: 28, fontWeight: '800', letterSpacing: -0.5, textAlign: 'center', marginBottom: 12 },
  body:    { color: 'rgba(255,255,255,0.55)', fontSize: 14, textAlign: 'center', fontWeight: '500' },
  email:   { fontSize: 15, fontWeight: '800', textAlign: 'center', marginTop: 4, marginBottom: 14 },
  hint:    { color: 'rgba(255,255,255,0.4)', fontSize: 13, textAlign: 'center', lineHeight: 20, marginBottom: 36 },
  btnWrap: {
    width: '100%', borderRadius: 28,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4, shadowRadius: 20, elevation: 10,
  },
  btn:     { height: 54, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  btnRow:  { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btnTxt:  { color: '#FFF', fontSize: 16, fontWeight: '800', letterSpacing: 0.2 },
});

// ══════════════════════════════════════════════════════════════════════
// CARD CONTENT
// ══════════════════════════════════════════════════════════════════════
const CardContent: React.FC<{
  colors: any;
  email: string; setEmail: (v: string) => void;
  error: string; setError: (v: string) => void;
  loading: boolean;
  handleReset: () => void;
  navigation: any;
}> = ({ colors, email, setEmail, error, setError, loading, handleReset, navigation }) => {
  const [focused,  setFocused]  = useState(false);
  const glowAnim  = useRef(new Animated.Value(0)).current;
  const btnScale  = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(glowAnim, {
      toValue: focused ? 1 : 0, duration: 200, useNativeDriver: false,
    }).start();
  }, [focused]);

  const borderColor = glowAnim.interpolate({
    inputRange:  [0, 1],
    outputRange: [
      error ? 'rgba(239,68,68,0.6)' : 'rgba(255,255,255,0.15)',
      error ? '#EF4444'              : colors.primary,
    ],
  });

  return (
    <View style={CC.inner}>

      {/* ── Header ── */}
      <View style={CC.hdr}>
        <View style={[CC.hdrCircle, {
          backgroundColor: colors.primary + '22',
          borderColor:     colors.primary + '40',
        }]}>
          <Ionicons name="lock-open-outline" size={22} color={colors.primary} />
        </View>
        <View>
          <Text style={CC.title}>Reset Password</Text>
          <Text style={CC.sub}>We'll send a link to your email</Text>
        </View>
      </View>

      <View style={CC.hairline} />

      {/* ── Email input ── */}
      <View style={CC.fieldWrap}>
        <Text style={CC.label}>EMAIL ADDRESS</Text>
        <Animated.View style={[CC.box, { borderColor }]}>
          <View style={[StyleSheet.absoluteFillObject, CC.glassFill]} />
          <Ionicons
            name="mail-outline" size={17}
            color={focused ? colors.primary : 'rgba(255,255,255,0.45)'}
            style={CC.icon}
          />
          <TextInput
            style={CC.input}
            placeholder="you@example.com"
            placeholderTextColor="rgba(255,255,255,0.3)"
            value={email}
            onChangeText={t => { setEmail(t); setError(''); }}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
            editable={!loading}
            onFocus={() => setFocused(true)}
            onBlur ={() => setFocused(false)}
          />
        </Animated.View>
        {!!error && (
          <View style={CC.errRow}>
            <Ionicons name="alert-circle-outline" size={12} color="#EF4444" />
            <Text style={CC.errTxt}>{error}</Text>
          </View>
        )}
      </View>

      {/* ── Send Reset Link button — same pill as LoginScreen ── */}
      <Animated.View style={[CC.btnWrap, {
        shadowColor: colors.primary,
        transform:   [{ scale: btnScale }],
      }]}>
        <TouchableOpacity
          onPress={handleReset} disabled={loading} activeOpacity={0.88}
          onPressIn ={() => Animated.spring(btnScale, { toValue: 0.97, useNativeDriver: true, speed: 60 }).start()}
          onPressOut={() => Animated.spring(btnScale, { toValue: 1,    useNativeDriver: true, speed: 22 }).start()}
        >
          <LinearGradient
            colors={loading
              ? ['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.06)']
              : [colors.primary, colors.primary + 'BB']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={CC.btn}
          >
            <View style={CC.btnRow}>
              <Text style={CC.btnTxt}>{loading ? 'Sending…' : 'Send Reset Link'}</Text>
              {!loading && (
                <View style={CC.btnArrow}>
                  <Ionicons name="arrow-forward" size={15} color="#FFF" />
                </View>
              )}
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>

      {/* ── Back to login ── */}
      <View style={CC.backRow}>
        <Text style={CC.backTxt}>Remember your password?</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('Login')} disabled={loading}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={[CC.backLink, { color: colors.primary }]}> Sign In →</Text>
        </TouchableOpacity>
      </View>

    </View>
  );
};

const CC = StyleSheet.create({
  inner:     { padding: 24 },
  hdr:       { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 },
  hdrCircle: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  title:     { color: '#FFF', fontSize: 19, fontWeight: '800', letterSpacing: -0.2 },
  sub:       { color: 'rgba(255,255,255,0.45)', fontSize: 12, marginTop: 2, fontWeight: '500' },
  hairline:  { height: 1, backgroundColor: 'rgba(255,255,255,0.08)', marginBottom: 22 },
  fieldWrap: { marginBottom: 20 },
  label:     { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '600', marginBottom: 8, marginLeft: 2, letterSpacing: 0.3 },
  box:       { flexDirection: 'row', alignItems: 'center', height: 54, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 14, gap: 10, overflow: 'hidden' },
  glassFill: { backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 14 },
  icon:      { width: 20 },
  input:     { flex: 1, color: '#FFF', fontSize: 15, fontWeight: '500' },
  errRow:    { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5, marginLeft: 2 },
  errTxt:    { color: '#EF4444', fontSize: 11, fontWeight: '600' },
  btnWrap:   { marginBottom: 22, borderRadius: 28, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.4, shadowRadius: 20, elevation: 10 },
  btn:       { height: 54, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  btnRow:    { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btnTxt:    { color: '#FFF', fontSize: 16, fontWeight: '800', letterSpacing: 0.2 },
  btnArrow:  { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  backRow:   { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  backTxt:   { color: 'rgba(255,255,255,0.45)', fontSize: 14 },
  backLink:  { fontSize: 14, fontWeight: '800' },
});

// ══════════════════════════════════════════════════════════════════════
// FORGOT PASSWORD SCREEN
// ══════════════════════════════════════════════════════════════════════
export const ForgotPasswordScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors }         = useTheme() as any;
  const { forgotPassword } = useAuth()  as any;

  const [email,     setEmail]     = useState('');
  const [loading,   setLoading]   = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [error,     setError]     = useState('');

  // ── Entry animations ─────────────────────────────────────────────
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const heroY    = useRef(new Animated.Value(-20)).current;
  const cardY    = useRef(new Animated.Value(40)).current;
  const cardFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.parallel([
        Animated.spring(heroY,    { toValue: 0, tension: 65, friction: 11, useNativeDriver: true }),
        Animated.timing(cardFade, { toValue: 1, duration: 400, delay: 100, useNativeDriver: true }),
        Animated.spring(cardY,    { toValue: 0, tension: 58, friction: 12, delay: 100, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  // ── Validate ─────────────────────────────────────────────────────
  const validate = useCallback((): boolean => {
    if (!email.trim())                    { setError('Email is required');          return false; }
    if (!/\S+@\S+\.\S+/.test(email))      { setError('Enter a valid email address'); return false; }
    setError('');
    return true;
  }, [email]);

  // ── Submit ───────────────────────────────────────────────────────
  const handleReset = useCallback(async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await forgotPassword(email.trim());
      setEmailSent(true);
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [email, validate, forgotPassword]);

  return (
    <View style={S.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* ── Same background as LoginScreen ── */}
      <LinearGradient
        colors={['#0D0D1A', '#1A1040', '#0D1F3C']}
        start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={[S.bloom,   { backgroundColor: colors.primary + '55' }]} pointerEvents="none" />
      <View style={[S.bloomBL, { backgroundColor: '#06B6D440'            }]} pointerEvents="none" />

      {/* ── Success state ── */}
      {emailSent ? (
        <SuccessView email={email} navigation={navigation} colors={colors} />
      ) : (
        <KeyboardAvoidingView behavior={IS_IOS ? 'padding' : 'height'} style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={S.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Animated.View style={{ opacity: fadeAnim }}>

              {/* ── Top bar ── */}
              <View style={S.topBar}>
                <TouchableOpacity
                  style={S.backCircle}
                  onPress={() => navigation.goBack()}
                  disabled={loading}
                >
                  <Ionicons name="arrow-back" size={20} color="#FFF" />
                </TouchableOpacity>
                <Text style={S.topTitle}>Forgot Password</Text>
                <View style={{ width: 40 }} />
              </View>

              {/* ════ HERO — same logo ring as LoginScreen ════ */}
              <Animated.View style={[S.hero, { transform: [{ translateY: heroY }] }]}>
                <View style={S.logoRing}>
                  <LinearGradient
                    colors={[colors.primary + 'CC', colors.primary + '55']}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    style={S.logoBg}
                  >
                    <Ionicons name="lock-open-outline" size={36} color="#FFF" />
                  </LinearGradient>
                </View>
                <Text style={S.appName}>Forgot Password?</Text>
                <Text style={S.tagline}>No worries, we've got you covered</Text>
              </Animated.View>

              {/* ════ GLASS CARD — same as LoginScreen ════ */}
              <Animated.View style={[S.cardWrap, {
                opacity: cardFade,
                transform: [{ translateY: cardY }],
              }]}>
                {IS_IOS
                  ? (
                    <BlurView intensity={55} tint="dark" style={S.blurBase}>
                      <CardContent
                        colors={colors}
                        email={email}       setEmail={setEmail}
                        error={error}       setError={setError}
                        loading={loading}
                        handleReset={handleReset}
                        navigation={navigation}
                      />
                    </BlurView>
                  )
                  : (
                    <View style={[S.blurBase, { backgroundColor: 'rgba(13,13,26,0.88)' }]}>
                      <CardContent
                        colors={colors}
                        email={email}       setEmail={setEmail}
                        error={error}       setError={setError}
                        loading={loading}
                        handleReset={handleReset}
                        navigation={navigation}
                      />
                    </View>
                  )
                }
              </Animated.View>

              {/* ── Footer ── */}
              <Text style={S.footer}>
                By using ShifaConnect you agree to our{' '}
                <Text style={{ color: 'rgba(255,255,255,0.55)', fontWeight: '700' }}>
                  Terms & Privacy Policy
                </Text>
              </Text>

            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════════
// SCREEN STYLES — identical to LoginScreen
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
    paddingTop: IS_IOS ? 60 : 44,
    paddingBottom: 36,
  },
  topBar: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 28,
  },
  backCircle: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  topTitle: { color: '#FFF', fontSize: 17, fontWeight: '800' },

  // ✅ Same as LoginScreen hero
  hero:    { alignItems: 'center', marginBottom: 28 },
  logoRing:{
    width: 92, height: 92, borderRadius: 46,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3, shadowRadius: 20, elevation: 14,
  },
  logoBg: {
    width: 80, height: 80, borderRadius: 40,
    alignItems: 'center', justifyContent: 'center',
  },
  appName: { color: '#FFF', fontSize: 26, fontWeight: '800', letterSpacing: -0.5, marginBottom: 6 },
  tagline: { color: 'rgba(255,255,255,0.55)', fontSize: 13, fontWeight: '500' },

  // ✅ Same glass card as LoginScreen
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
    lineHeight: 17, marginTop: 14, paddingHorizontal: 10,
  },
});
