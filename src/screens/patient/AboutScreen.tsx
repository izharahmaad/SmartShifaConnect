// src/screens/patient/AboutScreen.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  Platform,
  StatusBar,
  Easing,
  StyleSheet,
  Linking,
  Share,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { ShifaLogo } from '../../components/ShifaLogo';
import { db } from '../../firebase/config';
import { collection, onSnapshot, query, where, doc } from 'firebase/firestore';

const IS_IOS = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

type AppInfo = {
  appName: string;
  tagline: string;
  version: string;
  build: string;
  lastUpdated: string;
  website: string;
  supportEmail: string;
};

type LiveStats = {
  doctors: number;
  patients: number;
  appointments: number;
  reviews: number;
};

type ContactItem = {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  url: string;
};

type FeatureItem = {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  desc: string;
};

type ChangelogItem = {
  version: string;
  date: string;
  highlights: string[];
};

const DEFAULT_APP_INFO: AppInfo = {
  appName: 'ShifaConnect',
  tagline: 'Smart healthcare access for patients and doctors.',
  version: '1.0.0',
  build: '100',
  lastUpdated: 'March 2026',
  website: 'https://shifaconnect.pk',
  supportEmail: 'hello@shifaconnect.pk',
};

const DEFAULT_FEATURES: FeatureItem[] = [
  {
    id: 'feature_1',
    icon: 'search-outline',
    title: 'Smart Doctor Search',
    desc: 'Find doctors by specialty, city, fee, and live availability.',
  },
  {
    id: 'feature_2',
    icon: 'calendar-outline',
    title: 'Real-Time Booking',
    desc: 'Book appointments with instant schedule visibility.',
  },
  {
    id: 'feature_3',
    icon: 'document-text-outline',
    title: 'Digital Records',
    desc: 'View consultations, notes, and health history in one place.',
  },
  {
    id: 'feature_4',
    icon: 'notifications-outline',
    title: 'Smart Reminders',
    desc: 'Get timely alerts for visits, updates, and app activity.',
  },
  {
    id: 'feature_5',
    icon: 'shield-checkmark-outline',
    title: 'Secure Patient Data',
    desc: 'Protected flows for account access and sensitive information.',
  },
  {
    id: 'feature_6',
    icon: 'heart-outline',
    title: 'Favourite Doctors',
    desc: 'Save doctors and return to them faster in future bookings.',
  },
];

const DEFAULT_CHANGELOG: ChangelogItem[] = [
  {
    version: 'v1.0.0',
    date: 'March 2026',
    highlights: [
      'Premium patient settings experience',
      'Live legal and information screens',
      'Improved booking and profile flows',
      'Cleaner card-based UI across patient screens',
    ],
  },
  {
    version: 'v0.9.0',
    date: 'February 2026',
    highlights: [
      'Core booking and account flows',
      'Firebase real-time sync setup',
      'Notifications and support foundation',
    ],
  },
];

const DEFAULT_CONTACTS: ContactItem[] = [
  {
    id: 'contact_1',
    icon: 'globe-outline',
    label: 'Website',
    value: 'shifaconnect.pk',
    url: 'https://shifaconnect.pk',
  },
  {
    id: 'contact_2',
    icon: 'mail-outline',
    label: 'Email',
    value: 'hello@shifaconnect.pk',
    url: 'mailto:hello@shifaconnect.pk',
  },
  {
    id: 'contact_3',
    icon: 'logo-whatsapp',
    label: 'WhatsApp',
    value: '+92 300 0000000',
    url: 'https://wa.me/923000000000',
  },
  {
    id: 'contact_4',
    icon: 'logo-instagram',
    label: 'Instagram',
    value: '@shifaconnect.pk',
    url: 'https://instagram.com/shifaconnect.pk',
  },
];

const SYSTEM_SERVICES = [
  { id: 'srv_1', label: 'Appointments', sub: 'Booking and schedule management' },
  { id: 'srv_2', label: 'Realtime Sync', sub: 'Live app data through Firebase' },
  { id: 'srv_3', label: 'Authentication', sub: 'Login and account protection' },
  { id: 'srv_4', label: 'Notifications', sub: 'Alerts and reminder delivery' },
];

