// src/screens/patient/SavedDoctorsScreen.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Animated,
  Platform,
  StatusBar,
  Easing,
  Alert,
  ActivityIndicator,
  TextInput,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../firebase/config';
import {
  collection,
  query,
  where,
  onSnapshot,
  deleteDoc,
  doc,
  getDoc,
} from 'firebase/firestore';

const IS_IOS = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

const fmt = (n: any) => Number(n ?? 0).toLocaleString();
const fix = (n: any) => Number(n ?? 0).toFixed(1);

type SortType = 'recent' | 'topRated' | 'lowFee';

interface SavedDoctorItem {
  id: string;
  doctorId: string;
  savedAt?: any;
  name: string;
  specialty: string;
  fee: number;
  rating: number;
  hospital?: string;
  experience?: string;
  imageUrl?: string;
  isVerified?: boolean;
  raw?: any;
}

const getMillis = (value: any): number => {
  if (!value) return 0;
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (typeof value?.seconds === 'number') return value.seconds * 1000;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
};

const getSavedLabel = (value: any): string => {
  const ms = getMillis(value);
  if (!ms) return 'Saved recently';

  const diff = Date.now() - ms;
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (hours < 1) return 'Saved just now';
  if (hours < 24) return `Saved ${hours}h ago`;
  if (days < 7) return `Saved ${days}d ago`;

  return `Saved ${new Date(ms).toLocaleDateString()}`;
};

const SORTS: { key: SortType; label: string; icon: any }[] = [
  { key: 'recent', label: 'Recent', icon: 'time-outline' },
  { key: 'topRated', label: 'Top Rated', icon: 'star-outline' },
  { key: 'lowFee', label: 'Low Fee', icon: 'cash-outline' },
];

