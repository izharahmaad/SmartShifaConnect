// src/screens/patient/PrivacySettingsScreen.tsx
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Switch,
  TouchableOpacity, Animated, Platform, StatusBar,
  Easing, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons }       from '@expo/vector-icons';
import { useTheme }       from '../../context/ThemeContext';
import { useAuth }        from '../../context/AuthContext';
import { db }             from '../../firebase/config';
import {
  doc, onSnapshot, setDoc, serverTimestamp,
} from 'firebase/firestore';

const IS_IOS   = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

// simple no-shadow mixin
const noShadow = {
  shadowColor:   'transparent',
  shadowOffset:  { width: 0, height: 0 },
  shadowOpacity: 0,
  shadowRadius:  0,
  elevation:     0,
} as const;

// ──────────────────────────────────────────────
// Section Card
// ──────────────────────────────────────────────
const SectionCard: React.FC<{
  title: string;
  children: React.ReactNode;
  colors: any;
}> = ({ title, children, colors }) => (
  <View style={{ marginBottom: 24 }}>
    <Text
      style={{
        color: colors.textTertiary,
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1,
        textTransform: 'uppercase',
        marginBottom: 8,
        marginLeft: 4,
      }}
    >
      {title}
    </Text>
    <View
      style={[
        {
          borderRadius: 20,
          overflow: 'hidden',
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.border,
          backgroundColor: colors.card ?? colors.surface,
        },
        noShadow,
      ]}
    >
      {children}
    </View>
  </View>
);

// ──────────────────────────────────────────────
// Toggle Row
// ──────────────────────────────────────────────
const ToggleRow: React.FC<{
  icon: string;
  iconColor: string;
  iconBg: string;
  title: string;
  sub: string;
  value: boolean;
  onChange: (v: boolean) => void;
  isLast?: boolean;
  colors: any;
}> = ({
  icon, iconColor, iconBg, title, sub,
  value, onChange, isLast, colors,
}) => (
  <View
    style={[
      {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
      },
      !isLast && {
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.border,
      },
    ]}
  >
    <View
      style={[
        {
          width: 36,
          height: 36,
          borderRadius: 11,
          backgroundColor: iconBg,
          alignItems: 'center',
          justifyContent: 'center',
        },
        noShadow,
      ]}
    >
      <Ionicons name={icon as any} size={16} color={iconColor} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }}>
        {title}
      </Text>
      <Text
        style={{
          color: colors.textTertiary,
          fontSize: 11,
          marginTop: 2,
        }}
      >
        {sub}
      </Text>
    </View>
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{ false: colors.border, true: iconColor }}
      thumbColor="#FFF"
      ios_backgroundColor={colors.border}
    />
  </View>
);