const AnimatedCounter: React.FC<{
  target: number;
  color: string;
  size?: number;
}> = ({ target, color, size = 22 }) => {
  const anim = useRef(new Animated.Value(0)).current;
  const [val, setVal] = useState(0);

  useEffect(() => {
    const id = anim.addListener(({ value }) => setVal(Math.floor(value)));

    Animated.timing(anim, {
      toValue: target,
      duration: 1600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    return () => {
      anim.removeListener(id);
    };
  }, [anim, target]);

  const display = val >= 1000 ? `${(val / 1000).toFixed(1)}k` : String(val);

  return (
    <Text style={{ color, fontSize: size, fontWeight: '900' }}>
      {display}
    </Text>
  );
};

const SectionLabel: React.FC<{
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
  textColor: string;
}> = ({ title, icon, iconBg, iconColor, textColor }) => (
  <View style={styles.sectionLabelRow}>
    <View style={[styles.sectionLabelIcon, { backgroundColor: iconBg }]}>
      <Ionicons name={icon} size={14} color={iconColor} />
    </View>
    <Text style={[styles.sectionLabelText, { color: textColor }]}>{title}</Text>
  </View>
);

export const AboutScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = (useTheme() as any) || {};

  const primary = colors?.primary || '#6B8F71';
  const primaryDark = colors?.primaryDark || '#5A7A5F';
  const primaryLight = colors?.primaryLight || '#8BAF8F';
  const secondary = colors?.secondary || '#BB8A52';
  const accent = colors?.accent || '#FFBA08';
  const background = colors?.background || '#F8FAF9';
  const surface = colors?.surface || '#FFFFFF';
  const surfaceVariant = colors?.surfaceVariant || '#F0F4F1';
  const text = colors?.text || '#1A1A1A';
  const textSecondary = colors?.textSecondary || '#6B7280';
  const textTertiary = colors?.textTertiary || '#9CA3AF';
  const border = colors?.border || '#E5E7EB';
  const success = colors?.success || '#10B981';
  const shadow = colors?.shadow || 'rgba(0, 0, 0, 0.1)';

  const accentSoft = `${accent}16`;
  const accentSoft2 = `${accent}10`;
  const primarySoft = `${primary}16`;
  const primarySoft2 = `${primary}10`;
  const secondarySoft = `${secondary}16`;

  const [loading, setLoading] = useState(true);
  const [appInfo, setAppInfo] = useState<AppInfo>(DEFAULT_APP_INFO);
  const [stats, setStats] = useState<LiveStats>({
    doctors: 0,
    patients: 0,
    appointments: 0,
    reviews: 0,
  });
  const [liveUsers, setLiveUsers] = useState(0);
  const [expanded, setExpanded] = useState<number | null>(0);
  const [features, setFeatures] = useState<FeatureItem[]>(DEFAULT_FEATURES);
  const [changelog, setChangelog] = useState<ChangelogItem[]>(DEFAULT_CHANGELOG);
  const [contacts, setContacts] = useState<ContactItem[]>(DEFAULT_CONTACTS);

  const fadeA = useRef(new Animated.Value(0)).current;
  const moveA = useRef(new Animated.Value(18)).current;
  const pulseA = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA, {
        toValue: 1,
        duration: 340,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(moveA, {
        toValue: 0,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseA, {
          toValue: 1.18,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseA, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [fadeA, moveA, pulseA]);

  useEffect(() => {
    const unsubDoctors = onSnapshot(
      collection(db, 'doctors'),
      (snap) => setStats((p) => ({ ...p, doctors: snap.size })),
      () => {}
    );

    const unsubPatients = onSnapshot(
      query(collection(db, 'users'), where('role', '==', 'patient')),
      (snap) => setStats((p) => ({ ...p, patients: snap.size })),
      () => {}
    );

    const unsubAppointments = onSnapshot(
      collection(db, 'appointments'),
      (snap) => setStats((p) => ({ ...p, appointments: snap.size })),
      () => {}
    );

    const unsubReviews = onSnapshot(
      collection(db, 'reviews'),
      (snap) => setStats((p) => ({ ...p, reviews: snap.size })),
      () => {}
    );

    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
    const unsubOnline = onSnapshot(
      query(collection(db, 'users'), where('lastSeen', '>=', fiveMinAgo)),
      (snap) => setLiveUsers(snap.size),
      () => {}
    );

    const unsubConfig = onSnapshot(
      doc(db, 'appConfig', 'general'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as any;

          setAppInfo({
            appName: String(data?.appName ?? DEFAULT_APP_INFO.appName),
            tagline: String(data?.tagline ?? DEFAULT_APP_INFO.tagline),
            version: String(data?.version ?? DEFAULT_APP_INFO.version),
            build: String(data?.build ?? DEFAULT_APP_INFO.build),
            lastUpdated: String(data?.lastUpdated ?? DEFAULT_APP_INFO.lastUpdated),
            website: String(data?.website ?? DEFAULT_APP_INFO.website),
            supportEmail: String(data?.supportEmail ?? DEFAULT_APP_INFO.supportEmail),
          });

          if (Array.isArray(data?.aboutFeatures) && data.aboutFeatures.length) {
            setFeatures(
              data.aboutFeatures.map((item: any, index: number) => ({
                id: String(item?.id ?? `feature_${index + 1}`),
                icon: (item?.icon || 'sparkles-outline') as keyof typeof Ionicons.glyphMap,
                title: String(item?.title ?? 'Feature'),
                desc: String(item?.desc ?? ''),
              }))
            );
          }

          if (Array.isArray(data?.changelog) && data.changelog.length) {
            setChangelog(
              data.changelog.map((item: any) => ({
                version: String(item?.version ?? 'v1.0.0'),
                date: String(item?.date ?? ''),
                highlights: Array.isArray(item?.highlights)
                  ? item.highlights.map((h: any) => String(h))
                  : [],
              }))
            );
          }

          if (Array.isArray(data?.contacts) && data.contacts.length) {
            setContacts(
              data.contacts.map((item: any, index: number) => ({
                id: String(item?.id ?? `contact_${index + 1}`),
                icon: (item?.icon || 'globe-outline') as keyof typeof Ionicons.glyphMap,
                label: String(item?.label ?? 'Contact'),
                value: String(item?.value ?? ''),
                url: String(item?.url ?? ''),
              }))
            );
          }
        }

        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    return () => {
      unsubDoctors();
      unsubPatients();
      unsubAppointments();
      unsubReviews();
      unsubOnline();
      unsubConfig();
    };
  }, []);

  const totalPlatformCount = useMemo(() => {
    return stats.doctors + stats.patients + stats.appointments + stats.reviews;
  }, [stats]);

  const handleShare = async () => {
    try {
      await Share.share({
        title: appInfo.appName,
        message: `${appInfo.appName}\n${appInfo.tagline}\n${appInfo.website}`,
      });
    } catch {
      Alert.alert('Error', 'Could not open share options right now.');
    }
  };

  const openLink = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert('Unavailable', 'This link cannot be opened on this device.');
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert('Error', 'Could not open this link right now.');
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: background }]}>
      <Animated.View
        style={{
          opacity: fadeA,
          transform: [{ translateY: moveA }],
        }}
      >
        <LinearGradient
          colors={[accent, '#F4B942', secondary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.header}
        >
          <View style={styles.glow1} pointerEvents="none" />
          <View style={styles.glow2} pointerEvents="none" />

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.navBtn} onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>

            <View style={styles.navTitleWrap}>
              <Text style={styles.navTitle}>About</Text>
            </View>

            <TouchableOpacity style={styles.navBtn} onPress={handleShare}>
              <Ionicons name="share-outline" size={20} color="#FFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.heroCard}>
            <View style={styles.logoWrap}>
              <ShifaLogo size="lg" primaryColor={primary} />
            </View>

            <View style={{ flex: 1 }}>
              <View style={styles.liveRow}>
                <Animated.View
                  style={[
                    styles.livePulse,
                    { backgroundColor: success, transform: [{ scale: pulseA }] },
                  ]}
                />
                <Text style={[styles.liveText, { color: '#5E4600' }]}>
                  {liveUsers} users online now
                </Text>
              </View>

              <Text style={styles.appName}>{appInfo.appName}</Text>
              <Text style={styles.tagline}>{appInfo.tagline}</Text>

              <View style={styles.heroBadgeRow}>
                <View style={[styles.heroBadge, { backgroundColor: `${surface}F2` }]}>
                  <Ionicons name="shield-checkmark-outline" size={12} color={success} />
                  <Text style={[styles.heroBadgeText, { color: primaryDark }]}>Secure</Text>
                </View>

                <View style={[styles.heroBadge, { backgroundColor: `${surface}F2` }]}>
                  <Ionicons name="phone-portrait-outline" size={12} color={primary} />
                  <Text style={[styles.heroBadgeText, { color: primaryDark }]}>
                    v{appInfo.version}
                  </Text>
                </View>

                <View style={[styles.heroBadge, { backgroundColor: `${surface}F2` }]}>
                  <Ionicons name="build-outline" size={12} color={secondary} />
                  <Text style={[styles.heroBadgeText, { color: primaryDark }]}>
                    Build {appInfo.build}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.topStatsRow}>
            <View style={[styles.topStatChip, { backgroundColor: surface }]}>
              <Text style={[styles.topStatValue, { color: text }]}>{totalPlatformCount}</Text>
              <Text style={[styles.topStatLabel, { color: textSecondary }]}>Platform Activity</Text>
            </View>

            <View style={[styles.topStatChip, { backgroundColor: surface }]}>
              <Text style={[styles.topStatValue, { color: primaryDark }]}>{liveUsers}</Text>
              <Text style={[styles.topStatLabel, { color: textSecondary }]}>Live Users</Text>
            </View>

            <View style={[styles.topStatChip, { backgroundColor: surface }]}>
              <Text style={[styles.topStatValue, { color: primaryDark }]}>{appInfo.version}</Text>
              <Text style={[styles.topStatLabel, { color: textSecondary }]}>Version</Text>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={primary} />
          <Text style={[styles.loadingText, { color: textSecondary }]}>
            Loading app information...
          </Text>
        </View>
      ) : (
        <Animated.ScrollView
          style={{ flex: 1, opacity: fadeA }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.block}>
            <SectionLabel
              title="Overview"
              icon="information-circle-outline"
              iconBg={primarySoft}
              iconColor={primary}
              textColor={textSecondary}
            />
            <View
              style={[
                styles.infoCard,
                {
                  backgroundColor: surface,
                  borderColor: border,
                  shadowColor: shadow,
                },
              ]}
            >
              <View style={[styles.infoIconCircle, { backgroundColor: primarySoft }]}>
                <Ionicons name="pulse-outline" size={22} color={primary} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={[styles.infoTitle, { color: text }]}>Mission</Text>
                <Text style={[styles.infoText, { color: textSecondary }]}>
                  {appInfo.appName} helps patients find trusted doctors, manage bookings, review
                  records, and stay connected through a smoother healthcare experience.
                </Text>

                <View style={styles.infoBadgeRow}>
                  <View style={[styles.infoMiniBadge, { backgroundColor: accentSoft2 }]}>
                    <Ionicons name="sparkles-outline" size={12} color={secondary} />
                    <Text style={[styles.infoMiniBadgeText, { color: secondary }]}>Patient First</Text>
                  </View>

                  <View style={[styles.infoMiniBadge, { backgroundColor: primarySoft2 }]}>
                    <Ionicons name="medkit-outline" size={12} color={primary} />
                    <Text style={[styles.infoMiniBadgeText, { color: primaryDark }]}>
                      Healthcare Focus
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.block}>
            <SectionLabel
              title="Quick Actions"
              icon="flash-outline"
              iconBg={accentSoft}
              iconColor={accent}
              textColor={textSecondary}
            />
            <View style={styles.quickActionsRow}>
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => openLink(appInfo.website)}
                style={[
                  styles.quickActionCard,
                  {
                    backgroundColor: surface,
                    borderColor: border,
                  },
                ]}
              >
                <View style={[styles.quickIconCircle, { backgroundColor: primarySoft }]}>
                  <Ionicons name="globe-outline" size={20} color={primary} />
                </View>
                <Text style={[styles.quickActionTitle, { color: text }]}>Website</Text>
                <Text style={[styles.quickActionSub, { color: textSecondary }]}>Open site</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => openLink(`mailto:${appInfo.supportEmail}`)}
                style={[
                  styles.quickActionCard,
                  {
                    backgroundColor: surface,
                    borderColor: border,
                  },
                ]}
              >
                <View style={[styles.quickIconCircle, { backgroundColor: accentSoft }]}>
                  <Ionicons name="mail-outline" size={20} color={secondary} />
                </View>
                <Text style={[styles.quickActionTitle, { color: text }]}>Email</Text>
                <Text style={[styles.quickActionSub, { color: textSecondary }]}>Contact us</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.9}
                onPress={handleShare}
                style={[
                  styles.quickActionCard,
                  {
                    backgroundColor: surface,
                    borderColor: border,
                  },
                ]}
              >
                <View style={[styles.quickIconCircle, { backgroundColor: primarySoft }]}>
                  <Ionicons name="share-social-outline" size={20} color={primary} />
                </View>
                <Text style={[styles.quickActionTitle, { color: text }]}>Share</Text>
                <Text style={[styles.quickActionSub, { color: textSecondary }]}>Send app</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.block}>
            <SectionLabel
              title="Live Platform Stats"
              icon="pulse-outline"
              iconBg={primarySoft}
              iconColor={primary}
              textColor={textSecondary}
            />
            <View style={styles.statsGrid}>
              {[
                {
                  icon: 'people-outline',
                  label: 'Patients',
                  value: stats.patients,
                  toneBg: primarySoft,
                  toneColor: primary,
                  valueColor: text,
                },
                {
                  icon: 'medkit-outline',
                  label: 'Doctors',
                  value: stats.doctors,
                  toneBg: accentSoft,
                  toneColor: secondary,
                  valueColor: text,
                },
                {
                  icon: 'calendar-outline',
                  label: 'Appointments',
                  value: stats.appointments,
                  toneBg: primarySoft,
                  toneColor: primary,
                  valueColor: text,
                },
                {
                  icon: 'star-outline',
                  label: 'Reviews',
                  value: stats.reviews,
                  toneBg: secondarySoft,
                  toneColor: secondary,
                  valueColor: text,
                },
              ].map((item, index) => (
                <View
                  key={index}
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: surface,
                      borderColor: border,
                      shadowColor: shadow,
                    },
                  ]}
                >
                  <View style={[styles.statIconCircle, { backgroundColor: item.toneBg }]}>
                    <Ionicons name={item.icon as any} size={18} color={item.toneColor} />
                  </View>
                  <AnimatedCounter target={item.value} color={item.valueColor} />
                  <Text style={[styles.statCardLabel, { color: textSecondary }]}>{item.label}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.block}>
            <SectionLabel
              title="Core Features"
              icon="apps-outline"
              iconBg={accentSoft}
              iconColor={accent}
              textColor={textSecondary}
            />
            <View
              style={[
                styles.listCard,
                {
                  backgroundColor: surface,
                  borderColor: border,
                },
              ]}
            >
              {features.map((item, index) => (
                <View
                  key={item.id}
                  style={[
                    styles.listRow,
                    index < features.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: border,
                    },
                  ]}
                >
                  <View style={[styles.rowIconCircle, { backgroundColor: primarySoft }]}>
                    <Ionicons name={item.icon} size={16} color={primary} />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: text }]}>{item.title}</Text>
                    <Text style={[styles.rowDesc, { color: textSecondary }]}>{item.desc}</Text>
                  </View>

                  <Ionicons name="checkmark-circle" size={18} color={accent} />
                </View>
              ))}
            </View>
          </View>

          <View style={styles.block}>
            <SectionLabel
              title="System Status"
              icon="server-outline"
              iconBg={primarySoft}
              iconColor={primary}
              textColor={textSecondary}
            />
            <View
              style={[
                styles.listCard,
                {
                  backgroundColor: surface,
                  borderColor: border,
                },
              ]}
            >
              {SYSTEM_SERVICES.map((item, index) => (
                <View
                  key={item.id}
                  style={[
                    styles.listRow,
                    index < SYSTEM_SERVICES.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: border,
                    },
                  ]}
                >
                  <View style={styles.statusDotWrap}>
                    <View style={[styles.statusDotBg, { backgroundColor: `${success}22` }]} />
                    <View style={[styles.statusDot, { backgroundColor: success }]} />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: text }]}>{item.label}</Text>
                    <Text style={[styles.rowDesc, { color: textSecondary }]}>{item.sub}</Text>
                  </View>

                  <View style={[styles.statusBadge, { backgroundColor: `${success}16` }]}>
                    <Text style={[styles.statusBadgeText, { color: success }]}>Operational</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.block}>
            <SectionLabel
              title="Release History"
              icon="git-branch-outline"
              iconBg={accentSoft}
              iconColor={accent}
              textColor={textSecondary}
            />
            {changelog.map((item, index) => {
              const isOpen = expanded === index;
              const isLatest = index === 0;

              return (
                <View key={`${item.version}_${index}`} style={{ marginBottom: 12 }}>
                  <TouchableOpacity activeOpacity={0.9} onPress={() => setExpanded(isOpen ? null : index)}>
                    <View
                      style={[
                        styles.changeHeader,
                        {
                          backgroundColor: isLatest ? surfaceVariant : surface,
                          borderColor: border,
                          borderBottomLeftRadius: isOpen ? 0 : 18,
                          borderBottomRightRadius: isOpen ? 0 : 18,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.versionBadge,
                          { backgroundColor: isLatest ? primary : secondary },
                        ]}
                      >
                        <Text style={styles.versionBadgeText}>{item.version}</Text>
                      </View>

                      <Text style={[styles.changeDate, { color: textSecondary }]}>{item.date}</Text>

                      {isLatest ? (
                        <View style={[styles.latestBadge, { backgroundColor: primarySoft }]}>
                          <Text style={[styles.latestBadgeText, { color: primaryDark }]}>LATEST</Text>
                        </View>
                      ) : null}

                      <Ionicons
                        name={isOpen ? 'chevron-up' : 'chevron-down'}
                        size={17}
                        color={textTertiary}
                      />
                    </View>
                  </TouchableOpacity>

                  {isOpen ? (
                    <View
                      style={[
                        styles.changeBody,
                        {
                          backgroundColor: surface,
                          borderColor: border,
                        },
                      ]}
                    >
                      {item.highlights.map((point, idx) => (
                        <View key={idx} style={styles.pointRow}>
                          <View style={[styles.pointDot, { backgroundColor: accent }]} />
                          <Text style={[styles.pointText, { color: textSecondary }]}>{point}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>

          <View style={styles.block}>
            <SectionLabel
              title="Contact"
              icon="call-outline"
              iconBg={primarySoft}
              iconColor={primary}
              textColor={textSecondary}
            />
            <View
              style={[
                styles.listCard,
                {
                  backgroundColor: surface,
                  borderColor: border,
                },
              ]}
            >
              {contacts.map((item, index) => (
                <TouchableOpacity key={item.id} activeOpacity={0.88} onPress={() => openLink(item.url)}>
                  <View
                    style={[
                      styles.listRow,
                      index < contacts.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: border,
                      },
                    ]}
                  >
                    <View style={[styles.rowIconCircle, { backgroundColor: primarySoft }]}>
                      <Ionicons name={item.icon} size={16} color={primary} />
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={[styles.contactLabel, { color: textTertiary }]}>
                        {item.label.toUpperCase()}
                      </Text>
                      <Text style={[styles.contactValue, { color: text }]}>{item.value}</Text>
                    </View>

                    <Ionicons name="open-outline" size={15} color={textTertiary} />
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <TouchableOpacity activeOpacity={0.9} onPress={handleShare} style={styles.shareWrap}>
            <LinearGradient
              colors={[primaryLight, primary, primaryDark]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.shareBanner}
            >
              <View style={[styles.shareBannerIcon, { backgroundColor: surface }]}>
                <Ionicons name="share-social-outline" size={22} color={primary} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.shareBannerTitle}>Share the app</Text>
                <Text style={styles.shareBannerSub}>
                  Help more people discover trusted healthcare access.
                </Text>
              </View>

              <View style={styles.shareArrowCircle}>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </View>
            </LinearGradient>
          </TouchableOpacity>

          <View style={styles.footer}>
            <View
              style={[
                styles.footerLogoWrap,
                {
                  backgroundColor: surface,
                  borderColor: border,
                },
              ]}
            >
              <ShifaLogo size="md" primaryColor={primary} />
            </View>
            <Text style={[styles.footerName, { color: text }]}>{appInfo.appName}</Text>
            <Text style={[styles.footerMeta, { color: textSecondary }]}>
              Version {appInfo.version} • Build {appInfo.build}
            </Text>
            <Text style={[styles.footerMeta, { color: textSecondary }]}>
              Last updated: {appInfo.lastUpdated}
            </Text>
          </View>
        </Animated.ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },

  header: {
    paddingTop: STATUS_H + 10,
    paddingHorizontal: 18,
    paddingBottom: 24,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    overflow: 'hidden',
  },
  glow1: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(255,255,255,0.13)',
    top: -90,
    right: -60,
  },
  glow2: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255,255,255,0.08)',
    bottom: -35,
    left: -35,
  },

  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  navBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.20)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitleWrap: {
    flex: 1,
    alignItems: 'center',
  },
  navTitle: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '900',
  },

  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  logoWrap: {
    marginRight: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  livePulse: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 7,
  },
  liveText: {
    fontSize: 12,
    fontWeight: '700',
  },
  appName: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: '900',
  },
  tagline: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 8,
    marginBottom: 6,
  },
  heroBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    marginLeft: 6,
  },

  topStatsRow: {
    flexDirection: 'row',
    marginHorizontal: -4,
  },
  topStatChip: {
    flex: 1,
    marginHorizontal: 4,
    borderRadius: 16,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  topStatValue: {
    fontSize: 16,
    fontWeight: '900',
  },
  topStatLabel: {
    fontSize: 10,
    fontWeight: '800',
    marginTop: 3,
    textAlign: 'center',
  },

  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
  },

  scrollContent: {
    padding: 16,
    paddingBottom: 90,
  },
  block: {
    marginBottom: 18,
  },

  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionLabelIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  sectionLabelText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },

  infoCard: {
    flexDirection: 'row',
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  infoIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  infoTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 13,
    lineHeight: 21,
  },
  infoBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
  },
  infoMiniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 8,
    marginBottom: 6,
  },
  infoMiniBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 6,
  },

  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickActionCard: {
    width: '31.5%',
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  quickIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  quickActionTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  quickActionSub: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
  },

  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  statCard: {
    width: '48%',
    marginHorizontal: '1%',
    marginBottom: 12,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  statIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statCardLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'center',
  },

  listCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  rowIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rowTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  rowDesc: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 17,
  },

  statusDotWrap: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  statusDotBg: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginLeft: 10,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },

  changeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  versionBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginRight: 10,
  },
  versionBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FFF',
  },
  changeDate: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  latestBadge: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 10,
  },
  latestBadgeText: {
    fontSize: 9,
    fontWeight: '900',
  },
  changeBody: {
    borderWidth: 1,
    borderTopWidth: 0,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    padding: 14,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  pointDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
    marginRight: 10,
  },
  pointText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
  },

  contactLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  contactValue: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },

  shareWrap: {
    borderRadius: 999,
    overflow: 'hidden',
  },
  shareBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  shareBannerIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  shareBannerTitle: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '900',
  },
  shareBannerSub: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 12,
    marginTop: 2,
  },
  shareArrowCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },

  footer: {
    alignItems: 'center',
    paddingTop: 14,
  },
  footerLogoWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  footerName: {
    fontSize: 18,
    fontWeight: '900',
  },
  footerMeta: {
    fontSize: 12,
    marginTop: 3,
  },
});

export default AboutScreen;
