// src/screens/patient/DoctorDetailScreen.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Platform,
  StatusBar,
  Easing,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../firebase/config';
import {
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  addDoc,
  updateDoc,
  serverTimestamp,
  increment,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';

const IS_IOS = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

// ══════════════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════════════
interface DoctorRaw {
  uid?: string;
  fullName?: string;
  name?: string;
  specialty?: string;
  specialization?: string;
  experience?: number | string;
  experienceYears?: number | string;
  rating?: number | string;
  avgRating?: number | string;
  reviews?: number | string;
  reviewCount?: number | string;
  totalReviews?: number | string;
  fee?: number | string;
  consultationFee?: number | string;
  consultFee?: number | string;
  about?: string;
  bio?: string;
  description?: string;
  hospital?: string;
  education?: string[];
  languages?: string[];
  patients?: number | string | any[];
  availability?: any[];
  status?: string;
  isVerified?: boolean;
  licenseNumber?: string;
  qualification?: string;
  email?: string;
  phone?: string;
  phoneNumber?: string;
  imageUrl?: string;
  photoURL?: string;
  avatar?: string;
}

interface Doctor extends DoctorRaw {
  id: string;
  _name: string;
  _specialty: string;
  _experience: number;
  _rating: number;
  _reviews: number;
  _fee: number;
  _about: string;
  _education: string[];
  _languages: string[];
  _hospital: string;
  _patientsCount: number;
  _imageUrl?: string;
}

interface ReviewRaw {
  doctorId?: string;
  patientId?: string;
  patientName?: string;
  userName?: string;
  name?: string;
  comment?: string;
  review?: string;
  message?: string;
  rating?: number | string;
  createdAt?: any;
}

interface DoctorReview {
  id: string;
  user: string;
  rating: number;
  comment: string;
  createdAt?: any;
  dateLabel: string;
}

// ══════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════
const pickString = (...values: any[]) => {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
};

const pickArray = (value: any) => {
  return Array.isArray(value) ? value.filter(Boolean).map(String) : [];
};

const toSafeNumber = (value: any, fallback = 0) => {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
};

const pickNumber = (...values: any[]) => {
  for (const value of values) {
    if (value === null || value === undefined || value === '') continue;
    const num = Number(value);
    if (Number.isFinite(num)) return num;
  }
  return 0;
};

const getPatientsCount = (patients: any) => {
  if (Array.isArray(patients)) return patients.length;
  return pickNumber(patients);
};

const safeFixed = (n: any, d = 1) => {
  const num = Number(n);
  return Number.isFinite(num) ? num.toFixed(d) : (0).toFixed(d);
};

const safeLocale = (n: any) => {
  const num = Number(n);
  return Number.isFinite(num) ? num.toLocaleString() : '0';
};

const stripDoctorPrefix = (name: string) =>
  String(name || '').replace(/^dr\.?\s*/i, '').trim();

const formatDoctorName = (name: string) => {
  const clean = String(name || '').trim();
  if (!clean) return 'Doctor';
  return /^dr\.?\s/i.test(clean) ? clean : `Dr. ${clean}`;
};

function resolveDoctor(id: string, raw: DoctorRaw): Doctor {
  return {
    id,
    ...raw,
    _name: pickString(raw.fullName, raw.name) || 'Unknown Doctor',
    _specialty: pickString(raw.specialty, raw.specialization) || 'General',
    _experience: pickNumber(raw.experience, raw.experienceYears),
    _rating: pickNumber(raw.avgRating, raw.rating),
    _reviews: pickNumber(raw.totalReviews, raw.reviewCount, raw.reviews),
    _fee: pickNumber(raw.consultFee, raw.consultationFee, raw.fee),
    _about:
      pickString(raw.about, raw.bio, raw.description) ||
      'No description available.',
    _education: pickArray(raw.education),
    _languages: pickArray(raw.languages),
    _hospital: pickString(raw.hospital) || '—',
    _patientsCount: getPatientsCount(raw.patients),
    _imageUrl: pickString(raw.imageUrl, raw.photoURL, raw.avatar),
  };
}

function formatReviewDate(createdAt: any) {
  try {
    const date =
      typeof createdAt?.toDate === 'function'
        ? createdAt.toDate()
        : createdAt?.seconds
        ? new Date(createdAt.seconds * 1000)
        : createdAt instanceof Date
        ? createdAt
        : null;

    if (!date) return 'Recently';

    const now = Date.now();
    const diffMs = Math.max(0, now - date.getTime());
    const mins = Math.floor(diffMs / (1000 * 60));
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins} min ago`;
    if (hours < 24) return `${hours} hr ago`;
    if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;

    return date.toLocaleDateString();
  } catch {
    return 'Recently';
  }
}

function resolveReview(id: string, raw: ReviewRaw): DoctorReview {
  const numericRating = Math.min(5, Math.max(1, toSafeNumber(raw.rating, 0) || 1));

  const displayName = pickString(
    raw.patientName,
    raw.userName,
    raw.name
  ) || 'Anonymous Patient';

  return {
    id,
    user: displayName,
    rating: numericRating,
    comment: pickString(raw.comment, raw.review, raw.message) || 'No comment provided.',
    createdAt: raw.createdAt,
    dateLabel: formatReviewDate(raw.createdAt),
  };
}

// ══════════════════════════════════════════════════════════════════════
// SKELETON
// ══════════════════════════════════════════════════════════════════════
const Skeleton: React.FC<{ colors: any }> = ({ colors }) => {
  const pulse = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 750, useNativeDriver: true }),
      ])
    ).start();
  }, [pulse]);

  return (
    <Animated.View style={{ opacity: pulse, flex: 1, backgroundColor: colors.background }}>
      <View style={[SK.hdr, { backgroundColor: colors.primary }]} />
      <View style={{ padding: 16, gap: 14, marginTop: -30 }}>
        <View style={[SK.card, { backgroundColor: colors.surface, height: 200 }]} />
        <View style={[SK.card, { backgroundColor: colors.surface, height: 120 }]} />
        <View style={[SK.card, { backgroundColor: colors.surface, height: 160 }]} />
      </View>
    </Animated.View>
  );
};

const SK = StyleSheet.create({
  hdr: { height: STATUS_H + 140, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  card: { borderRadius: 20 },
});

// ══════════════════════════════════════════════════════════════════════
// STAT CHIP - Updated with circular icon background
// ══════════════════════════════════════════════════════════════════════
const StatChip: React.FC<{
  icon: string;
  value: string;
  label: string;
  color: string;
}> = ({ icon, value, label, color }) => (
  <View style={ST.chip}>
    {/* ✅ CIRCULAR ICON BACKGROUND */}
    <View style={[ST.iconCircle, { backgroundColor: color + '15' }]}>
      <Ionicons name={icon as any} size={18} color={color} />
    </View>
    <Text style={[ST.val, { color }]}>{value}</Text>
    <Text style={ST.lbl}>{label}</Text>
  </View>
);

const ST = StyleSheet.create({
  chip: { alignItems: 'center', gap: 6, flex: 1 },
  // ✅ CIRCULAR ICON BACKGROUND - borderRadius: 22 (half of 44)
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  val: { fontSize: 16, fontWeight: '800' },
  lbl: { fontSize: 10, fontWeight: '600', color: '#888' },
});

// ══════════════════════════════════════════════════════════════════════
// REVIEW CARD - Updated with circular avatar
// ══════════════════════════════════════════════════════════════════════
const ReviewCard: React.FC<{
  review: DoctorReview;
  colors: any;
  index: number;
}> = ({ review, colors, index }) => {
  const fadeA = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeA, {
      toValue: 1,
      duration: 320,
      delay: index * 80,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [fadeA, index]);

  const initial = (review.user || 'U')[0]?.toUpperCase() ?? 'U';
  const stars = Math.min(5, Math.max(0, Math.round(Number(review.rating) || 0)));

  return (
    <Animated.View style={{ opacity: fadeA }}>
      <View
        style={[
          RV.card,
          {
            backgroundColor: colors.card ?? colors.surface,
            borderColor: colors.border,
            ...(IS_IOS
              ? {
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.06,
                  shadowRadius: 8,
                }
              : { elevation: 2 }),
          },
        ]}
      >
        <View style={RV.top}>
          {/* ✅ CIRCULAR AVATAR for reviews */}
          <LinearGradient 
            colors={['#10B981', '#059669']} 
            style={RV.avatar}
          >
            <Text style={RV.avatarTxt}>{initial}</Text>
          </LinearGradient>

          <View style={{ flex: 1 }}>
            <Text style={[RV.user, { color: colors.text }]}>{review.user}</Text>
            <View style={RV.starsRow}>
              {[1, 2, 3, 4, 5].map(s => (
                <Ionicons
                  key={s}
                  name={s <= stars ? 'star' : 'star-outline'}
                  size={12}
                  color="#F59E0B"
                />
              ))}
            </View>
          </View>

          <View style={[RV.dateBadge, { backgroundColor: colors.border + '80' }]}>
            <Text style={[RV.date, { color: colors.textSecondary }]}>{review.dateLabel}</Text>
          </View>
        </View>

        <Text style={[RV.comment, { color: colors.textSecondary }]}>{review.comment}</Text>
      </View>
    </Animated.View>
  );
};

const RV = StyleSheet.create({
  card: { borderRadius: 18, padding: 14, marginBottom: 10, borderWidth: 1, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  // ✅ CIRCULAR AVATAR - borderRadius: 20 (half of 40)
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTxt: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  user: { fontSize: 13, fontWeight: '800' },
  starsRow: { flexDirection: 'row', gap: 2, marginTop: 3 },
  dateBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  date: { fontSize: 10, fontWeight: '600' },
  comment: { fontSize: 13, lineHeight: 20 },
});

// ══════════════════════════════════════════════════════════════════════
// INFO ROW - Updated with circular icon background
// ══════════════════════════════════════════════════════════════════════
const InfoRow: React.FC<{
  icon: string;
  label: string;
  value: string;
  color: string;
  colors: any;
}> = ({ icon, label, value, color, colors }) => (
  <View style={IR.row}>
    {/* ✅ CIRCULAR ICON BACKGROUND */}
    <View style={[IR.iconCircle, { backgroundColor: color + '15' }]}>
      <Ionicons name={icon as any} size={16} color={color} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={[IR.label, { color: colors.textTertiary }]}>{label}</Text>
      <Text style={[IR.value, { color: colors.text }]} numberOfLines={1}>
        {String(value || '—')}
      </Text>
    </View>
  </View>
);

const IR = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  // ✅ CIRCULAR ICON BACKGROUND - borderRadius: 18 (half of 36)
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, marginBottom: 2 },
  value: { fontSize: 13, fontWeight: '700' },
});

// ══════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════════
export const DoctorDetailScreen: React.FC<{ route: any; navigation: any }> = ({
  route,
  navigation,
}) => {
  const { colors } = useTheme() as any;
  const { user } = useAuth() as any;

  const primary = colors?.primary ?? '#10B981';
  const primaryDark = colors?.primaryDark ?? '#059669';

  const routeDoctor = route?.params?.doctor ?? {};
  const routeDoctorId = route?.params?.doctorId ?? routeDoctor?.id ?? routeDoctor?.uid ?? '';

  const isRateMode = route?.params?.mode === 'rate';
  const appointmentIdForRating = route?.params?.appointmentId;

  const [doctor, setDoctor] = useState<Doctor>(() =>
    resolveDoctor(routeDoctorId, routeDoctor)
  );
  const [reviews, setReviews] = useState<DoctorReview[]>([]);
  const [loading, setLoading] = useState(true);
  
  // ✅ SAVE/UNSAVE STATE
  const [isSaved, setIsSaved] = useState(false);
  const [savedDocId, setSavedDocId] = useState<string | null>(null);
  const [savingLoading, setSavingLoading] = useState(false);

  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [userRating, setUserRating] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [isSubmittingRating, setIsSubmittingRating] = useState(false);
  const [currentUserName, setCurrentUserName] = useState<string>('');

  const fadeA = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(30)).current;
  const hScale = useRef(new Animated.Value(0.97)).current;
  const pulseA = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseA, { toValue: 1.7, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseA, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    ).start();
  }, [pulseA]);

  useEffect(() => {
    if (!loading) {
      Animated.parallel([
        Animated.timing(fadeA, {
          toValue: 1,
          duration: 400,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(slideA, {
          toValue: 0,
          tension: 60,
          friction: 10,
          useNativeDriver: true,
        }),
        Animated.spring(hScale, {
          toValue: 1,
          tension: 60,
          friction: 9,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [loading, fadeA, slideA, hScale]);

  useEffect(() => {
    if (isRateMode && appointmentIdForRating) {
      setRatingModalVisible(true);
    }
  }, [isRateMode, appointmentIdForRating]);

  useEffect(() => {
    const fetchUserName = async () => {
      if (!user?.uid) return;
      
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          const userData = userDoc.data();
          const name = userData.name || userData.fullName || user.displayName || '';
          setCurrentUserName(name);
        } else {
          setCurrentUserName(user.displayName || '');
        }
      } catch (error) {
        console.warn('Error fetching user name:', error);
        setCurrentUserName(user.displayName || '');
      }
    };

    fetchUserName();
  }, [user?.uid]);

  // ✅ CHECK IF DOCTOR IS ALREADY SAVED (Real-time listener with error handling)
  useEffect(() => {
    if (!user?.uid || !routeDoctorId) return;

    let unsub: (() => void) | null = null;

    try {
      const q = query(
        collection(db, 'savedDoctors'),
        where('patientId', '==', user.uid),
        where('doctorId', '==', routeDoctorId)
      );

      unsub = onSnapshot(
        q,
        (snap) => {
          if (!snap.empty) {
            setIsSaved(true);
            setSavedDocId(snap.docs[0].id);
          } else {
            setIsSaved(false);
            setSavedDocId(null);
          }
        },
        (error) => {
          console.warn('Error in saved doctors listener:', error);
          // Don't show alert for connection errors, just log them
          if (error.code !== 'unavailable') {
            console.error('Firestore listener error:', error);
          }
        }
      );
    } catch (error) {
      console.warn('Error setting up saved doctors listener:', error);
    }

    return () => {
      if (unsub) unsub();
    };
  }, [user?.uid, routeDoctorId]);

  useEffect(() => {
    let mounted = true;

    const loadDoctor = async () => {
      if (!routeDoctorId) {
        setLoading(false);
        return;
      }

      let resolved = resolveDoctor(routeDoctorId, routeDoctor);
      let fetchedReviews: DoctorReview[] = [];

      if (!user?.uid) {
        if (mounted) {
          setDoctor(resolved);
          setReviews([]);
          setLoading(false);
        }
        return;
      }

      try {
        const doctorSnap = await getDoc(doc(db, 'doctors', routeDoctorId));
        if (doctorSnap.exists()) {
          resolved = resolveDoctor(doctorSnap.id, doctorSnap.data() as DoctorRaw);
        }
      } catch (error: any) {
        console.warn('DoctorDetail doctor fetch:', error?.message || error);
      }

      try {
        const reviewsQ = query(
          collection(db, 'reviews'),
          where('doctorId', '==', routeDoctorId)
        );
        const reviewsSnap = await getDocs(reviewsQ);

        fetchedReviews = reviewsSnap.docs
          .map(d => resolveReview(d.id, d.data() as ReviewRaw))
          .filter(r => r.rating >= 1 && r.rating <= 5)
          .sort((a, b) => {
            const aMs =
              typeof a.createdAt?.toDate === 'function'
                ? a.createdAt.toDate().getTime()
                : a.createdAt?.seconds
                ? a.createdAt.seconds * 1000
                : 0;
            const bMs =
              typeof b.createdAt?.toDate === 'function'
                ? b.createdAt.toDate().getTime()
                : b.createdAt?.seconds
                ? b.createdAt.seconds * 1000
                : 0;
            return bMs - aMs;
          });

        if (fetchedReviews.length > 0) {
          const total = fetchedReviews.reduce((sum, item) => sum + item.rating, 0);
          const avg = total / fetchedReviews.length;

          resolved = {
            ...resolved,
            _rating: avg,
            _reviews: fetchedReviews.length,
            rating: avg,
            avgRating: avg,
            reviews: fetchedReviews.length,
            reviewCount: fetchedReviews.length,
            totalReviews: fetchedReviews.length,
          };
        }
      } catch (error: any) {
        console.warn('DoctorDetail reviews fetch:', error?.message || error);
      }

      if (mounted) {
        setDoctor(resolved);
        setReviews(fetchedReviews);
        setLoading(false);
      }
    };

    loadDoctor();

    return () => {
      mounted = false;
    };
  }, [routeDoctorId, user?.uid]);

  // ✅ TOGGLE SAVE/UNSAVE DOCTOR (with undefined value handling)
  const toggleSaveDoctor = async () => {
    if (!user?.uid) {
      Alert.alert('Login Required', 'Please login to save doctors.');
      return;
    }

    if (!routeDoctorId) {
      Alert.alert('Error', 'Doctor information not available.');
      return;
    }

    setSavingLoading(true);

    try {
      if (isSaved && savedDocId) {
        // ✅ UNSAVE: Delete from savedDoctors
        await deleteDoc(doc(db, 'savedDoctors', savedDocId));
        Alert.alert('Removed', `${doctor._name} has been removed from your saved doctors.`);
      } else {
        // ✅ SAVE: Add to savedDoctors
        // Build doctor info object, only including defined values
        const doctorInfo: any = {
          fullName: doctor._name,
          name: doctor._name,
          specialization: doctor._specialty,
          specialty: doctor._specialty,
          consultFee: doctor._fee,
          fee: doctor._fee,
          rating: doctor._rating,
          hospital: doctor._hospital,
          experience: doctor._experience,
          isVerified: doctor.isVerified ?? false,
        };

        // Only add imageUrl if it exists (not undefined)
        if (doctor._imageUrl) {
          doctorInfo.imageUrl = doctor._imageUrl;
        }

        const saveData = {
          patientId: user.uid,
          doctorId: routeDoctorId,
          savedAt: serverTimestamp(),
          doctorInfo,
        };

        const docRef = await addDoc(collection(db, 'savedDoctors'), saveData);
        setSavedDocId(docRef.id);
        Alert.alert('Saved', `${doctor._name} has been added to your saved doctors.`);
      }
    } catch (error: any) {
      console.error('Save/Unsave error:', error);
      Alert.alert('Error', error.message || 'Failed to update saved doctors.');
    } finally {
      setSavingLoading(false);
    }
  };

  const handleSubmitRating = async () => {
    if (!user?.uid || !appointmentIdForRating || !routeDoctorId) {
      Alert.alert('Error', 'Missing required information');
      return;
    }

    if (userRating === 0) {
      Alert.alert('Select Rating', 'Please select a star rating');
      return;
    }

    setIsSubmittingRating(true);

    try {
      const reviewerName = currentUserName || user.displayName || 'Anonymous Patient';

      const reviewRef = await addDoc(collection(db, 'reviews'), {
        patientId: user.uid,
        patientName: reviewerName,
        doctorId: routeDoctorId,
        appointmentId: appointmentIdForRating,
        rating: userRating,
        comment: ratingComment.trim(),
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'appointments', appointmentIdForRating), {
        rated: true,
        ratedAt: serverTimestamp(),
        reviewId: reviewRef.id,
      });

      const newReviewCount = doctor._reviews + 1;
      const newAvgRating = ((doctor._rating * doctor._reviews) + userRating) / newReviewCount;

      await updateDoc(doc(db, 'doctors', routeDoctorId), {
        avgRating: Math.round(newAvgRating * 10) / 10,
        totalReviews: increment(1),
      });

      setDoctor(prev => ({
        ...prev,
        _rating: newAvgRating,
        _reviews: newReviewCount,
      }));

      const newReview: DoctorReview = {
        id: reviewRef.id,
        user: reviewerName,
        rating: userRating,
        comment: ratingComment.trim(),
        dateLabel: 'Just now',
      };
      setReviews(prev => [newReview, ...prev]);

      Alert.alert('Thank You! ⭐', 'Your rating has been submitted successfully.');
      setRatingModalVisible(false);
      setUserRating(0);
      setRatingComment('');

    } catch (error: any) {
      console.error('Rating submission error:', error);
      Alert.alert('Error', error.message || 'Failed to submit rating');
    } finally {
      setIsSubmittingRating(false);
    }
  };

  const handleBook = () => {
    if (!user) {
      Alert.alert('Login Required', 'Please login to book an appointment.');
      return;
    }
    navigation.navigate('BookAppointment', { doctor });
  };

  const initialSource = stripDoctorPrefix(doctor._name) || 'DR';
  const initials =
    initialSource
      .split(' ')
      .slice(0, 2)
      .map(w => (w && w[0] ? w[0].toUpperCase() : ''))
      .join('') || 'DR';

  const displayName = formatDoctorName(doctor._name);
  const stars = Math.min(5, Math.max(0, Math.round(Number(doctor._rating) || 0)));
  const isActive = String(doctor.status || '').toLowerCase() === 'active';

  const statusCfg = isActive
    ? { color: '#10B981', label: 'Available' }
    : { color: '#F59E0B', label: 'Unavailable' };

  if (loading) return <Skeleton colors={colors} />;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>

      {/* Rating Modal */}
      <Modal
        visible={ratingModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => !isSubmittingRating && setRatingModalVisible(false)}
      >
        <View style={RS.modalOverlay}>
          <View style={[RS.modalContent, { backgroundColor: colors.card }]}>
            <Text style={[RS.modalTitle, { color: colors.text }]}>
              Rate {displayName}
            </Text>
            
            <View style={RS.starsContainer}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={star}
                  onPress={() => !isSubmittingRating && setUserRating(star)}
                  disabled={isSubmittingRating}
                >
                  <Ionicons
                    name={star <= userRating ? 'star' : 'star-outline'}
                    size={40}
                    color="#F59E0B"
                  />
                </TouchableOpacity>
              ))}
            </View>
            
            <TextInput
              style={[RS.commentInput, { 
                backgroundColor: colors.surface,
                color: colors.text,
                borderColor: colors.border 
              }]}
              placeholder="Share your experience (optional)"
              placeholderTextColor={colors.textTertiary}
              multiline
              numberOfLines={3}
              value={ratingComment}
              onChangeText={setRatingComment}
              editable={!isSubmittingRating}
            />
            
            <View style={RS.modalButtons}>
              <TouchableOpacity
                style={[RS.modalBtn, { backgroundColor: colors.border }]}
                onPress={() => setRatingModalVisible(false)}
                disabled={isSubmittingRating}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[RS.modalBtn, { 
                  backgroundColor: userRating > 0 ? colors.primary : colors.border,
                  opacity: userRating > 0 && !isSubmittingRating ? 1 : 0.5 
                }]}
                onPress={handleSubmitRating}
                disabled={userRating === 0 || isSubmittingRating}
              >
                {isSubmittingRating ? (
                  <Text style={{ color: '#FFF', fontWeight: '800' }}>Submitting...</Text>
                ) : (
                  <Text style={{ color: '#FFF', fontWeight: '800' }}>Submit Rating</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Animated.View style={{ transform: [{ scale: hScale }] }}>
        <LinearGradient
          colors={[primary, primaryDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.glow1} pointerEvents="none" />
          <View style={S.glow2} pointerEvents="none" />

          <View style={S.navRow}>
            <TouchableOpacity style={S.circBtn} onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>

            <Text style={S.navTitle}>Doctor Profile</Text>

            {/* ✅ SAVE/UNSAVE BUTTON with loading state */}
            <TouchableOpacity
              style={[
                S.circBtn,
                isSaved && { backgroundColor: 'rgba(239,68,68,0.3)', borderColor: 'rgba(239,68,68,0.5)' }
              ]}
              onPress={toggleSaveDoctor}
              disabled={savingLoading}
            >
              {savingLoading ? (
                <ActivityIndicator size="small" color={isSaved ? '#EF4444' : '#FFF'} />
              ) : (
                <Ionicons
                  name={isSaved ? 'heart' : 'heart-outline'}
                  size={20}
                  color={isSaved ? '#EF4444' : '#FFF'}
                />
              )}
            </TouchableOpacity>
          </View>

          <View style={S.heroRow}>
            {/* ✅ CENTERED CIRCULAR AVATAR for doctor */}
            <View style={S.avatarContainer}>
              <View style={S.avatarOuterRing}>
                <View style={S.avatarInner}>
                  <Text style={S.avatarTxt}>{initials}</Text>
                </View>
              </View>
            </View>

            <View style={{ flex: 1, marginLeft: 16 }}>
              <Text style={S.docName} numberOfLines={2}>
                {displayName}
              </Text>

              <View style={S.specRow}>
                <Ionicons name="medical" size={11} color="rgba(255,255,255,0.82)" />
                <Text style={S.specTxt}>{doctor._specialty}</Text>
              </View>

              <View style={S.starsRow}>
                {[1, 2, 3, 4, 5].map(s => (
                  <Ionicons
                    key={s}
                    name={s <= stars ? 'star' : 'star-outline'}
                    size={13}
                    color="#FCD34D"
                  />
                ))}
                <Text style={S.ratingTxt}>{safeFixed(doctor._rating)}</Text>
                <Text style={S.reviewsTxt}>({doctor._reviews} reviews)</Text>
              </View>

              <View style={S.metaRow}>
                <View style={[S.heroMiniPill, { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
                  <Ionicons name="cash-outline" size={12} color="#FFF" />
                  <Text style={S.heroMiniTxt}>Rs. {safeLocale(doctor._fee)}</Text>
                </View>

                {doctor._hospital !== '—' && (
                  <View style={[S.heroMiniPill, { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
                    <Ionicons name="business-outline" size={12} color="#FFF" />
                    <Text style={S.heroMiniTxt} numberOfLines={1}>
                      {doctor._hospital}
                    </Text>
                  </View>
                )}
              </View>

              <View style={[S.statusPill, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
                <Animated.View
                  style={[
                    S.liveDot,
                    {
                      backgroundColor: statusCfg.color,
                      transform: [{ scale: pulseA }],
                    },
                  ]}
                />
                <Text style={S.statusTxt}>{statusCfg.label}</Text>
              </View>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      <Animated.View
        style={[
          S.body,
          {
            opacity: fadeA,
            transform: [{ translateY: slideA }],
          },
        ]}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={S.scroll}
        >
          <View
            style={[
              S.statsCard,
              {
                backgroundColor: colors.card ?? colors.surface,
                borderColor: colors.border,
                ...(IS_IOS
                  ? {
                      shadowColor: primary,
                      shadowOffset: { width: 0, height: 6 },
                      shadowOpacity: 0.1,
                      shadowRadius: 14,
                    }
                  : { elevation: 3 }),
              },
            ]}
          >
            <StatChip
              icon="star"
              value={safeFixed(doctor._rating)}
              color="#F59E0B"
              label="Rating"
            />
            <View style={[S.divider, { backgroundColor: colors.border }]} />
            <StatChip
              icon="time-outline"
              value={`${doctor._experience || 0} yr`}
              color="#10B981"
              label="Exp."
            />
            <View style={[S.divider, { backgroundColor: colors.border }]} />
            <StatChip
              icon="people-outline"
              value={`${doctor._patientsCount || 0}`}
              color="#06B6D4"
              label="Patients"
            />
            <View style={[S.divider, { backgroundColor: colors.border }]} />
            <StatChip
              icon="cash-outline"
              value={`Rs.${safeLocale(doctor._fee)}`}
              color="#8B5CF6"
              label="Fee"
            />
          </View>

          <View style={S.section}>
            <Text style={[S.secTitle, { color: colors.text }]}>About</Text>
            <View
              style={[
                S.aboutCard,
                {
                  backgroundColor: colors.card ?? colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <LinearGradient
                colors={[primary, primaryDark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={S.aboutStrip}
              />
              <Text style={[S.aboutTxt, { color: colors.textSecondary }]}>
                {doctor._about}
              </Text>
            </View>
          </View>

          <View style={S.section}>
            <Text style={[S.secTitle, { color: colors.text }]}>Doctor Info</Text>
            <View
              style={[
                S.infoCard,
                {
                  backgroundColor: colors.card ?? colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <InfoRow
                icon="business-outline"
                label="HOSPITAL"
                value={doctor._hospital}
                color="#14B8A6"
                colors={colors}
              />
              <View style={[S.rowDivider, { backgroundColor: colors.border }]} />

              <InfoRow
                icon="mail-outline"
                label="EMAIL"
                value={String(doctor.email || '—')}
                color="#6366F1"
                colors={colors}
              />
              <View style={[S.rowDivider, { backgroundColor: colors.border }]} />

              <InfoRow
                icon="call-outline"
                label="PHONE"
                value={String(doctor.phone || doctor.phoneNumber || '—')}
                color="#06B6D4"
                colors={colors}
              />
              <View style={[S.rowDivider, { backgroundColor: colors.border }]} />

              <InfoRow
                icon="card-outline"
                label="LICENSE NO."
                value={doctor.licenseNumber ? `#${doctor.licenseNumber}` : '—'}
                color="#F59E0B"
                colors={colors}
              />
              <View style={[S.rowDivider, { backgroundColor: colors.border }]} />

              <InfoRow
                icon="ribbon-outline"
                label="QUALIFICATION"
                value={String(doctor.qualification || '—')}
                color="#8B5CF6"
                colors={colors}
              />
            </View>
          </View>

          {doctor._education.length > 0 && (
            <View style={S.section}>
              <Text style={[S.secTitle, { color: colors.text }]}>Education</Text>
              <View
                style={[
                  S.infoCard,
                  {
                    backgroundColor: colors.card ?? colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                {doctor._education.map((edu, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && <View style={[S.rowDivider, { backgroundColor: colors.border }]} />}
                    <View style={IR.row}>
                      {/* ✅ CIRCULAR ICON for education */}
                      <View style={[IR.iconCircle, { backgroundColor: '#10B981' + '15' }]}>
                        <Ionicons name="school-outline" size={16} color="#10B981" />
                      </View>
                      <Text style={[IR.value, { color: colors.text, flex: 1 }]}>
                        {String(edu || '—')}
                      </Text>
                    </View>
                  </React.Fragment>
                ))}
              </View>
            </View>
          )}

          {doctor._languages.length > 0 && (
            <View style={S.section}>
              <Text style={[S.secTitle, { color: colors.text }]}>Languages</Text>
              <View style={S.langsRow}>
                {doctor._languages.map((lang, i) => (
                  <View
                    key={i}
                    style={[
                      S.langPill,
                      {
                        backgroundColor: primary + '15',
                        borderColor: primary + '35',
                      },
                    ]}
                  >
                    <Ionicons name="globe-outline" size={11} color={primary} />
                    <Text style={[S.langTxt, { color: primary }]}>{String(lang || '—')}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          <View style={S.section}>
            <View style={S.secHeader}>
              <Text style={[S.secTitleNoMargin, { color: colors.text }]}>Reviews</Text>
              <View style={[S.reviewCount, { backgroundColor: primary + '15' }]}>
                <Text style={[S.reviewCountTxt, { color: primary }]}>
                  {doctor._reviews} total
                </Text>
              </View>
            </View>

            {reviews.length > 0 ? (
              reviews.map((r, i) => (
                <ReviewCard key={r.id} review={r} colors={colors} index={i} />
              ))
            ) : (
              <View
                style={[
                  S.emptyReviewCard,
                  {
                    backgroundColor: colors.card ?? colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={[S.emptyIconWrap, { backgroundColor: primary + '12' }]}>
                  <Ionicons name="chatbubble-ellipses-outline" size={20} color={primary} />
                </View>
                <Text style={[S.emptyReviewTitle, { color: colors.text }]}>
                  No reviews yet
                </Text>
                <Text style={[S.emptyReviewText, { color: colors.textSecondary }]}>
                  This doctor has not received any patient reviews yet.
                </Text>
              </View>
            )}
          </View>

          <View style={{ height: 120 }} />
        </ScrollView>
      </Animated.View>

      <View
        style={[
          S.footer,
          {
            backgroundColor: colors.card ?? colors.surface,
            borderTopColor: colors.border,
            ...(IS_IOS
              ? {
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: -4 },
                  shadowOpacity: 0.08,
                  shadowRadius: 12,
                }
              : { elevation: 8 }),
          },
        ]}
      >
        <View style={S.feeWrap}>
          <Text style={[S.feeLabel, { color: colors.textTertiary }]}>
            CONSULTATION FEE
          </Text>
          <Text style={[S.feeAmt, { color: primary }]}>
            Rs.{safeLocale(doctor._fee)}
          </Text>
        </View>

        <TouchableOpacity
          style={[S.bookBtn, { backgroundColor: primary }]}
          onPress={handleBook}
          activeOpacity={0.88}
        >
          <LinearGradient
            colors={[primary, primaryDark]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={S.bookBtnGrad}
          >
            <Ionicons name="calendar-outline" size={18} color="#FFF" />
            <Text style={S.bookBtnTxt}>Book Appointment</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════════
// STYLES - Updated with circular avatars and centered doctor avatar
// ══════════════════════════════════════════════════════════════════════
const S = StyleSheet.create({
  root: { flex: 1 },

  hdr: {
    paddingTop: STATUS_H + 10,
    paddingHorizontal: 18,
    paddingBottom: 28,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: 'hidden',
    ...(IS_IOS
      ? {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 14 },
          shadowOpacity: 0.22,
          shadowRadius: 20,
        }
      : { elevation: 0 }),
  },
  glow1: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(255,255,255,0.07)',
    top: -80,
    right: -60,
  },
  glow2: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.04)',
    bottom: -40,
    left: -50,
  },

  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  navTitle: { color: '#FFF', fontSize: 17, fontWeight: '800' },
  circBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  heroRow: { 
    flexDirection: 'row', 
    alignItems: 'center',
  },
  // ✅ CENTERED AVATAR CONTAINER
  avatarContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  // ✅ OUTER RING - CIRCULAR with border
  avatarOuterRing: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 3,
  },
  // ✅ INNER AVATAR - CIRCULAR
  avatarInner: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // ✅ INITIALS TEXT - Great emerald green color
  avatarTxt: { 
    color: '#059669', 
    fontSize: 28, 
    fontWeight: '900',
  },
  docName: { color: '#FFF', fontSize: 18, fontWeight: '900', lineHeight: 24 },
  specRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  specTxt: { color: 'rgba(255,255,255,0.82)', fontSize: 12, fontWeight: '600' },
  starsRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 7 },
  ratingTxt: { color: '#FFF', fontSize: 12, fontWeight: '800', marginLeft: 3 },
  reviewsTxt: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  heroMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    maxWidth: '100%',
  },
  heroMiniTxt: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 8,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  statusTxt: { color: '#FFF', fontSize: 11, fontWeight: '700' },

  body: { flex: 1 },
  scroll: { padding: 16, paddingTop: 18 },

  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    marginBottom: 20,
  },
  divider: { width: 1, height: 44, marginHorizontal: 4 },

  section: { marginBottom: 22 },
  secHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  secTitle: { fontSize: 17, fontWeight: '900', marginBottom: 12 },
  secTitleNoMargin: { fontSize: 17, fontWeight: '900' },
  reviewCount: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  reviewCountTxt: { fontSize: 11, fontWeight: '700' },

  aboutCard: {
    flexDirection: 'row',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
  },
  aboutStrip: { width: 5, alignSelf: 'stretch' },
  aboutTxt: { flex: 1, fontSize: 14, lineHeight: 22, padding: 14 },

  infoCard: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  rowDivider: { height: StyleSheet.hairlineWidth, marginVertical: 2 },

  langsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  langTxt: { fontSize: 12, fontWeight: '700' },

  emptyReviewCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
  },
  emptyIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyReviewTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  emptyReviewText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },

  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingBottom: IS_IOS ? 32 : 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  feeWrap: { flex: 0 },
  feeLabel: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginBottom: 3,
  },
  feeAmt: { fontSize: 20, fontWeight: '900' },
  bookBtn: { flex: 1, borderRadius: 18, overflow: 'hidden' },
  bookBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
  },
  bookBtnTxt: { color: '#FFF', fontSize: 15, fontWeight: '900' },
});

const RS = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    borderRadius: 24,
    padding: 24,
    gap: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
  },
  starsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  commentInput: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
});

export default DoctorDetailScreen;