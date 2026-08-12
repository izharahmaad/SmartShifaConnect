// src/screens/patient/PrivacyPolicyScreen.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Platform,
  StatusBar,
  Easing,
  ActivityIndicator,
  TextInput,
  ScrollView,
  Share,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { db } from '../../firebase/config';
import { doc, onSnapshot } from 'firebase/firestore';

const IS_IOS = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

type PolicySection = {
  id: string;
  title: string;
  text: string;
  icon: keyof typeof Ionicons.glyphMap;
};

type PrivacyContent = {
  title: string;
  subtitle: string;
  effectiveDate: string;
  version: string;
  summary: string;
  sections: PolicySection[];
  updatedAt?: any;
};

const DEFAULT_POLICY: PrivacyContent = {
  title: 'Privacy Policy',
  subtitle: 'How we collect, use, and protect your information.',
  effectiveDate: '01 March 2026',
  version: 'v1.0',
  summary:
    'Your privacy matters to us. This policy explains how the app collects, uses, stores, and protects personal and health-related information.',
  sections: [
    {
      id: 'data_collection',
      title: 'Data Collection',
      icon: 'server-outline',
      text:
        'We may collect personal details such as name, email, phone number, appointment history, and limited health-related information required to provide app services.',
    },
    {
      id: 'data_use',
      title: 'How We Use Data',
      icon: 'analytics-outline',
      text:
        'Your information is used to connect you with doctors, manage appointments, improve app reliability, and provide essential health-related notifications.',
    },
    {
      id: 'security',
      title: 'Data Security',
      icon: 'shield-checkmark-outline',
      text:
        'We apply secure access controls and platform protections to reduce unauthorized access and help keep your information safe.',
    },
    {
      id: 'rights',
      title: 'Your Rights',
      icon: 'person-outline',
      text:
        'You may request access, correction, or deletion of your personal data according to applicable policy and platform processes.',
    },
    {
      id: 'cookies',
      title: 'Cookies and Sessions',
      icon: 'globe-outline',
      text:
        'We may use essential session technologies for sign-in, app continuity, and security-related functions.',
    },
    {
      id: 'contact',
      title: 'Contact and Support',
      icon: 'mail-outline',
      text:
        'For privacy questions or concerns, please contact the support or privacy team through the app support channels.',
    },
  ],
};

const ALLOWED_ICONS: Array<keyof typeof Ionicons.glyphMap> = [
  'server-outline',
  'analytics-outline',
  'shield-checkmark-outline',
  'person-outline',
  'globe-outline',
  'mail-outline',
  'lock-closed-outline',
  'document-text-outline',
  'information-circle-outline',
  'help-circle-outline',
];

const normalizeSections = (value: any): PolicySection[] => {
  if (!Array.isArray(value)) return DEFAULT_POLICY.sections;

  const list = value
    .map((item: any, index: number) => {
      const rawIcon = String(item?.icon ?? 'document-text-outline') as keyof typeof Ionicons.glyphMap;

      return {
        id: String(item?.id ?? `section_${index + 1}`),
        title: String(item?.title ?? '').trim(),
        text: String(item?.text ?? item?.body ?? item?.content ?? '').trim(),
        icon: ALLOWED_ICONS.includes(rawIcon) ? rawIcon : 'document-text-outline',
      };
    })
    .filter((item: PolicySection) => item.title.length > 0 && item.text.length > 0);

  return list.length ? list : DEFAULT_POLICY.sections;
};

const getUpdatedLabel = (value: any): string => {
  if (!value) return 'Live policy';

  let date: Date | null = null;

  if (typeof value?.toDate === 'function') {
    date = value.toDate();
  } else if (typeof value?.seconds === 'number') {
    date = new Date(value.seconds * 1000);
  } else {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }

  if (!date) return 'Live policy';

  return `Updated ${date.toLocaleDateString()}`;
};

