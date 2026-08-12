// src/screens/auth/RoleSelectScreen.tsx
import React, { useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Animated, StatusBar, Dimensions, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView }       from 'expo-blur';
import { Ionicons }       from '@expo/vector-icons';
import { useTheme }       from '../../context/ThemeContext';
import { ShifaLogo }      from '../../components/ShifaLogo'; // ✅ imported

const { height: SH } = Dimensions.get('window');
const IS_IOS = Platform.OS === 'ios';

// ── Role definitions ──────────────────────────────────────────────────
type RoleItem = {
  key:      string;
  label:    string;
  subtitle: string;
  icon:     React.ComponentProps<typeof Ionicons>['name'];
  gradient: [string, string];
  features: string[];
};

const ROLES: RoleItem[] = [
  {
    key:      'patient',
    label:    'Patient',
    subtitle: 'Book appointments & manage your health',
    icon:     'heart-outline',
    gradient: ['#6366F1', '#8B5CF6'],
    features: ['Book appointments', 'View medical records', 'Chat with doctors', 'Health tracking'],
  },
  {
    key:      'doctor',
    label:    'Doctor',
    subtitle: 'Manage patients & appointments',
    icon:     'medical-outline',
    gradient: ['#0EA5E9', '#06B6D4'],
    features: ['Manage schedule', 'Patient records', 'Prescriptions', 'Video consultations'],
  },
  {
    key:      'admin',
    label:    'Admin',
    subtitle: 'Full system access & management',
    icon:     'shield-checkmark-outline',
    gradient: ['#F59E0B', '#EF4444'],
    features: ['User management', 'Analytics & reports', 'System settings', 'All access'],
  },
];

// ══════════════════════════════════════════════════════════════════════
// ROLE CARD INNER
// ══════════════════════════════════════════════════════════════════════
const RoleCardInner: React.FC<{ role: RoleItem }> = ({ role }) => (
  <View style={RC.inner}>
    {/* Left — gradient circle icon */}
    <LinearGradient colors={role.gradient} style={RC.iconCircle}>
      <Ionicons name={role.icon} size={26} color="#FFF" />
    </LinearGradient>

    {/* Center — text + feature pills */}
    <View style={RC.mid}>
      <Text style={RC.roleLabel}>{role.label}</Text>
      <Text style={RC.roleSub}>{role.subtitle}</Text>
      <View style={RC.featRow}>
        {role.features.slice(0, 2).map((f, i) => (
          <View key={i} style={RC.featPill}>
            <Text style={RC.featTxt}>{f}</Text>
          </View>
        ))}
      </View>
    </View>

    {/* Right — chevron */}
    <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.4)" />
  </View>
);

// ══════════════════════════════════════════════════════════════════════
// ROLE CARD
// ══════════════════════════════════════════════════════════════════════
const RoleCard: React.FC<{ role: RoleItem; onPress: () => void }> = ({ role, onPress }) => {
  const scale = useRef(new Animated.Value(1)).current;

  return (
    <Animated.View style={[RC.wrap, { transform: [{ scale }] }]}>
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={1}
        onPressIn={() =>
          Animated.spring(scale, { toValue: 0.97, useNativeDriver: true, speed: 60 }).start()
        }
        onPressOut={() =>
          Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 22 }).start()
        }
      >
        {IS_IOS
          ? (
            <BlurView intensity={55} tint="dark" style={RC.blur}>
              <RoleCardInner role={role} />
            </BlurView>
          )
          : (
            <View style={[RC.blur, { backgroundColor: 'rgba(13,13,26,0.88)' }]}>
              <RoleCardInner role={role} />
            </View>
          )
        }
      </TouchableOpacity>
    </Animated.View>
  );
};