// ──────────────────────────────────────────────
// Session timeout chips
// ──────────────────────────────────────────────
const TimeoutChips: React.FC<{
  value: number;
  onChange: (v: number) => void;
  colors: any;
}> = ({ value, onChange, colors }) => {
  const primary = '#10B981';
  const OPTIONS = [
    { label: '15 min', val: 15 },
    { label: '30 min', val: 30 },
    { label: '1 hr',   val: 60 },
    { label: '2 hr',   val: 120 },
  ];
  return (
    <View style={{ paddingHorizontal: 14, paddingBottom: 10, paddingTop: 6 }}>
      <Text
        style={{
          color: colors.textTertiary,
          fontSize: 10,
          fontWeight: '800',
          letterSpacing: 0.8,
          marginBottom: 6,
        }}
      >
        AUTO-LOGOUT AFTER
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {OPTIONS.map(o => (
          <TouchableOpacity
            key={o.val}
            onPress={() => onChange(o.val)}
            activeOpacity={0.85}
            style={[
              {
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 11,
                borderWidth: 1.5,
                backgroundColor: value === o.val ? primary : 'transparent',
                borderColor: value === o.val ? primary : colors.border,
              },
              noShadow,
            ]}
          >
            <Text
              style={{
                fontSize: 11,
                fontWeight: '700',
                color: value === o.val ? '#FFF' : colors.textSecondary,
              }}
            >
              {o.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

// ──────────────────────────────────────────────
// MAIN SCREEN
// ──────────────────────────────────────────────
export const PrivacySettingsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme() as any;
  const { user }   = useAuth()  as any;

  // existing
  const [profileVisible, setProfileVisible] = useState(true);
  const [shareData,      setShareData]      = useState(false);
  const [analytics,      setAnalytics]      = useState(true);
  const [locationAccess, setLocationAccess] = useState(false);
  const [twoFactor,      setTwoFactor]      = useState(false);

  // NEW feature 1 – login alerts
  const [loginAlerts,    setLoginAlerts]    = useState(true);

  // NEW feature 2 – session timeout (minutes)
  const [sessionTimeout, setSessionTimeout] = useState(30);

  const [saving,         setSaving]         = useState(false);

  const fadeA   = useRef(new Animated.Value(0)).current;
  const slideA  = useRef(new Animated.Value(20)).current;
  const footerA = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA,  {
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
    ]).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(footerA, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(footerA, {
          toValue: 0,
          duration: 1200,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, []);

  // realtime load from Firestore
  useEffect(() => {
    if (!user?.uid) return;
    const ref = doc(db, 'users', user.uid);
    const unsub = onSnapshot(
      ref,
      snap => {
        if (!snap.exists()) return;
        const ps = snap.data().privacySettings || {};
        setProfileVisible(Boolean(ps.profileVisible ?? true));
        setShareData(Boolean(ps.shareData ?? false));
        setAnalytics(Boolean(ps.analytics ?? true));
        setLocationAccess(Boolean(ps.locationAccess ?? false));
        setTwoFactor(Boolean(ps.twoFactor ?? false));
        setLoginAlerts(Boolean(ps.loginAlerts ?? true));
        setSessionTimeout(Number(ps.sessionTimeout ?? 30));
      },
      err => console.warn('PrivacySettings listener:', err.message),
    );
    return unsub;
  }, [user?.uid]);

  const saveSettings = useCallback(async () => {
    if (!user?.uid) return;
    setSaving(true);
    try {
      const ref = doc(db, 'users', user.uid);
      await setDoc(
        ref,
        {
          privacySettings: {
            profileVisible,
            shareData,
            analytics,
            locationAccess,
            twoFactor,
            loginAlerts,
            sessionTimeout,
            updatedAt: serverTimestamp(),
          },
        },
        { merge: true },
      );
      Alert.alert('Saved', 'Privacy settings updated successfully.');
    } catch (e: any) {
      Alert.alert('Error', String(e?.message ?? 'Failed to save'));
    } finally {
      setSaving(false);
    }
  }, [
    user?.uid,
    profileVisible,
    shareData,
    analytics,
    locationAccess,
    twoFactor,
    loginAlerts,
    sessionTimeout,
  ]);

  const footerScale = footerA.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.03],
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* header */}
      <LinearGradient
        colors={['#10B981', '#059669']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={S.hdr}
      >
        <View style={S.glow} pointerEvents="none" />
        <View style={S.navRow}>
          <TouchableOpacity
            style={S.backBtn}
            onPress={() => navigation.goBack()}
            activeOpacity={0.85}
          >
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={S.hTitle}>Privacy & Security</Text>
            <Text style={S.hSub}>Control your data & access</Text>
          </View>
          <View style={[S.hdrIcon, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
            <Ionicons name="shield-checkmark" size={22} color="#FFF" />
          </View>
        </View>
      </LinearGradient>

      {/* body */}
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 110 }}
        style={{ opacity: fadeA, transform: [{ translateY: slideA }] }}
      >
        <SectionCard title="Profile Visibility" colors={colors}>
          <ToggleRow
            icon="eye-outline"
            iconColor="#6366F1"
            iconBg="#6366F118"
            title="Public Profile"
            sub="Allow doctors to see your profile"
            value={profileVisible}
            onChange={setProfileVisible}
            colors={colors}
            isLast
          />
        </SectionCard>

        <SectionCard title="Data & Analytics" colors={colors}>
          <ToggleRow
            icon="share-outline"
            iconColor="#F59E0B"
            iconBg="#F59E0B18"
            title="Share Health Data"
            sub="Allow anonymized data sharing"
            value={shareData}
            onChange={setShareData}
            colors={colors}
          />
          <ToggleRow
            icon="bar-chart-outline"
            iconColor="#06B6D4"
            iconBg="#06B6D418"
            title="Usage Analytics"
            sub="Help improve the app"
            value={analytics}
            onChange={setAnalytics}
            colors={colors}
            isLast
          />
        </SectionCard>

        <SectionCard title="Access & Security" colors={colors}>
          <ToggleRow
            icon="location-outline"
            iconColor="#EF4444"
            iconBg="#EF444418"
            title="Location Access"
            sub="For finding nearby doctors"
            value={locationAccess}
            onChange={setLocationAccess}
            colors={colors}
          />
          <ToggleRow
            icon="lock-closed-outline"
            iconColor="#10B981"
            iconBg="#10B98118"
            title="Two-Factor Authentication"
            sub="Extra security on login"
            value={twoFactor}
            onChange={setTwoFactor}
            colors={colors}
          />
          {/* NEW feature 1 – login alerts */}
          <ToggleRow
            icon="alert-circle-outline"
            iconColor="#F97316"
            iconBg="#F9731618"
            title="Login Alerts"
            sub="Notify when a new device logs into your account"
            value={loginAlerts}
            onChange={setLoginAlerts}
            colors={colors}
            isLast
          />
        </SectionCard>

        {/* NEW feature 2 – session timeout */}
        <SectionCard title="Session Timeout" colors={colors}>
          <ToggleRow
            icon="time-outline"
            iconColor="#0EA5E9"
            iconBg="#0EA5E918"
            title="Auto Logout"
            sub={`Currently set to ${sessionTimeout} minutes`}
            value={sessionTimeout > 0}
            onChange={v => setSessionTimeout(v ? 30 : 0)}
            colors={colors}
          />
          {sessionTimeout > 0 && (
            <TimeoutChips
              value={sessionTimeout}
              onChange={setSessionTimeout}
              colors={colors}
            />
          )}
        </SectionCard>

        <SectionCard title="Danger Zone" colors={colors}>
          <TouchableOpacity
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 14,
            }}
            onPress={() =>
              Alert.alert(
                'Delete Account',
                'This will permanently delete all your data. Contact support to proceed.',
                [{ text: 'OK' }],
              )
            }
            activeOpacity={0.85}
          >
            <View
              style={[
                {
                  width: 36,
                  height: 36,
                  borderRadius: 11,
                  backgroundColor: '#EF444418',
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                noShadow,
              ]}
            >
              <Ionicons name="trash-outline" size={16} color="#EF4444" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#EF4444', fontSize: 14, fontWeight: '700' }}>
                Delete Account
              </Text>
              <Text
                style={{
                  color: colors.textTertiary,
                  fontSize: 11,
                  marginTop: 2,
                }}
              >
                Permanently remove all your data
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#EF4444" />
          </TouchableOpacity>
        </SectionCard>
      </Animated.ScrollView>

      {/* footer */}
      <Animated.View
        style={[
          S.footer,
          {
            backgroundColor: colors.card ?? colors.surface,
            borderTopColor: colors.border,
            transform: [{ scale: footerScale }],
          },
        ]}
      >
        <TouchableOpacity
          style={{
            borderRadius: 16,
            overflow: 'hidden',
            opacity: saving ? 0.7 : 1,
          }}
          onPress={saveSettings}
          disabled={saving}
          activeOpacity={0.88}
        >
          <LinearGradient
            colors={['#10B981', '#059669']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={S.saveGrad}
          >
            <Ionicons name="shield-checkmark-outline" size={18} color="#FFF" />
            <Text style={S.saveTxt}>{saving ? 'Saving…' : 'Save Settings'}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const S = StyleSheet.create({
  hdr: {
    paddingTop: STATUS_H + 10,
    paddingHorizontal: 18,
    paddingBottom: 22,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
    gap: 0,
  },
  glow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.07)',
    top: -70,
    right: -50,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hdrIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hTitle: { color: '#FFF', fontSize: 18, fontWeight: '900' },
  hSub:   { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 2 },

  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    paddingBottom: IS_IOS ? 32 : 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  saveGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
  },
  saveTxt: { color: '#FFF', fontSize: 15, fontWeight: '900' },
});
