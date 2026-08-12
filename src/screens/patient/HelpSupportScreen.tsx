// src/screens/patient/HelpSupportScreen.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Platform,
  StatusBar,
  Animated,
  Easing,
  ActivityIndicator,
  TextInput,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { doc, onSnapshot } from 'firebase/firestore';
import { useTheme } from '../../context/ThemeContext';
import { db } from '../../firebase/config';
import { ShifaLogo } from '../../components/ShifaLogo';

const STATUS_H = Platform.OS === 'ios' ? 50 : StatusBar.currentHeight ?? 24;

type FAQCategory = 'all' | 'booking' | 'appointments' | 'security' | 'payments' | 'general';

type FAQItem = {
  id: string;
  q: string;
  a: string;
  category: Exclude<FAQCategory, 'all'>;
};

type ContactItem = {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  val: string;
  url: string;
  subtitle?: string;
};

type SupportConfig = {
  title: string;
  subtitle: string;
  responseTime: string;
  liveSupportEnabled: boolean;
  supportHours: string;
  faqs: FAQItem[];
  contacts: ContactItem[];
  updatedAt?: any;
};

const FAQ_CATEGORIES: { key: FAQCategory; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'all', label: 'All', icon: 'grid-outline' },
  { key: 'booking', label: 'Booking', icon: 'calendar-outline' },
  { key: 'appointments', label: 'Visits', icon: 'medkit-outline' },
  { key: 'security', label: 'Security', icon: 'shield-checkmark-outline' },
  { key: 'payments', label: 'Payments', icon: 'card-outline' },
  { key: 'general', label: 'General', icon: 'help-buoy-outline' },
];

const DEFAULT_FAQS: FAQItem[] = [
  {
    id: 'faq_1',
    q: 'How do I book an appointment?',
    a: 'Open Home, search for a doctor, open the doctor profile, and tap Book Now to choose your slot.',
    category: 'booking',
  },
  {
    id: 'faq_2',
    q: 'Can I cancel my appointment?',
    a: 'Open My Appointments, select your upcoming visit, and use the cancel option if it is available.',
    category: 'appointments',
  },
  {
    id: 'faq_3',
    q: 'How do I rate a doctor?',
    a: 'After a completed appointment, open your visit history and submit a rating from the visit details.',
    category: 'general',
  },
  {
    id: 'faq_4',
    q: 'Is my data secure?',
    a: 'Your account and app data are protected through authenticated access and secure platform controls.',
    category: 'security',
  },
  {
    id: 'faq_5',
    q: 'How do I manage payments?',
    a: 'Open Payment Methods or the relevant checkout screen to manage available payment options.',
    category: 'payments',
  },
];

const DEFAULT_CONTACTS: ContactItem[] = [
  {
    id: 'contact_email',
    icon: 'mail-outline',
    label: 'Email Support',
    val: 'support@shifaconnect.pk',
    url: 'mailto:support@shifaconnect.pk',
    subtitle: 'Best for account or technical issues',
  },
  {
    id: 'contact_call',
    icon: 'call-outline',
    label: 'Call Support',
    val: '+92 300 0000000',
    url: 'tel:+923000000000',
    subtitle: 'Best for urgent help',
  },
  {
    id: 'contact_whatsapp',
    icon: 'logo-whatsapp',
    label: 'WhatsApp Support',
    val: 'Chat with our team',
    url: 'https://wa.me/923000000000',
    subtitle: 'Fast support for quick questions',
  },
  {
    id: 'contact_chat',
    icon: 'chatbubbles-outline',
    label: 'Live Chat',
    val: 'In-app support desk',
    url: 'mailto:support@shifaconnect.pk?subject=ShifaConnect%20Live%20Chat',
    subtitle: 'Use this when you need guided help',
  },
];

const DEFAULT_SUPPORT: SupportConfig = {
  title: 'Help & Support',
  subtitle: 'ShifaConnect support center',
  responseTime: 'Typical response time: 10 to 30 minutes',
  liveSupportEnabled: true,
  supportHours: 'Mon-Sun • 8:00 AM to 11:00 PM',
  faqs: DEFAULT_FAQS,
  contacts: DEFAULT_CONTACTS,
};

const normalizeCategory = (value: any): Exclude<FAQCategory, 'all'> => {
  const v = String(value || 'general').toLowerCase();
  if (v === 'booking' || v === 'appointments' || v === 'security' || v === 'payments') return v;
  return 'general';
};