const RC = StyleSheet.create({
  wrap: {
    marginBottom: 14,
    borderRadius: 22, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3, shadowRadius: 16, elevation: 10,
  },
  blur:  { borderRadius: 22 },
  inner: {
    flexDirection: 'row', alignItems: 'center',
    padding: 18, gap: 16,
  },
  iconCircle: {
    width: 56, height: 56, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 6,
  },
  mid:       { flex: 1 },
  roleLabel: { color: '#FFF', fontSize: 17, fontWeight: '800', marginBottom: 3 },
  roleSub:   { color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: '500', marginBottom: 8 },
  featRow:   { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  featPill:  {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3,
  },
  featTxt:   { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '600' },
});

// ══════════════════════════════════════════════════════════════════════
// ROLE SELECT SCREEN
// ══════════════════════════════════════════════════════════════════════
export const RoleSelectScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme() as any;

  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const titleY    = useRef(new Animated.Value(-20)).current;
  const card0Anim = useRef(new Animated.Value(60)).current;
  const card1Anim = useRef(new Animated.Value(80)).current;
  const card2Anim = useRef(new Animated.Value(100)).current;
  const cardFade  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.parallel([
        Animated.spring(titleY,    { toValue: 0, tension: 65, friction: 11, useNativeDriver: true }),
        Animated.timing(cardFade,  { toValue: 1, duration: 400, delay: 100, useNativeDriver: true }),
        Animated.spring(card0Anim, { toValue: 0, tension: 58, friction: 12, delay: 120, useNativeDriver: true }),
        Animated.spring(card1Anim, { toValue: 0, tension: 58, friction: 12, delay: 220, useNativeDriver: true }),
        Animated.spring(card2Anim, { toValue: 0, tension: 58, friction: 12, delay: 320, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  const cardAnims = [card0Anim, card1Anim, card2Anim];

  return (
    <View style={S.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* ── Background gradient — same as LoginScreen ── */}
      <LinearGradient
        colors={['#0D0D1A', '#1A1040', '#0D1F3C']}
        start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFillObject}
      />

      {/* ── Ambient orbs — same as LoginScreen ── */}
      <View style={[S.bloom,   { backgroundColor: colors.primary + '55' }]} pointerEvents="none" />
      <View style={[S.bloomBL, { backgroundColor: '#06B6D440'            }]} pointerEvents="none" />

      <Animated.View style={[S.container, { opacity: fadeAnim }]}>

        {/* ── Back button ── */}
        <TouchableOpacity style={S.backBtn} onPress={() => navigation.goBack()}>
          <View style={S.backCircle}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </View>
        </TouchableOpacity>

        {/* ── Header with ShifaLogo ── */}
        <Animated.View style={[S.header, { transform: [{ translateY: titleY }] }]}>

          {/* ✅ Same ShifaLogo as LoginScreen — perfectly consistent */}
          <View style={S.logoWrap}>
            <ShifaLogo
              size="lg"
              ringVisible
              primaryColor={colors.primary}
              pulse
            />
          </View>

          <Text style={S.appName}>ShifaConnect</Text>
          <Text style={S.tagline}>Create your account</Text>
          <Text style={S.subtitle}>Choose how you want to continue</Text>
        </Animated.View>

        {/* ── Role cards ── */}
        <Animated.View style={{ opacity: cardFade }}>
          {ROLES.map((role, i) => (
            <Animated.View
              key={role.key}
              style={{ transform: [{ translateY: cardAnims[i] }] }}
            >
              <RoleCard
                role={role}
                onPress={() => navigation.navigate('Register', { role: role.key })}
              />
            </Animated.View>
          ))}
        </Animated.View>

        {/* ── Sign in link ── */}
        <View style={S.signinRow}>
          <Text style={S.signinTxt}>Already have an account?</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Login')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={[S.signinLink, { color: colors.primary }]}> Sign In →</Text>
          </TouchableOpacity>
        </View>

      </Animated.View>
    </View>
  );
};

// ── Screen styles ─────────────────────────────────────────────────────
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

  container: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: IS_IOS ? 60 : 44,
    paddingBottom: 30,
  },

  backBtn:    { marginBottom: 20 },
  backCircle: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },

  header: { alignItems: 'center', marginBottom: 28 },

  // ✅ Spacing below logo before appName
  logoWrap: { marginBottom: 16 },

  appName: {
    color: '#FFF', fontSize: 26,
    fontWeight: '800', letterSpacing: -0.5, marginBottom: 4,
  },
  tagline: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 13, fontWeight: '500', marginBottom: 4,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 13, fontWeight: '500',
  },

  signinRow: {
    flexDirection: 'row', justifyContent: 'center',
    alignItems: 'center', marginTop: 20,
  },
  signinTxt:  { color: 'rgba(255,255,255,0.45)', fontSize: 14 },
  signinLink: { fontSize: 14, fontWeight: '800' },
});
