// src/screens/patient/PatientSettingsScreen.tsx
import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Platform,
  StatusBar,
  Switch,
  Alert,
  Easing,
  ActivityIndicator,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { ShifaLogo } from '../../components/ShifaLogo';
import { db } from '../../firebase/config';
import {
  doc,
  onSnapshot,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
} from 'firebase/firestore';

const IS_IOS = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];
type LanguageCode = 'en' | 'ur';

const toTitleCase = (str: string): string => {
  if (!str || typeof str !== 'string') return '';
  return str
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const PatientAvatar: React.FC<{
  url: string | null;
  initials: string;
  size: number;
}> = ({ url, initials, size }) => {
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
        }}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <View
      style={[
        styles.avatarFallback,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      <Text style={[styles.avatarText, { fontSize: size * 0.38 }]}>{initials}</Text>
    </View>
  );
};

interface SettingRowProps {
  icon: IoniconsName;
  iconColor: string;
  iconBg: string;
  title: string;
  subtitle?: string;
  value?: string;
  isSwitch?: boolean;
  switchValue?: boolean;
  onSwitch?: (v: boolean) => void;
  onPress?: () => void;
  isLast?: boolean;
  isDanger?: boolean;
  colors: any;
  badge?: string;
  loading?: boolean;
}

const SettingRow: React.FC<SettingRowProps> = ({
  icon,
  iconColor,
  iconBg,
  title,
  subtitle,
  value,
  isSwitch,
  switchValue,
  onSwitch,
  onPress,
  isLast,
  isDanger,
  colors,
  badge,
  loading,
}) => {
  const sc = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (isSwitch || loading) return;
    Animated.spring(sc, {
      toValue: 0.97,
      useNativeDriver: true,
      friction: 8,
      tension: 100,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(sc, {
      toValue: 1,
      useNativeDriver: true,
      friction: 6,
      tension: 100,
    }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: sc }] }}>
      <TouchableOpacity
        onPress={isSwitch || loading ? undefined : onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={isSwitch || loading ? 1 : 0.92}
        disabled={isSwitch || loading}
      >
        <View
          style={[
            styles.row,
            !isLast && {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: colors?.border || '#E5E7EB',
            },
          ]}
        >
          <View style={[styles.circularIconWrap, { backgroundColor: iconBg }]}>
            <Ionicons name={icon} size={20} color={iconColor} />
          </View>

          <View style={styles.labels}>
            <Text
              style={[
                styles.title,
                { color: isDanger ? '#EF4444' : colors?.text || '#111827' },
              ]}
            >
              {toTitleCase(title)}
            </Text>

            {!!subtitle && (
              <Text
                style={[
                  styles.sub,
                  { color: colors?.textSecondary || '#6B7280' },
                ]}
              >
                {subtitle}
              </Text>
            )}
          </View>

          <View style={styles.right}>
            {loading ? (
              <ActivityIndicator
                size="small"
                color={colors?.primary || '#6366F1'}
              />
            ) : (
              <>
                {!!badge && (
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: colors?.primary || '#6366F1' },
                    ]}
                  >
                    <Text style={styles.badgeTxt}>{badge}</Text>
                  </View>
                )}

                {!!value && (
                  <Text
                    style={[
                      styles.value,
                      { color: colors?.textSecondary || '#6B7280' },
                    ]}
                  >
                    {value}
                  </Text>
                )}

                {isSwitch ? (
                  <Switch
                    value={!!switchValue}
                    onValueChange={onSwitch}
                    trackColor={{
                      false: colors?.border || '#E5E7EB',
                      true: colors?.primary || '#6366F1',
                    }}
                    thumbColor="#FFF"
                    ios_backgroundColor={colors?.border || '#E5E7EB'}
                  />
                ) : isDanger ? null : (
                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color={colors?.textTertiary || '#9CA3AF'}
                  />
                )}
              </>
            )}
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

interface LanguageToggleProps {
  language: LanguageCode;
  onChange: (code: LanguageCode) => void;
  colors: any;
  t: (key: string) => string;
  loading?: boolean;
}