const normalizeFaqs = (value: any): FAQItem[] => {
  if (!Array.isArray(value)) return DEFAULT_FAQS;

  const list = value
    .map((item: any, index: number) => ({
      id: String(item?.id ?? `faq_${index + 1}`),
      q: String(item?.q ?? item?.question ?? '').trim(),
      a: String(item?.a ?? item?.answer ?? '').trim(),
      category: normalizeCategory(item?.category),
    }))
    .filter((item: FAQItem) => item.q.length > 0 && item.a.length > 0);

  return list.length ? list : DEFAULT_FAQS;
};

const normalizeContacts = (value: any): ContactItem[] => {
  if (!Array.isArray(value)) return DEFAULT_CONTACTS;

  const allowedIcons: Array<keyof typeof Ionicons.glyphMap> = [
    'mail-outline',
    'call-outline',
    'logo-whatsapp',
    'chatbubbles-outline',
    'help-buoy-outline',
    'information-circle-outline',
  ];

  const list = value
    .map((item: any, index: number) => {
      const iconName = String(item?.icon ?? 'information-circle-outline') as keyof typeof Ionicons.glyphMap;
      return {
        id: String(item?.id ?? `contact_${index + 1}`),
        icon: allowedIcons.includes(iconName) ? iconName : 'information-circle-outline',
        label: String(item?.label ?? 'Support').trim(),
        val: String(item?.val ?? item?.value ?? '').trim(),
        url: String(item?.url ?? '').trim(),
        subtitle: String(item?.subtitle ?? '').trim() || undefined,
      };
    })
    .filter((item: ContactItem) => item.label.length > 0 && item.url.length > 0);

  return list.length ? list : DEFAULT_CONTACTS;
};