export const PrivacyPolicyScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = (useTheme() as any) || {};

  const [policy, setPolicy] = useState<PrivacyContent>(DEFAULT_POLICY);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({
    data_collection: true,
  });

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
    const ref = doc(db, 'config', 'privacyPolicyScreen');

    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as any;
          const sections = normalizeSections(data?.sections);

          setPolicy({
            title: String(data?.title ?? DEFAULT_POLICY.title),
            subtitle: String(data?.subtitle ?? DEFAULT_POLICY.subtitle),
            effectiveDate: String(data?.effectiveDate ?? DEFAULT_POLICY.effectiveDate),
            version: String(data?.version ?? DEFAULT_POLICY.version),
            summary: String(data?.summary ?? DEFAULT_POLICY.summary),
            sections,
            updatedAt: data?.updatedAt,
          });

          setExpandedMap((prev) =>
            Object.keys(prev).length ? prev : sections[0] ? { [sections[0].id]: true } : {}
          );
        } else {
          setPolicy(DEFAULT_POLICY);
          setExpandedMap({ data_collection: true });
        }

        setLoading(false);
      },
      () => {
        setPolicy(DEFAULT_POLICY);
        setExpandedMap({ data_collection: true });
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();

    if (!q) return policy.sections;

    return policy.sections.filter((item) => {
      return (
        item.title.toLowerCase().includes(q) ||
        item.text.toLowerCase().includes(q)
      );
    });
  }, [policy.sections, search]);

  const updatedLabel = useMemo(() => getUpdatedLabel(policy.updatedAt), [policy.updatedAt]);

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
        title: policy.title,
        message: `${policy.title}\n${policy.version}\n${policy.effectiveDate}\n\n${policy.summary}`,
      });
    } catch {
      Alert.alert('Error', 'Could not open share options right now.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors?.background || '#F8FAFC' }}>
      <Animated.View
        style={{
          opacity: fadeA,
          transform: [{ translateY: moveA }],
        }}
      >
        <LinearGradient
          colors={['#22C55E', '#16A34A', '#15803D']}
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
              <Text style={styles.headerTitle}>{policy.title}</Text>
              <View style={styles.liveRow}>
                <Text style={styles.headerSub}>{updatedLabel}</Text>
                <View style={styles.liveBadge}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>LIVE</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity style={[styles.backBtn, styles.sideBtn]} onPress={handleShare}>
              <Ionicons name="share-social-outline" size={20} color="#FFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={18} color="rgba(255,255,255,0.78)" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search section, privacy, security"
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
            contentContainerStyle={styles.actionRow}
          >
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={handleExpandCollapseAll}
              style={styles.actionChip}
            >
              <Ionicons
                name={allExpanded ? 'contract-outline' : 'expand-outline'}
                size={13}
                color="#ECFDF5"
                style={{ marginRight: 6 }}
              />
              <Text style={styles.actionChipText}>
                {allExpanded ? 'Collapse All' : 'Expand All'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => navigation.navigate('HelpSupport')}
              style={styles.actionChip}
            >
              <Ionicons
                name="help-circle-outline"
                size={13}
                color="#ECFDF5"
                style={{ marginRight: 6 }}
              />
              <Text style={styles.actionChipText}>Support</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => navigation.navigate('TermsScreen')}
              style={styles.actionChip}
            >
              <Ionicons
                name="document-text-outline"
                size={13}
                color="#ECFDF5"
                style={{ marginRight: 6 }}
              />
              <Text style={styles.actionChipText}>Terms</Text>
            </TouchableOpacity>
          </ScrollView>

          <View style={styles.statsRow}>
            <View style={styles.statChip}>
              <Ionicons name="layers-outline" size={15} color="#BBF7D0" />
              <Text style={[styles.statValue, { color: '#BBF7D0' }]}>{filteredSections.length}</Text>
              <Text style={styles.statLabel}>Sections</Text>
            </View>

            <View style={styles.statChip}>
              <Ionicons name="eye-outline" size={15} color="#DCFCE7" />
              <Text style={[styles.statValue, { color: '#DCFCE7' }]}>{openCount}</Text>
              <Text style={styles.statLabel}>Open</Text>
            </View>

            <View style={styles.statChip}>
              <Ionicons name="shield-checkmark-outline" size={15} color="#FDE68A" />
              <Text style={[styles.statValue, { color: '#FDE68A' }]}>{policy.version}</Text>
              <Text style={styles.statLabel}>Version</Text>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#16A34A" />
          <Text
            style={[
              styles.loadingText,
              { color: colors?.textSecondary || '#6B7280' },
            ]}
          >
            Loading privacy policy...
          </Text>
        </View>
      ) : (
        <Animated.ScrollView
          style={{ flex: 1, opacity: fadeA }}
          contentContainerStyle={{ padding: 16, paddingBottom: 90 }}
          showsVerticalScrollIndicator={false}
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
            <View style={[styles.summaryIconWrap, { backgroundColor: '#22C55E18' }]}>
              <Ionicons name="information-circle-outline" size={18} color="#16A34A" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.summaryTitle, { color: colors?.text || '#111827' }]}>
                Overview
              </Text>
              <Text
                style={[
                  styles.summaryText,
                  { color: colors?.textSecondary || '#6B7280' },
                ]}
              >
                {policy.summary}
              </Text>
            </View>
          </View>

          {filteredSections.length > 0 ? (
            filteredSections.map((sec, index) => {
              const expanded = !!expandedMap[sec.id];

              return (
                <Animated.View
                  key={sec.id}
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
                  <TouchableOpacity activeOpacity={0.92} onPress={() => toggleSection(sec.id)}>
                    <View
                      style={[
                        styles.card,
                        {
                          backgroundColor: colors?.card || colors?.surface || '#FFFFFF',
                          borderColor: colors?.border || '#E5E7EB',
                        },
                      ]}
                    >
                      <View style={[styles.colorBar, { backgroundColor: '#22C55E' }]} />

                      <View style={styles.cardInner}>
                        <View style={styles.cardHeader}>
                          <View style={[styles.iconWrap, { backgroundColor: '#22C55E18' }]}>
                            <Ionicons name={sec.icon} size={18} color="#16A34A" />
                          </View>

                          <View style={styles.headerTextWrap}>
                            <Text
                              style={[styles.cardTitle, { color: colors?.text || '#111827' }]}
                              numberOfLines={1}
                            >
                              {sec.title}
                            </Text>
                            <Text
                              style={[
                                styles.cardSub,
                                {
                                  color:
                                    colors?.textTertiary ||
                                    colors?.textSecondary ||
                                    '#6B7280',
                                },
                              ]}
                              numberOfLines={1}
                            >
                              {policy.effectiveDate}
                            </Text>
                          </View>

                          <View style={[styles.badgeCircle, { backgroundColor: '#22C55E18' }]}>
                            <Ionicons
                              name={expanded ? 'chevron-up' : 'chevron-down'}
                              size={15}
                              color="#16A34A"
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
                          <View style={[styles.smallIconCircle, { backgroundColor: '#22C55E18' }]}>
                            <Ionicons name="shield-checkmark-outline" size={13} color="#16A34A" />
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
                              POLICY SECTION
                            </Text>
                            <Text
                              style={[styles.sectionValue, { color: colors?.text || '#111827' }]}
                              numberOfLines={expanded ? 20 : 2}
                            >
                              {sec.text}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.metaRow}>
                          <View style={[styles.metaPill, { backgroundColor: '#22C55E10' }]}>
                            <Ionicons name="time-outline" size={12} color="#16A34A" />
                            <Text style={styles.metaPillText}>{updatedLabel}</Text>
                          </View>

                          <View style={[styles.metaPill, { backgroundColor: '#22C55E10' }]}>
                            <Ionicons name="document-text-outline" size={12} color="#16A34A" />
                            <Text style={styles.metaPillText}>{policy.version}</Text>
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
                <Ionicons name="shield-checkmark-outline" size={38} color="#16A34A" />
              </View>
              <Text style={[styles.emptyTitle, { color: colors?.text || '#111827' }]}>
                No matching privacy sections
              </Text>
              <Text
                style={[styles.emptySub, { color: colors?.textSecondary || '#6B7280' }]}
              >
                Try another search keyword.
              </Text>
            </View>
          )}
        </Animated.ScrollView>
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
  sideBtn: {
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
    backgroundColor: '#86EFAC',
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
  actionRow: {
    paddingBottom: 12,
    paddingTop: 2,
  },
  actionChip: {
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
  actionChipText: {
    color: '#ECFDF5',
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
    shadowOpacity: 0.06,
    shadowRadius: 14,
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
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  cardSub: {
    fontSize: 11,
    marginTop: 2,
  },
  badgeCircle: {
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
  metaRow: {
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
    color: '#16A34A',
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
    backgroundColor: '#22C55E18',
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

export default PrivacyPolicyScreen;
