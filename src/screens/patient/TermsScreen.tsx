// src/screens/patient/TermsScreen.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  StatusBar,
  Animated,
  Easing,
  ActivityIndicator,
  ScrollView,
  TextInput,
  Share,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { doc, onSnapshot } from 'firebase/firestore';
import { useTheme } from '../../context/ThemeContext';
import { db } from '../../firebase/config';

const IS_IOS = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

type TermsSection = {
  id: string;
  title: string;
  body: string;
  icon: keyof typeof Ionicons.glyphMap;
};

type TermsContent = {
  title: string;
  subtitle: string;
  version: string;
  effectiveDate: string;
  summary: string;
  sections: TermsSection[];
  updatedAt?: any;
};

const DEFAULT_TERMS: TermsContent = {
  title: 'Terms of Service',
  subtitle: 'Please read these terms carefully before using the app.',
  version: 'v1.0',
  effectiveDate: '01 March 2026',
  summary:
    'These terms explain how you can use appointments, records, payments, and support features inside the app.',
  sections: [
    {
      id: 'intro',
      title: 'Using the App',
      body:
        'The app provides healthcare-related digital features such as doctor discovery, appointment booking, records viewing, and support access. You agree to use the app lawfully and responsibly.',
      icon: 'apps-outline',
    },
    {
      id: 'account',
      title: 'Account Responsibility',
      body:
        'You are responsible for maintaining accurate account information and protecting access to your account. Please do not share your login credentials with anyone else.',
      icon: 'person-outline',
    },
    {
      id: 'appointments',
      title: 'Appointments and Cancellations',
      body:
        'Appointment availability depends on doctor schedules, clinic rules, and app status. Cancellation or rescheduling may vary according to doctor or clinic policy.',
      icon: 'calendar-outline',
    },
    {
      id: 'payments',
      title: 'Payments and Charges',
      body:
        'Consultation fees, payment methods, and other charges may vary by doctor or clinic. Review payment details carefully before confirming a booking.',
      icon: 'card-outline',
    },
    {
      id: 'privacy',
      title: 'Privacy and Security',
      body:
        'The app uses authenticated access and secure workflows. Users should also protect their device and avoid sharing sensitive personal information publicly.',
      icon: 'shield-checkmark-outline',
    },
    {
      id: 'changes',
      title: 'Changes to Terms',
      body:
        'These terms may be updated from time to time. Continued use of the app after updates means you accept the revised version.',
      icon: 'refresh-outline',
    },
  ],
};

const ALLOWED_ICONS: Array<keyof typeof Ionicons.glyphMap> = [
  'apps-outline',
  'person-outline',
  'calendar-outline',
  'card-outline',
  'shield-checkmark-outline',
  'refresh-outline',
  'document-text-outline',
  'lock-closed-outline',
  'information-circle-outline',
  'help-circle-outline',
];

const normalizeSections = (value: any): TermsSection[] => {
  if (!Array.isArray(value)) return DEFAULT_TERMS.sections;

  const list = value
    .map((item: any, index: number) => {
      const icon = String(item?.icon ?? 'document-text-outline') as keyof typeof Ionicons.glyphMap;

      return {
        id: String(item?.id ?? `section_${index + 1}`),
        title: String(item?.title ?? '').trim(),
        body: String(item?.body ?? item?.content ?? '').trim(),
        icon: ALLOWED_ICONS.includes(icon) ? icon : 'document-text-outline',
      };
    })
    .filter((item: TermsSection) => item.title.length > 0 && item.body.length > 0);

  return list.length ? list : DEFAULT_TERMS.sections;
};

const getUpdatedLabel = (value: any): string => {
  if (!value) return 'Live document';

  let date: Date | null = null;

  if (typeof value?.toDate === 'function') {
    date = value.toDate();
  } else if (typeof value?.seconds === 'number') {
    date = new Date(value.seconds * 1000);
  } else {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }

  if (!date) return 'Live document';

  return `Updated ${date.toLocaleDateString()}`;
};

const TermsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = (useTheme() as any) || {};

  const [loading, setLoading] = useState(true);
  const [terms, setTerms] = useState<TermsContent>(DEFAULT_TERMS);
  const [search, setSearch] = useState('');
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({ intro: true });

  const fadeA = useRef(new Animated.Value(0)).current;
  const moveA = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA, {
        toValue: 1,
        duration: 320,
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
  }, [fadeA, moveA]);

  useEffect(() => {
    const ref = doc(db, 'config', 'termsScreen');

    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as any;
          const sections = normalizeSections(data?.sections);

          setTerms({
            title: String(data?.title ?? DEFAULT_TERMS.title),
            subtitle: String(data?.subtitle ?? DEFAULT_TERMS.subtitle),
            version: String(data?.version ?? DEFAULT_TERMS.version),
            effectiveDate: String(data?.effectiveDate ?? DEFAULT_TERMS.effectiveDate),
            summary: String(data?.summary ?? DEFAULT_TERMS.summary),
            sections,
            updatedAt: data?.updatedAt,
          });

          setExpandedMap((prev) =>
            Object.keys(prev).length ? prev : sections[0] ? { [sections[0].id]: true } : {}
          );
        } else {
          setTerms(DEFAULT_TERMS);
          setExpandedMap({ intro: true });
        }

        setLoading(false);
      },
      () => {
        setTerms(DEFAULT_TERMS);
        setExpandedMap({ intro: true });
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return terms.sections;

    return terms.sections.filter((item) => {
      return (
        item.title.toLowerCase().includes(q) ||
        item.body.toLowerCase().includes(q)
      );
    });
  }, [terms.sections, search]);

  const updatedLabel = useMemo(() => getUpdatedLabel(terms.updatedAt), [terms.updatedAt]);

  const openCount = filteredSections.filter((item) => expandedMap[item.id]).length;
  const allExpanded =
    filteredSections.length > 0 && filteredSections.every((item) => expandedMap[item.id]);

  const toggleSection = (id: string) => {
    setExpandedMap((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleExpandCollapseAll = () => {
    const next: Record<string, boolean> = {};
    filteredSections.forEach((item) => {
      next[item.id] = !allExpanded;
    });
    setExpandedMap((prev) => ({ ...prev, ...next }));
  };

  const handleShare = async () => {
    try {
      await Share.share({
        title: terms.title,
        message: `${terms.title}\n${terms.version}\n${terms.effectiveDate}\n\n${terms.summary}`,
      });
    } catch {
      Alert.alert('Error', 'Could not open share options right now.');
    }
  };

  const purple = '#8B5CF6';
  const purpleDark = '#7C3AED';
  const purpleDeep = '#6D28D9';

  return (
    <View style={{ flex: 1, backgroundColor: colors?.background || '#F8FAFC' }}>
      <Animated.View
        style={{
          opacity: fadeA,
          transform: [{ translateY: moveA }],
        }}
      >
        <LinearGradient
          colors={[purple, purpleDark, purpleDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.header}
        >
          <View style={styles.glow} pointerEvents="none" />

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>{terms.title}</Text>
              <View style={styles.liveRow}>
                <Text style={styles.headerSub}>{updatedLabel}</Text>
                <View style={styles.liveBadge}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>LIVE</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity style={[styles.backBtn, styles.docBtn]} onPress={handleShare}>
              <Ionicons name="share-social-outline" size={20} color="#FFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={18} color="rgba(255,255,255,0.78)" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search section, rules, policy"
              placeholderTextColor="rgba(255,255,255,0.65)"
              style={styles.searchInput}
            />
            {search.length > 0 ? (
              <TouchableOpacity onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={18} color="rgba(255,255,255,0.85)" />
              </TouchableOpacity>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={handleExpandCollapseAll}
              style={styles.filterChip}
            >
              <Ionicons
                name={allExpanded ? 'contract-outline' : 'expand-outline'}
                size={13}
                color="#F5F3FF"
                style={{ marginRight: 6 }}
              />
              <Text style={styles.filterChipText}>
                {allExpanded ? 'Collapse All' : 'Expand All'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.9}
              onPress={handleShare}
              style={styles.filterChip}
            >
              <Ionicons
                name="share-social-outline"
                size={13}
                color="#F5F3FF"
                style={{ marginRight: 6 }}
              />
              <Text style={styles.filterChipText}>Share</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => navigation.navigate('PrivacyPolicy')}
              style={styles.filterChip}
            >
              <Ionicons
                name="shield-outline"
                size={13}
                color="#F5F3FF"
                style={{ marginRight: 6 }}
              />
              <Text style={styles.filterChipText}>Privacy Policy</Text>
            </TouchableOpacity>
          </ScrollView>

          <View style={styles.statsRow}>
            <View style={styles.statChip}>
              <Ionicons name="layers-outline" size={15} color="#DDD6FE" />
              <Text style={[styles.statValue, { color: '#DDD6FE' }]}>
                {filteredSections.length}
              </Text>
              <Text style={styles.statLabel}>Sections</Text>
            </View>

            <View style={styles.statChip}>
              <Ionicons name="eye-outline" size={15} color="#C4B5FD" />
              <Text style={[styles.statValue, { color: '#C4B5FD' }]}>{openCount}</Text>
              <Text style={styles.statLabel}>Open</Text>
            </View>

            <View style={styles.statChip}>
              <Ionicons name="document-text-outline" size={15} color="#FDE68A" />
              <Text style={[styles.statValue, { color: '#FDE68A' }]}>{terms.version}</Text>
              <Text style={styles.statLabel}>Version</Text>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text
            style={[
              styles.loadingText,
              { color: colors?.textSecondary || '#6B7280' },
            ]}
          >
            Loading terms...
          </Text>
        </View>
      ) : (
        <Animated.View style={{ flex: 1, opacity: fadeA }}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
          >
            <View
              style={[
                styles.summaryCard,
                {
                  backgroundColor: colors?.card || colors?.surface || '#FFFFFF',
                  borderColor: colors?.border || '#E5E7EB',
                },
              ]}
            >
              <View style={[styles.summaryIconWrap, { backgroundColor: '#8B5CF618' }]}>
                <Ionicons name="document-text-outline" size={18} color="#8B5CF6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.summaryTitle, { color: colors?.text || '#111827' }]}>
                  Summary
                </Text>
                <Text
                  style={[
                    styles.summaryText,
                    { color: colors?.textSecondary || '#6B7280' },
                  ]}
                >
                  {terms.summary}
                </Text>
              </View>
            </View>

            {filteredSections.length > 0 ? (
              filteredSections.map((item, index) => {
                const expanded = !!expandedMap[item.id];

                return (
                  <Animated.View
                    key={item.id}
                    style={{
                      opacity: fadeA,
                      transform: [
                        {
                          translateY: fadeA.interpolate({
                            inputRange: [0, 1],
                            outputRange: [12 + index * 2, 0],
                          }),
                        },
                      ],
                      marginBottom: 14,
                    }}
                  >
                    <TouchableOpacity activeOpacity={0.92} onPress={() => toggleSection(item.id)}>
                      <View
                        style={[
                          styles.card,
                          {
                            backgroundColor: colors?.card || colors?.surface || '#FFFFFF',
                            borderColor: colors?.border || '#E5E7EB',
                          },
                        ]}
                      >
                        <View style={[styles.colorBar, { backgroundColor: '#8B5CF6' }]} />

                        <View style={styles.cardInner}>
                          <View style={styles.cardHeader}>
                            <View style={[styles.iconWrap, { backgroundColor: '#8B5CF618' }]}>
                              <Ionicons name={item.icon} size={18} color="#8B5CF6" />
                            </View>

                            <View style={styles.headerTextWrap}>
                              <Text
                                style={[styles.sectionTitle, { color: colors?.text || '#111827' }]}
                                numberOfLines={1}
                              >
                                {item.title}
                              </Text>
                              <Text
                                style={[
                                  styles.dateText,
                                  {
                                    color:
                                      colors?.textTertiary ||
                                      colors?.textSecondary ||
                                      '#6B7280',
                                  },
                                ]}
                                numberOfLines={1}
                              >
                                {terms.effectiveDate}
                              </Text>
                            </View>

                            <View style={[styles.badge, { backgroundColor: '#8B5CF618' }]}>
                              <Ionicons
                                name={expanded ? 'chevron-up' : 'chevron-down'}
                                size={14}
                                color="#8B5CF6"
                              />
                            </View>
                          </View>

                          <View
                            style={[
                              styles.divider,
                              { backgroundColor: colors?.border || '#E5E7EB' },
                            ]}
                          />

                          <View style={styles.infoRow}>
                            <View style={[styles.smallIconCircle, { backgroundColor: '#8B5CF618' }]}>
                              <Ionicons name="sparkles-outline" size={13} color="#8B5CF6" />
                            </View>
                            <View style={styles.infoTextWrap}>
                              <Text
                                style={[
                                  styles.sectionLabel,
                                  {
                                    color:
                                      colors?.textTertiary ||
                                      colors?.textSecondary ||
                                      '#6B7280',
                                  },
                                ]}
                              >
                                SECTION
                              </Text>
                              <Text
                                style={[styles.sectionValue, { color: colors?.text || '#111827' }]}
                                numberOfLines={expanded ? 20 : 2}
                              >
                                {item.body}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.bottomMetaRow}>
                            <View style={[styles.metaPill, { backgroundColor: '#8B5CF610' }]}>
                              <Ionicons name="time-outline" size={12} color="#8B5CF6" />
                              <Text style={styles.metaPillText}>{updatedLabel}</Text>
                            </View>

                            <View style={[styles.metaPill, { backgroundColor: '#8B5CF610' }]}>
                              <Ionicons name="layers-outline" size={12} color="#8B5CF6" />
                              <Text style={styles.metaPillText}>{terms.version}</Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    </TouchableOpacity>
                  </Animated.View>
                );
              })
            ) : (
              <View style={styles.emptyWrap}>
                <View style={styles.emptyIconWrap}>
                  <Ionicons name="document-text-outline" size={40} color="#8B5CF6" />
                </View>
                <Text style={[styles.emptyTitle, { color: colors?.text || '#111827' }]}>
                  No matching terms sections
                </Text>
                <Text
                  style={[styles.emptySub, { color: colors?.textSecondary || '#6B7280' }]}
                >
                  Try another search keyword.
                </Text>
              </View>
            )}
          </ScrollView>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingTop: STATUS_H + 10,
    paddingHorizontal: 18,
    paddingBottom: 22,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(255,255,255,0.08)',
    top: -90,
    right: -70,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  docBtn: {
    marginRight: 0,
    marginLeft: 12,
  },
  headerTitle: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '900',
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  headerSub: {
    color: 'rgba(255,255,255,0.74)',
    fontSize: 12,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    marginLeft: 8,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
    marginRight: 5,
  },
  liveText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    color: '#FFF',
    fontSize: 14,
    marginLeft: 8,
  },
  filterRow: {
    paddingBottom: 12,
    paddingTop: 2,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  filterChipText: {
    color: '#F5F3FF',
    fontSize: 12,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: -4,
  },
  statChip: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 4,
  },
  statLabel: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 3,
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
  summaryCard: {
    flexDirection: 'row',
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  summaryIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  summaryText: {
    fontSize: 12,
    lineHeight: 19,
    marginTop: 4,
  },
  card: {
    flexDirection: 'row',
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  colorBar: {
    width: 5,
  },
  cardInner: {
    flex: 1,
    padding: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  headerTextWrap: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  dateText: {
    fontSize: 11,
    marginTop: 2,
  },
  badge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 12,
  },
  infoRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  smallIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  infoTextWrap: {
    flex: 1,
  },
  sectionLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  sectionValue: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
    lineHeight: 18,
  },
  bottomMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 4,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 8,
    marginTop: 4,
  },
  metaPillText: {
    color: '#8B5CF6',
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 6,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    paddingTop: 40,
  },
  emptyIconWrap: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#8B5CF618',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
});

export default TermsScreen;