const LanguageToggle: React.FC<LanguageToggleProps> = ({
  language,
  onChange,
  colors,
  t,
  loading,
}) => {
  const isEN = language === 'en';
  const isUR = language === 'ur';

  return (
    <View style={styles.langToggleContainer}>
      <TouchableOpacity
        activeOpacity={loading ? 1 : 0.85}
        disabled={loading}
        onPress={() => onChange('en')}
        style={[
          styles.langPill,
          {
            borderColor: isEN
              ? colors?.primary || '#6366F1'
              : colors?.border || '#E5E7EB',
            backgroundColor: isEN
              ? `${colors?.primary || '#6366F1'}18`
              : 'transparent',
            opacity: loading ? 0.6 : 1,
          },
        ]}
      >
        <Text
          style={[
            styles.langText,
            {
              color: isEN
                ? colors?.primary || '#6366F1'
                : colors?.textSecondary || '#6B7280',
            },
          ]}
        >
          {t('settings.english') || 'English'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={loading ? 1 : 0.85}
        disabled={loading}
        onPress={() => onChange('ur')}
        style={[
          styles.langPill,
          {
            borderColor: isUR
              ? colors?.primary || '#6366F1'
              : colors?.border || '#E5E7EB',
            backgroundColor: isUR
              ? `${colors?.primary || '#6366F1'}18`
              : 'transparent',
            opacity: loading ? 0.6 : 1,
          },
        ]}
      >
        <Text
          style={[
            styles.langText,
            {
              color: isUR
                ? colors?.primary || '#6366F1'
                : colors?.textSecondary || '#6B7280',
            },
          ]}
        >
          {t('settings.urdu') || 'Urdu'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

interface SectionCardProps {
  title: string;
  children: React.ReactNode;
  colors: any;
  isDark?: boolean;
}

const SectionCard: React.FC<SectionCardProps> = ({
  title,
  children,
  colors,
  isDark,
}) => {
  return (
    <View style={styles.sectionWrap}>
      <Text
        style={[
          styles.sectionLabel,
          { color: colors?.textTertiary || '#9CA3AF' },
        ]}
      >
        {toTitleCase(title)}
      </Text>

      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: colors?.card || colors?.surface || '#FFFFFF',
            borderColor: colors?.border || '#E5E7EB',
            shadowColor: isDark ? '#000' : colors?.shadow || '#000',
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
};

export const PatientSettingsScreen: React.FC<{ navigation?: any }> = ({ navigation }) => {
  const themeContext = useTheme() as any;
  const authContext = useAuth() as any;
  const langContext = useLanguage() as any;

  const [userData, setUserData] = useState<any>(null);
  const [stats, setStats] = useState({
    appointments: 0,
    upcoming: 0,
    completed: 0,
    savedDoctors: 0,
  });
  const [loading, setLoading] = useState(true);
  const [langLoading, setLangLoading] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(28)).current;
  const headerScale = useRef(new Animated.Value(0.97)).current;
  const footerFade = useRef(new Animated.Value(0)).current;
  const logoutScale = useRef(new Animated.Value(1)).current;

  if (!themeContext || !authContext || !langContext) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: '#F3F4F6' }]}>
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={[styles.loadingText, { color: '#6B7280' }]}>
          Loading Settings...
        </Text>
      </View>
    );
  }

  const { colors, theme, toggleTheme } = themeContext;
  const { user: authUser, firebaseUser, logout } = authContext;
  const { language, changeLanguage, isRTL, t } = langContext;
  const isDark = theme === 'dark';

  useEffect(() => {
    if (!authUser?.uid) {
      setLoading(false);
      return;
    }

    const userRef = doc(db, 'users', authUser.uid);

    const unsubscribe = onSnapshot(
      userRef,
      async snapshot => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          setUserData(data);

          try {
            const appointmentsQuery = query(
              collection(db, 'appointments'),
              where('patientId', '==', authUser.uid)
            );
            const appointmentsSnap = await getDocs(appointmentsQuery);
            const appointments = appointmentsSnap.docs.map(item => item.data());

            const upcoming = appointments.filter(
              (a: any) => a.status === 'scheduled' || a.status === 'pending'
            ).length;

            const completed = appointments.filter(
              (a: any) => a.status === 'completed'
            ).length;

            const savedDocs = Array.isArray(data.savedDoctors)
              ? data.savedDoctors.length
              : 0;

            setStats({
              appointments: appointments.length,
              upcoming,
              completed,
              savedDoctors: savedDocs,
            });
          } catch (error) {
            console.error('Error fetching appointments:', error);
          }
        }

        setLoading(false);
      },
      error => {
        console.error('Error fetching user data:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [authUser?.uid]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 9,
        tension: 60,
        useNativeDriver: true,
      }),
      Animated.spring(headerScale, {
        toValue: 1,
        friction: 8,
        tension: 60,
        useNativeDriver: true,
      }),
      Animated.timing(footerFade, {
        toValue: 1,
        duration: 700,
        delay: 250,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim, headerScale, footerFade]);

  const getUserName = () => {
    const name =
      userData?.fullName ||
      userData?.name ||
      authUser?.fullName ||
      authUser?.name ||
      firebaseUser?.displayName ||
      firebaseUser?.email?.split('@')[0] ||
      t('auth.patient') ||
      'Patient';

    return String(name);
  };

  const getUserEmail = () => {
    return String(userData?.email || authUser?.email || firebaseUser?.email || '');
  };

  const getUserPhone = () => {
    return String(userData?.phone || userData?.phoneNumber || userData?.mobile || '');
  };

  const getPhotoURL = () => {
    return userData?.photoURL || null;
  };

  const userName = getUserName();
  const userEmail = getUserEmail();
  const userPhone = getUserPhone();
  const photoURL = getPhotoURL();

  const getInitials = (name: string) => {
    if (!name || typeof name !== 'string') return 'P';
    return (
      name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map(w => w.charAt(0).toUpperCase())
        .join('') || 'P'
    );
  };

  const initials = getInitials(userName);

  const navigateTo = useCallback(
    (screen: string, params?: any) => {
      if (!navigation?.navigate) return;
      navigation.navigate(screen, params);
    },
    [navigation]
  );

  const handleLogout = useCallback(() => {
    Animated.sequence([
      Animated.timing(logoutScale, {
        toValue: 0.96,
        duration: 90,
        useNativeDriver: true,
      }),
      Animated.timing(logoutScale, {
        toValue: 1,
        duration: 90,
        useNativeDriver: true,
      }),
    ]).start();

    Alert.alert(
      toTitleCase(t('common.logout') || 'Logout'),
      'Are you sure you want to sign out?',
      [
        { text: t('common.cancel') || 'Cancel', style: 'cancel' },
        {
          text: t('common.logout') || 'Logout',
          style: 'destructive',
          onPress: () => {
            if (logout && typeof logout === 'function') logout();
          },
        },
      ]
    );
  }, [logout, t, logoutScale]);

  const handleLanguageChange = useCallback(
    async (code: LanguageCode) => {
      if (code === language || langLoading) return;

      setLangLoading(true);
      try {
        if (changeLanguage && typeof changeLanguage === 'function') {
          await changeLanguage(code);
        }

        if (authUser?.uid) {
          await updateDoc(doc(db, 'users', authUser.uid), {
            preferredLanguage: code,
            updatedAt: new Date(),
          });
        }
      } catch {
        Alert.alert('Error', 'Could not change language right now.');
      } finally {
        setLangLoading(false);
      }
    },
    [language, langLoading, changeLanguage, authUser?.uid]
  );

  const handleThemeToggle = useCallback(async () => {
    if (toggleTheme && typeof toggleTheme === 'function') {
      toggleTheme();
    }

    if (authUser?.uid) {
      try {
        await updateDoc(doc(db, 'users', authUser.uid), {
          preferredTheme: isDark ? 'light' : 'dark',
          updatedAt: new Date(),
        });
      } catch (e) {
        console.error('Error saving theme preference:', e);
      }
    }
  }, [toggleTheme, authUser?.uid, isDark]);

  const statsData: { icon: IoniconsName; label: string; val: string }[] = [
    { icon: 'calendar-outline', label: 'Appointments', val: String(stats.appointments || 0) },
    { icon: 'time-outline', label: 'Upcoming', val: String(stats.upcoming || 0) },
    { icon: 'checkmark-done-outline', label: 'Completed', val: String(stats.completed || 0) },
  ];

  if (loading) {
    return (
      <View
        style={[
          styles.loadingContainer,
          { backgroundColor: colors?.background || '#FFFFFF' },
        ]}
      >
        <ActivityIndicator size="large" color={colors?.primary || '#6366F1'} />
        <Text
          style={[
            styles.loadingText,
            { color: colors?.textSecondary || '#6B7280' },
          ]}
        >
          Loading Settings...
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors?.background || '#FFFFFF' }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors?.background || '#FFFFFF'}
        translucent
      />

      <Animated.View style={{ transform: [{ scale: headerScale }] }}>
        <LinearGradient
          colors={[
            colors?.primary || '#6366F1',
            colors?.primaryDark || '#4F46E5',
            `${colors?.accent || '#F59E0B'}CC`,
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.header}
        >
          <View style={styles.glow1} pointerEvents="none" />
          <View style={styles.glow2} pointerEvents="none" />
          <View style={styles.glow3} pointerEvents="none" />

          <View style={[styles.profileRow, isRTL && styles.rtlRow]}>
            <View style={styles.avatarContainer}>
              <View style={styles.avatarOuter}>
                <PatientAvatar url={photoURL} initials={initials} size={78} />
              </View>
              <View
                style={[
                  styles.onlineIndicator,
                  { borderColor: colors?.primary || '#6366F1' },
                ]}
              />
            </View>

            <View style={styles.profileInfo}>
              <Text style={[styles.profileName, isRTL && styles.rtlText]} numberOfLines={1}>
                {toTitleCase(userName)}
              </Text>

              {!!userEmail && (
                <Text style={[styles.profileEmail, isRTL && styles.rtlText]} numberOfLines={1}>
                  {userEmail}
                </Text>
              )}

              {!!userPhone && (
                <Text style={[styles.profilePhone, isRTL && styles.rtlText]} numberOfLines={1}>
                  {userPhone}
                </Text>
              )}

              <View style={[styles.roleBadge, isRTL && styles.rtlBadge]}>
                <Ionicons name="person-circle" size={12} color="#FFF" />
                <Text style={styles.roleText}>{t('auth.patient') || 'Patient'}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.editButton}
              onPress={() => navigateTo('EditProfile')}
              activeOpacity={0.88}
            >
              <Ionicons name="create-outline" size={18} color="#FFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.statsRow}>
            {statsData.map((stat, index) => (
              <View key={index} style={styles.statChip}>
                <Ionicons name={stat.icon} size={16} color="rgba(255,255,255,0.9)" />
                <Text style={styles.statValue}>{stat.val}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>
      </Animated.View>

      <Animated.View
        style={[
          styles.body,
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
        ]}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <SectionCard title={t('settings.theme') || 'Theme'} colors={colors} isDark={isDark}>
            <SettingRow
              icon={isDark ? 'moon' : 'sunny'}
              iconColor={isDark ? '#A78BFA' : '#FBBF24'}
              iconBg={isDark ? 'rgba(167,139,250,0.18)' : 'rgba(251,191,36,0.18)'}
              title={isDark ? 'Dark Mode' : 'Light Mode'}
              subtitle={isDark ? 'Dark theme active' : 'Light theme active'}
              isSwitch
              switchValue={isDark}
              onSwitch={handleThemeToggle}
              colors={colors}
            />

            <View
              style={[
                styles.langRow,
                { borderTopColor: colors?.border || '#E5E7EB' },
              ]}
            >
              <View
                style={[
                  styles.circularIconWrap,
                  { backgroundColor: 'rgba(6,182,212,0.16)' },
                ]}
              >
                <Ionicons name="language-outline" size={20} color="#06B6D4" />
              </View>

              <View style={styles.labels}>
                <Text style={[styles.title, { color: colors?.text || '#111827' }]}>
                  {t('settings.language') || 'Language'}
                </Text>
                <Text style={[styles.sub, { color: colors?.textSecondary || '#6B7280' }]}>
                  English / Urdu
                </Text>
              </View>

              <LanguageToggle
                language={(language as LanguageCode) || 'en'}
                onChange={handleLanguageChange}
                colors={colors}
                t={t}
                loading={langLoading}
              />
            </View>
          </SectionCard>

          <SectionCard title={t('settings.title') || 'Settings'} colors={colors} isDark={isDark}>
            <SettingRow
              icon="person-outline"
              iconColor="#6366F1"
              iconBg="rgba(99,102,241,0.16)"
              title="Edit Profile"
              subtitle="Update personal information and profile photo"
              onPress={() => navigateTo('EditProfile')}
              colors={colors}
            />
            <SettingRow
              icon="notifications-outline"
              iconColor="#F59E0B"
              iconBg="rgba(245,158,11,0.16)"
              title="Notifications"
              subtitle="Manage alert preferences"
              badge="ON"
              onPress={() => navigateTo('NotificationSettings')}
              colors={colors}
            />
            <SettingRow
              icon="lock-closed-outline"
              iconColor="#10B981"
              iconBg="rgba(16,185,129,0.16)"
              title="Privacy"
              subtitle="Password and security"
              onPress={() => navigateTo('PrivacySettings')}
              colors={colors}
            />
            <SettingRow
              icon="card-outline"
              iconColor="#06B6D4"
              iconBg="rgba(6,182,212,0.16)"
              title="Payment Methods"
              subtitle="Manage payment options"
              onPress={() => navigateTo('PaymentMethods')}
              isLast
              colors={colors}
            />
          </SectionCard>

          <SectionCard title="Medical Records" colors={colors} isDark={isDark}>
            <SettingRow
              icon="document-text-outline"
              iconColor="#8B5CF6"
              iconBg="rgba(139,92,246,0.16)"
              title="Medical History"
              subtitle="View health records"
              onPress={() => navigateTo('MedicalRecords')}
              colors={colors}
            />
            <SettingRow
              icon="heart-outline"
              iconColor="#EF4444"
              iconBg="rgba(239,68,68,0.16)"
              title="Saved Doctors"
              subtitle={`${stats.savedDoctors} doctors saved`}
              onPress={() => navigateTo('SavedDoctors')}
              isLast
              colors={colors}
            />
          </SectionCard>

          <SectionCard title="Support & Info" colors={colors} isDark={isDark}>
            <SettingRow
              icon="help-circle-outline"
              iconColor="#06B6D4"
              iconBg="rgba(6,182,212,0.16)"
              title="Help & Support"
              subtitle="FAQ and contact us"
              onPress={() => navigateTo('HelpSupport')}
              colors={colors}
            />
            <SettingRow
              icon="document-outline"
              iconColor="#6366F1"
              iconBg="rgba(99,102,241,0.16)"
              title="Terms"
              subtitle="Terms and conditions"
              onPress={() => navigateTo('Terms')}
              colors={colors}
            />
            <SettingRow
              icon="shield-outline"
              iconColor="#10B981"
              iconBg="rgba(16,185,129,0.16)"
              title="Privacy Policy"
              subtitle="Read app privacy policy"
              onPress={() => navigateTo('PrivacyPolicy')}
              colors={colors}
            />
            <SettingRow
              icon="information-circle-outline"
              iconColor="#F59E0B"
              iconBg="rgba(245,158,11,0.16)"
              title="About"
              subtitle="About the app"
              value="v1.0.0"
              onPress={() => navigateTo('About')}
              isLast
              colors={colors}
            />
          </SectionCard>

          <Animated.View style={{ transform: [{ scale: logoutScale }] }}>
            <TouchableOpacity
              onPress={handleLogout}
              activeOpacity={0.88}
              style={styles.logoutContainer}
            >
              <LinearGradient
                colors={['#EF4444', '#DC2626']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.logoutGradient}
              >
                <View style={styles.logoutContent}>
                  <View style={styles.logoutIconCircle}>
                    <Ionicons name="log-out-outline" size={22} color="#EF4444" />
                  </View>

                  <View style={styles.logoutTextContainer}>
                    <Text style={styles.logoutTitle}>Logout</Text>
                    <Text style={styles.logoutSubtitle}>Securely sign out of your account</Text>
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color="rgba(255,255,255,0.78)"
                  />
                </View>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>

          <Animated.View style={[styles.footer, { opacity: footerFade }]}>
            <View
              style={[
                styles.footerLogoRing,
                {
                  borderColor: `${colors?.primary || '#6366F1'}30`,
                },
              ]}
            >
              <ShifaLogo size="lg" primaryColor={colors?.primary || '#6366F1'} />
            </View>

            <Text style={[styles.footerName, { color: colors?.text || '#111827' }]}>
              ShifaConnect
            </Text>

            <Text
              style={[
                styles.footerTagline,
                { color: colors?.textSecondary || '#6B7280' },
              ]}
            >
              Smart Healing, Connected Care
            </Text>

            <View
              style={[
                styles.simpleVersionRow,
                {
                  borderColor: `${colors?.primary || '#6366F1'}18`,
                },
              ]}
            >
              <View
                style={[
                  styles.simpleVersionLogoBox,
                  {
                    backgroundColor: `${colors?.primary || '#6366F1'}10`,
                    borderColor: `${colors?.primary || '#6366F1'}18`,
                  },
                ]}
              >
                <View style={styles.simpleVersionLogoScale}>
                  <ShifaLogo size="md" primaryColor={colors?.primary || '#6366F1'} />
                </View>
              </View>

              <Text
                style={[
                  styles.simpleVersionText,
                  { color: colors?.textSecondary || '#6B7280' },
                ]}
              >
                ShifaConnect Version 1.0.0
              </Text>
            </View>

            <Text
              style={[
                styles.copyright,
                { color: colors?.textTertiary || '#9CA3AF' },
              ]}
            >
              © 2026 ShifaConnect. All Rights Reserved.
            </Text>
          </Animated.View>
        </ScrollView>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 15,
    fontWeight: '700',
  },

  header: {
    paddingTop: STATUS_H + 14,
    paddingHorizontal: 16,
    paddingBottom: 22,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    overflow: 'hidden',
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
    width: 145,
    height: 145,
    borderRadius: 72.5,
    backgroundColor: 'rgba(255,255,255,0.05)',
    bottom: -40,
    left: -25,
  },
  glow3: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255,255,255,0.05)',
    top: 55,
    left: 120,
  },

  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 18,
  },
  rtlRow: {
    flexDirection: 'row-reverse',
  },
  avatarContainer: {
    position: 'relative',
  },
  avatarOuter: {
    width: 86,
    height: 86,
    borderRadius: 43,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.24)',
    overflow: 'hidden',
  },
  avatarFallback: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFF',
    fontWeight: '900',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 3,
    right: 3,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#4ADE80',
    borderWidth: 2.5,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '900',
  },
  profileEmail: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 12.5,
    marginTop: 4,
  },
  profilePhone: {
    color: 'rgba(255,255,255,0.70)',
    fontSize: 12,
    marginTop: 2,
  },
  rtlText: {
    textAlign: 'right',
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginTop: 8,
  },
  rtlBadge: {
    alignSelf: 'flex-end',
    flexDirection: 'row-reverse',
  },
  roleText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
  },
  editButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statChip: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 11,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  statValue: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '900',
    marginTop: 3,
  },
  statLabel: {
    color: 'rgba(255,255,255,0.76)',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },

  body: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 80,
  },

  sectionWrap: {
    marginBottom: 22,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.05,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginLeft: 4,
  },
  sectionCard: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 14,
    gap: 12,
  },
  circularIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labels: {
    flex: 1,
  },
  title: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  sub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  value: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeTxt: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '900',
  },

  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 14,
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  langToggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  langPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  langText: {
    fontSize: 11.5,
    fontWeight: '800',
  },

  logoutContainer: {
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: 24,
  },
  logoutGradient: {
    padding: 18,
  },
  logoutContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  logoutIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutTextContainer: {
    flex: 1,
  },
  logoutTitle: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '900',
  },
  logoutSubtitle: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 12,
    marginTop: 2,
  },

  footer: {
    alignItems: 'center',
    paddingTop: 4,
    paddingBottom: 4,
  },
  footerLogoRing: {
    width: 122,
    height: 122,
    borderRadius: 61,
    borderWidth: 2.2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    backgroundColor: 'transparent',
  },
  footerName: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  footerTagline: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },

  simpleVersionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    marginTop: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    gap: 8,
  },
  simpleVersionLogoBox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    overflow: 'hidden',
  },
  simpleVersionLogoScale: {
    transform: [{ scale: 0.42 }],
  },
  simpleVersionText: {
    fontSize: 12.5,
    fontWeight: '700',
  },

  copyright: {
    fontSize: 11,
    fontWeight: '600',
  },
});

export default PatientSettingsScreen;