const getUpdatedLabel = (value: any): string => {
  if (!value) return 'Support content is ready';

  let date: Date | null = null;

  if (typeof value?.toDate === 'function') {
    date = value.toDate();
  } else if (typeof value?.seconds === 'number') {
    date = new Date(value.seconds * 1000);
  } else {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }

  if (!date) return 'Support content is ready';

  return `Updated ${date.toLocaleDateString()} • ${date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
};

export const HelpSupportScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = (useTheme() as any) || {};

  const [loading, setLoading] = useState(true);
  const [support, setSupport] = useState<SupportConfig>(DEFAULT_SUPPORT);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<FAQCategory>('all');
  const [expandedId, setExpandedId] = useState<string | null>('faq_1');

  const fadeA = useRef(new Animated.Value(0)).current;
  const moveA = useRef(new Animated.Value(18)).current;

  const green = '#10B981';
  const greenDark = '#059669';
  const greenSoft = '#D1FAE5';
  const greenTint = '#ECFDF5';

  const bg = colors?.background || '#F8FAFC';
  const cardBg = colors?.card || colors?.surface || '#FFFFFF';
  const border = colors?.border || '#E5E7EB';
  const text = colors?.text || '#111827';
  const textSecondary = colors?.textSecondary || '#6B7280';
  const textTertiary = colors?.textTertiary || '#9CA3AF';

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
        duration: 440,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeA, moveA]);

  useEffect(() => {
    const ref = doc(db, 'config', 'helpSupport');

    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as any;
          setSupport({
            title: String(data?.title ?? DEFAULT_SUPPORT.title),
            subtitle: String(data?.subtitle ?? DEFAULT_SUPPORT.subtitle),
            responseTime: String(data?.responseTime ?? DEFAULT_SUPPORT.responseTime),
            liveSupportEnabled: Boolean(
              data?.liveSupportEnabled ?? DEFAULT_SUPPORT.liveSupportEnabled
            ),
            supportHours: String(data?.supportHours ?? DEFAULT_SUPPORT.supportHours),
            faqs: normalizeFaqs(data?.faqs),
            contacts: normalizeContacts(data?.contacts),
            updatedAt: data?.updatedAt,
          });
        } else {
          setSupport(DEFAULT_SUPPORT);
        }
        setLoading(false);
      },
      () => {
        setSupport(DEFAULT_SUPPORT);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const filteredFaqs = useMemo(() => {
    const q = search.trim().toLowerCase();

    return support.faqs.filter((item) => {
      const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
      const matchesSearch =
        !q ||
        item.q.toLowerCase().includes(q) ||
        item.a.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);

      return matchesCategory && matchesSearch;
    });
  }, [support.faqs, search, selectedCategory]);

  const openLink = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert('Unavailable', 'This contact option is not available on this device.');
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert('Error', 'Could not open this contact option right now.');
    }
  };

  const updatedText = useMemo(() => getUpdatedLabel(support.updatedAt), [support.updatedAt]);

  const faqCount = filteredFaqs.length;
  const contactCount = support.contacts.length;
  const onlineText = support.liveSupportEnabled ? 'Online' : 'Support';

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <Animated.View
        style={{
          opacity: fadeA,
          transform: [{ translateY: moveA }],
        }}
      >
        <LinearGradient
          colors={[green, greenDark, '#047857']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.header}
        >
          <View style={styles.glow} pointerEvents="none" />

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.navBtn} onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>

            <View style={{ flex: 1 }} />

            {/* changed right icon */}
            <View style={styles.navBtn}>
              <Ionicons name="help-buoy-outline" size={20} color="#FFF" />
            </View>
          </View>

          <View style={styles.brandRow}>
            <ShifaLogo size="md" ringVisible primaryColor="#FFFFFF" pulse />
            <View style={styles.brandTextWrap}>
              <Text style={styles.appName}>ShifaConnect</Text>
              <Text style={styles.screenName}>{support.title}</Text>
              <Text style={styles.screenSub}>{support.subtitle}</Text>
            </View>
          </View>

          <View style={styles.liveSupportRow}>
            <View style={styles.liveBadge}>
              <View
                style={[
                  styles.liveDot,
                  { backgroundColor: support.liveSupportEnabled ? '#A7F3D0' : '#FDE68A' },
                ]}
              />
              <Text style={styles.liveBadgeText}>{onlineText}</Text>
            </View>

            <Text style={styles.liveMeta}>{support.supportHours}</Text>
          </View>

          <View style={styles.heroCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>Need help with your care journey?</Text>
              <Text style={styles.heroSub}>{support.responseTime}</Text>
              <Text style={styles.heroUpdate}>{updatedText}</Text>
            </View>

            {/* changed "how can i help" icon area */}
            <View style={styles.heroIconWrap}>
              <Ionicons name="chatbubbles-outline" size={24} color="#FFF" />
            </View>
          </View>

          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={18} color="rgba(255,255,255,0.82)" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search support topics"
              placeholderTextColor="rgba(255,255,255,0.62)"
              style={styles.searchInput}
            />
            {search.length > 0 ? (
              <TouchableOpacity onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={18} color="rgba(255,255,255,0.86)" />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statChip}>
              <Text style={styles.statValue}>{faqCount}</Text>
              <Text style={styles.statLabel}>Topics</Text>
            </View>
            <View style={styles.statChip}>
              <Text style={styles.statValue}>{contactCount}</Text>
              <Text style={styles.statLabel}>Channels</Text>
            </View>
            <View style={styles.statChip}>
              <Text style={styles.statValue}>{onlineText}</Text>
              <Text style={styles.statLabel}>Status</Text>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={green} />
          <Text style={[styles.loadingText, { color: textSecondary }]}>
            Loading ShifaConnect support center...
          </Text>
        </View>
      ) : (
        <Animated.ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.sectionKicker, { color: textTertiary }]}>
            QUICK SUPPORT
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.contactScroll}
          >
            {support.contacts.map((contact, index) => (
              <TouchableOpacity
                key={contact.id}
                activeOpacity={0.9}
                onPress={() => openLink(contact.url)}
                style={[
                  styles.contactCard,
                  {
                    backgroundColor: greenTint,
                    borderColor: greenSoft,
                    marginRight: index === support.contacts.length - 1 ? 0 : 12,
                  },
                ]}
              >
                <View style={styles.contactIconWrap}>
                  <Ionicons name={contact.icon} size={20} color={greenDark} />
                </View>

                <Text style={[styles.contactTitle, { color: text }]} numberOfLines={1}>
                  {contact.label}
                </Text>
                <Text style={[styles.contactValue, { color: textSecondary }]} numberOfLines={1}>
                  {contact.val}
                </Text>
                {contact.subtitle ? (
                  <Text style={[styles.contactSubtitle, { color: textTertiary }]} numberOfLines={2}>
                    {contact.subtitle}
                  </Text>
                ) : null}

                <View style={styles.contactFooter}>
                  <Text style={[styles.contactActionText, { color: greenDark }]}>Open</Text>
                  <Ionicons name="arrow-forward" size={14} color={greenDark} />
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={[styles.sectionKicker, { color: textTertiary, marginTop: 18 }]}>
            BROWSE TOPICS
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryRow}
          >
            {FAQ_CATEGORIES.map((item) => {
              const active = selectedCategory === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  activeOpacity={0.9}
                  onPress={() => setSelectedCategory(item.key)}
                  style={[
                    styles.categoryChip,
                    {
                      backgroundColor: active ? green : cardBg,
                      borderColor: active ? green : border,
                    },
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={14}
                    color={active ? '#FFF' : greenDark}
                    style={{ marginRight: 6 }}
                  />
                  <Text
                    style={[
                      styles.categoryChipText,
                      { color: active ? '#FFF' : greenDark },
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={[styles.sectionKicker, { color: textTertiary, marginTop: 16 }]}>
            FAQ
          </Text>

          {filteredFaqs.length > 0 ? (
            filteredFaqs.map((faq) => {
              const expanded = expandedId === faq.id;

              return (
                <TouchableOpacity
                  key={faq.id}
                  activeOpacity={0.92}
                  onPress={() => setExpandedId(expanded ? null : faq.id)}
                  style={[
                    styles.faqCard,
                    {
                      backgroundColor: greenTint,
                      borderColor: greenSoft,
                    },
                  ]}
                >
                  <View style={styles.faqHeader}>
                    <View style={styles.faqIconWrap}>
                      <Ionicons name="help-buoy-outline" size={18} color={greenDark} />
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={[styles.faqQuestion, { color: text }]}>{faq.q}</Text>
                      <View style={styles.faqMetaRow}>
                        <Text style={[styles.faqCategory, { color: greenDark }]}>
                          {faq.category.toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.chevronBox}>
                      <Ionicons
                        name={expanded ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color={greenDark}
                      />
                    </View>
                  </View>

                  {expanded ? (
                    <View style={styles.answerWrap}>
                      <Text style={[styles.faqAnswer, { color: textSecondary }]}>{faq.a}</Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            })
          ) : (
            <View
              style={[
                styles.emptyBox,
                {
                  backgroundColor: greenTint,
                  borderColor: greenSoft,
                },
              ]}
            >
              <View style={styles.emptyIcon}>
                <Ionicons name="search-outline" size={22} color={greenDark} />
              </View>
              <Text style={[styles.emptyTitle, { color: text }]}>No matching topics</Text>
              <Text style={[styles.emptySub, { color: textSecondary }]}>
                Try another keyword or another topic chip.
              </Text>
            </View>
          )}

          <View
            style={[
              styles.footerCard,
              {
                backgroundColor: greenTint,
                borderColor: greenSoft,
              },
            ]}
          >
            <View style={styles.footerIconWrap}>
              <Ionicons name="information-circle-outline" size={20} color={greenDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.footerTitle, { color: text }]}>ShifaConnect support</Text>
              <Text style={[styles.footerSub, { color: textSecondary }]}>
                We are here to help you with appointments, payments, support, and account issues.
              </Text>
            </View>
          </View>
        </Animated.ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingTop: STATUS_H + 10,
    paddingHorizontal: 18,
    paddingBottom: 24,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: 'rgba(255,255,255,0.08)',
    top: -70,
    right: -50,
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
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  brandTextWrap: {
    flex: 1,
    marginLeft: 14,
  },
  appName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  screenName: {
    color: '#ECFDF5',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  screenSub: {
    color: 'rgba(255,255,255,0.76)',
    fontSize: 12,
    marginTop: 2,
  },
  liveSupportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 6,
  },
  liveBadgeText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
  },
  liveMeta: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 11,
    marginTop: 6,
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
  },
  heroTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '900',
  },
  heroSub: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: 12,
    marginTop: 4,
  },
  heroUpdate: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 11,
    marginTop: 4,
  },
  heroIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 14,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    color: '#FFF',
    fontSize: 14,
    marginLeft: 8,
  },
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: -4,
  },
  statChip: {
    flex: 1,
    marginHorizontal: 4,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  statValue: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '900',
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
  scrollContent: {
    padding: 16,
    paddingBottom: 110,
  },
  sectionKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 10,
  },
  contactScroll: {
    paddingRight: 4,
  },
  contactCard: {
    width: 220,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
  },
  contactIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    backgroundColor: '#D1FAE5',
  },
  contactTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  contactValue: {
    fontSize: 12,
    marginTop: 4,
  },
  contactSubtitle: {
    fontSize: 11,
    lineHeight: 17,
    marginTop: 6,
    minHeight: 34,
  },
  contactFooter: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  contactActionText: {
    fontSize: 12,
    fontWeight: '800',
    marginRight: 6,
  },
  categoryRow: {
    paddingRight: 4,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 8,
    borderWidth: 1,
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  faqCard: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    marginBottom: 12,
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  faqIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    backgroundColor: '#D1FAE5',
  },
  faqQuestion: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 21,
    paddingRight: 10,
  },
  faqMetaRow: {
    flexDirection: 'row',
    marginTop: 6,
  },
  faqCategory: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  chevronBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
    backgroundColor: '#D1FAE5',
  },
  answerWrap: {
    marginTop: 10,
    marginLeft: 50,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#A7F3D0',
  },
  faqAnswer: {
    fontSize: 13,
    lineHeight: 21,
  },
  emptyBox: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 22,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    backgroundColor: '#D1FAE5',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 6,
  },
  footerCard: {
    marginTop: 8,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    backgroundColor: '#D1FAE5',
  },
  footerTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  footerSub: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
});

export default HelpSupportScreen;