export const SavedDoctorsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = (useTheme() as any) || {};
  const { user } = (useAuth() as any) || {};

  // ✅ RED COLOR THEME
  const primary = '#EF4444'; // Red-500
  const primaryDark = '#DC2626'; // Red-600
  const bg = colors?.background || '#F8FAFC';
  const cardBg = colors?.card || colors?.surface || '#FFFFFF';
  const border = colors?.border || '#E5E7EB';
  const text = colors?.text || '#111827';
  const textSecondary = colors?.textSecondary || '#6B7280';
  const textTertiary = colors?.textTertiary || '#9CA3AF';

  const [saved, setSaved] = useState<SavedDoctorItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortType>('recent');

  const fadeA = useRef(new Animated.Value(0)).current;
  const moveA = useRef(new Animated.Value(14)).current;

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

  // ✅ Real-time sync with Firestore
  useEffect(() => {
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'savedDoctors'),
      where('patientId', '==', user.uid)
    );

    const unsub = onSnapshot(
      q,
      async (snap) => {
        try {
          const list = await Promise.all(
            snap.docs.map(async (savedDoc): Promise<SavedDoctorItem> => {
              const data = savedDoc.data();
              const doctorId = String(data.doctorId ?? '');

              let doctorData: any = {};
              if (doctorId) {
                try {
                  const doctorSnap = await getDoc(doc(db, 'doctors', doctorId));
                  if (doctorSnap.exists()) {
                    doctorData = doctorSnap.data();
                  }
                } catch {
                  doctorData = {};
                }
              }

              return {
                id: savedDoc.id,
                doctorId,
                savedAt: data.savedAt,
                name: String(doctorData.fullName ?? doctorData.name ?? 'Doctor'),
                specialty: String(doctorData.specialization ?? doctorData.specialty ?? 'General'),
                fee: Number(doctorData.consultFee ?? doctorData.fee ?? 0),
                rating: Number(doctorData.rating ?? 0),
                hospital: doctorData.hospital ? String(doctorData.hospital) : undefined,
                experience: doctorData.experience ? String(doctorData.experience) : undefined,
                imageUrl: doctorData.imageUrl ? String(doctorData.imageUrl) : undefined,
                isVerified: Boolean(doctorData.isVerified ?? false),
                raw: doctorData,
              };
            })
          );

          list.sort((a, b) => getMillis(b.savedAt) - getMillis(a.savedAt));
          setSaved(list);
          setLoading(false);
        } catch {
          setLoading(false);
        }
      },
      () => setLoading(false)
    );

    return () => unsub();
  }, [user?.uid]);

  const visibleSaved = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = [...saved];

    if (q) {
      list = list.filter((item) => {
        return (
          item.name.toLowerCase().includes(q) ||
          item.specialty.toLowerCase().includes(q) ||
          String(item.hospital || '').toLowerCase().includes(q)
        );
      });
    }

    if (sortBy === 'topRated') {
      list.sort((a, b) => b.rating - a.rating || a.fee - b.fee);
    } else if (sortBy === 'lowFee') {
      list.sort((a, b) => a.fee - b.fee || b.rating - a.rating);
    } else {
      list.sort((a, b) => getMillis(b.savedAt) - getMillis(a.savedAt));
    }

    return list;
  }, [saved, search, sortBy]);

  const totalSaved = visibleSaved.length;
  const avgRating = visibleSaved.length
    ? visibleSaved.reduce((sum, item) => sum + Number(item.rating || 0), 0) / visibleSaved.length
    : 0;
  const avgFee = visibleSaved.length
    ? visibleSaved.reduce((sum, item) => sum + Number(item.fee || 0), 0) / visibleSaved.length
    : 0;

  // ✅ Remove doctor from saved (unsave)
  const removeDoctor = async (id: string, name: string) => {
    Alert.alert('Remove Doctor', `Remove ${name} from saved doctors?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'savedDoctors', id));
            // Alert.alert('Removed', `${name} has been removed from your saved doctors.`);
          } catch (e: any) {
            Alert.alert('Error', String(e?.message || 'Could not remove doctor'));
          }
        },
      },
    ]);
  };

  const renderItem = ({ item, index }: { item: SavedDoctorItem; index: number }) => {
    const stars = Math.min(5, Math.round(Number(item.rating || 0)));
    const initials =
      (item.name || 'DR')
        .split(' ')
        .slice(0, 2)
        .map((w) => w?.[0]?.toUpperCase() || '')
        .join('') || 'DR';

    return (
      <Animated.View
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
          marginBottom: 16,
        }}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: cardBg,
              borderColor: border,
            },
          ]}
        >
          {/* ✅ RED LEFT PANE */}
          <LinearGradient
            colors={[primary, primaryDark]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.leftPane}
          >
            {/* ✅ CIRCULAR AVATAR */}
            <View style={styles.avatarContainer}>
              <View style={styles.avatarRing}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
            </View>

            <View style={styles.starRow}>
              {[1, 2, 3, 4, 5].map((s) => (
                <Ionicons
                  key={s}
                  name={s <= stars ? 'star' : 'star-outline'}
                  size={10}
                  color="#FFF"
                  style={{ marginHorizontal: 1 }}
                />
              ))}
            </View>

            <Text style={styles.ratingText}>{fix(item.rating)}</Text>
          </LinearGradient>

          <View style={styles.cardBody}>
            <View style={styles.topRow}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <View style={styles.nameRow}>
                  <Text style={[styles.nameText, { color: text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  {item.isVerified ? (
                    <View style={styles.verifiedBadge}>
                      <Ionicons name="checkmark-circle" size={12} color="#10B981" />
                      <Text style={styles.verifiedText}>Verified</Text>
                    </View>
                  ) : null}
                </View>

                <Text style={[styles.subText, { color: textSecondary }]} numberOfLines={1}>
                  {item.specialty}
                </Text>
                <Text style={[styles.savedText, { color: textTertiary }]} numberOfLines={1}>
                  {getSavedLabel(item.savedAt)}
                </Text>
              </View>

              {/* ✅ RED HEART BUTTON - Unsave */}
              <TouchableOpacity
                onPress={() => removeDoctor(item.id, item.name)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.heartBtn}
              >
                <Ionicons name="heart" size={24} color={primary} />
              </TouchableOpacity>
            </View>

            <View style={styles.metaRow}>
              {/* ✅ GREEN FEE CHIP */}
              <View style={styles.metaChipGreen}>
                <Ionicons name="cash-outline" size={12} color="#10B981" />
                <Text style={styles.metaChipGreenText}>Rs. {fmt(item.fee)}</Text>
              </View>

              {item.hospital ? (
                <View style={[styles.metaChip, { backgroundColor: primary + '14' }]}>
                  <Ionicons name="business-outline" size={12} color={primary} />
                  <Text style={[styles.metaChipText, { color: primary }]} numberOfLines={1}>
                    {item.hospital}
                  </Text>
                </View>
              ) : null}
            </View>

            {item.experience ? (
              <View style={styles.infoRow}>
                <Ionicons name="briefcase-outline" size={13} color={textTertiary} />
                <Text style={[styles.infoText, { color: textSecondary }]} numberOfLines={1}>
                  {item.experience}
                </Text>
              </View>
            ) : null}

            <View style={styles.actionRow}>
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() =>
                  navigation.navigate('DoctorDetail', {
                    doctorId: item.doctorId,
                    doctor: item.raw ? { ...item.raw, id: item.doctorId } : item,
                  })
                }
                style={[styles.secondaryBtn, { borderColor: border }]}
              >
                <Ionicons name="person-outline" size={14} color={text} />
                <Text style={[styles.secondaryBtnText, { color: text }]}>View Profile</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() =>
                  navigation.navigate('BookAppointment', {
                    doctor: {
                      id: item.doctorId,
                      fullName: item.name,
                      name: item.name,
                      specialization: item.specialty,
                      specialty: item.specialty,
                      consultFee: item.fee,
                      fee: item.fee,
                      rating: item.rating,
                      hospital: item.hospital,
                      experience: item.experience,
                      ...(item.raw || {}),
                    },
                  })
                }
                style={[styles.primaryBtn, { backgroundColor: primary }]}
              >
                <Ionicons name="calendar-outline" size={14} color="#FFF" />
                <Text style={styles.primaryBtnText}>Book Now</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Animated.View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <Animated.View
        style={{
          opacity: fadeA,
          transform: [{ translateY: moveA }],
        }}
      >
        {/* ✅ RED HEADER GRADIENT */}
        <LinearGradient
          colors={[primary, primaryDark, '#B91C1C']}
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
              <Text style={styles.headerTitle}>Saved Doctors</Text>
              <Text style={styles.headerSub}>
                {saved.length} favourite{saved.length !== 1 ? 's' : ''}
              </Text>
            </View>

            {/* ✅ RED HEART ICON IN HEADER */}
            <View style={[styles.backBtn, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
              <Ionicons name="heart" size={20} color="#FFF" />
            </View>
          </View>

          {/* Search */}
          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={18} color="rgba(255,255,255,0.8)" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search doctor, specialty, hospital"
              placeholderTextColor="rgba(255,255,255,0.65)"
              style={styles.searchInput}
            />
            {search.length > 0 ? (
              <TouchableOpacity onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={18} color="rgba(255,255,255,0.85)" />
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Sort chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sortRow}
          >
            {SORTS.map((item) => {
              const active = sortBy === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  activeOpacity={0.9}
                  onPress={() => setSortBy(item.key)}
                  style={[styles.sortChip, active && styles.sortChipActive]}
                >
                  <Ionicons
                    name={item.icon}
                    size={13}
                    color={active ? primary : '#FFF'}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={[styles.sortChipText, active && styles.sortChipTextActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Stats */}
          <View style={styles.statsRow}>
            <View style={styles.statChip}>
              <Text style={styles.statValue}>{totalSaved}</Text>
              <Text style={styles.statLabel}>Saved</Text>
            </View>

            <View style={styles.statChip}>
              <Text style={styles.statValue}>{fix(avgRating)}</Text>
              <Text style={styles.statLabel}>Avg Rating</Text>
            </View>

            <View style={styles.statChip}>
              <Text style={styles.statValue}>Rs. {fmt(Math.round(avgFee))}</Text>
              <Text style={styles.statLabel}>Avg Fee</Text>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={primary} />
          <Text style={[styles.loadingText, { color: textSecondary }]}>
            Loading saved doctors...
          </Text>
        </View>
      ) : (
        <Animated.View style={{ flex: 1, opacity: fadeA }}>
          <FlatList
            data={visibleSaved}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              padding: 16,
              paddingBottom: 100,
              flexGrow: visibleSaved.length === 0 ? 1 : 0,
            }}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                {/* ✅ RED EMPTY ICON */}
                <View style={[styles.emptyIconWrap, { backgroundColor: primary + '14' }]}>
                  <Ionicons name="heart-outline" size={40} color={primary} />
                </View>
                <Text style={[styles.emptyTitle, { color: text }]}>
                  {search ? 'No matching saved doctors' : 'No saved doctors'}
                </Text>
                <Text style={[styles.emptySub, { color: textSecondary }]}>
                  {search
                    ? 'Try a different search term.'
                    : "Tap the heart icon on a doctor's profile to save them here."}
                </Text>
              </View>
            }
          />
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
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.08)',
    top: -60,
    right: -40,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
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
    marginRight: 12,
  },
  headerTitle: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '900',
  },
  headerSub: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
    marginTop: 2,
  },
  searchWrap: {
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    color: '#FFF',
    fontSize: 14,
  },
  sortRow: {
    paddingBottom: 12,
    paddingTop: 2,
  },
  sortChip: {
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
  sortChipActive: {
    backgroundColor: '#FFF',
    borderColor: '#FFF',
  },
  sortChipText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sortChipTextActive: {
    color: '#EF4444', // Red text when active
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
  leftPane: {
    width: 88,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
  },
  // ✅ CIRCULAR AVATAR CONTAINER
  avatarContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  // ✅ CIRCULAR AVATAR RING
  avatarRing: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '900',
  },
  starRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  ratingText: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 4,
  },
  cardBody: {
    flex: 1,
    padding: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  nameText: {
    fontSize: 15,
    fontWeight: '800',
    marginRight: 8,
    maxWidth: '82%',
  },
  subText: {
    fontSize: 12,
    marginTop: 2,
  },
  savedText: {
    fontSize: 11,
    marginTop: 3,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B98118',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  verifiedText: {
    color: '#10B981',
    fontSize: 10,
    fontWeight: '800',
    marginLeft: 4,
  },
  heartBtn: {
    paddingLeft: 4,
    paddingTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  metaChipGreen: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B98114',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 9,
    marginRight: 8,
  },
  metaChipGreenText: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 5,
  },
  metaChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 9,
  },
  metaChipText: {
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 5,
    flex: 1,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  infoText: {
    fontSize: 12,
    marginLeft: 6,
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    marginTop: 14,
  },
  secondaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: 8,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 6,
  },
  primaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  primaryBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 6,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
  },
  emptyIconWrap: {
    width: 82,
    height: 82,
    borderRadius: 24,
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

export default SavedDoctorsScreen;