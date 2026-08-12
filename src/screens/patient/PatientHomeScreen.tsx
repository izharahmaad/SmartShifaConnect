// src/screens/patient/PatientHomeScreen.tsx
import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Animated,
  Platform,
  StatusBar,
  Dimensions,
  Easing,
  Image,
  Modal,
  ActivityIndicator,
  Alert,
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
  limit,
  doc,
  addDoc,
  updateDoc,
  Timestamp,
} from 'firebase/firestore';

const { width: SW } = Dimensions.get('window');
const IS_IOS = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;
const PAD = 16;

interface DoctorRaw {
  fullName?: string;
  name?: string;
  specialty?: string;
  specialization?: string;
  experience?: number;
  experienceYears?: number;
  rating?: number;
  avgRating?: number;
  totalReviews?: number;
  fee?: number;
  consultFee?: number;
  consultationFee?: number;
  price?: number;
  amount?: number;
  visitFee?: number;
  status?: string;
  isVerified?: boolean;
  photoURL?: string;
  hospital?: string;
  qualification?: string;
}

interface Doctor extends DoctorRaw {
  id: string;
  _name: string;
  _specialty: string;
  _experience: number;
  _rating: number;
  _fee: number;
  _totalReviews: number;
}

interface Appointment {
  id: string;
  doctorName?: string;
  doctorId?: string;
  patientId?: string;
  date?: string;
  time?: string;
  status?: string;
  type?: string;
  fee?: number;
  symptoms?: string;
  createdAt?: any;
  rated?: boolean;
}

type AppColors = any;

function resolveDoctor(id: string, raw: DoctorRaw): Doctor {
  const fee = Number(
    raw?.consultFee ??
      raw?.fee ??
      raw?.consultationFee ??
      raw?.visitFee ??
      raw?.price ??
      raw?.amount ??
      0
  );

  return {
    id,
    ...raw,
    _name: String(raw?.fullName ?? raw?.name ?? 'Unknown'),
    _specialty: String(raw?.specialty ?? raw?.specialization ?? 'General'),
    _experience: Number(raw?.experience ?? raw?.experienceYears ?? 0),
    _rating: Number(raw?.rating ?? raw?.avgRating ?? 0),
    _fee: fee,
    _totalReviews: Number(raw?.totalReviews ?? 0),
  };
}

const fmt = (n: any) => Number(n ?? 0).toLocaleString();
const fix = (n: any, d = 1) => Number(n ?? 0).toFixed(d);

const STATUS_META: Record<
  string,
  { color: string; bg: string; icon: keyof typeof Ionicons.glyphMap; grad: [string, string] }
> = {
  confirmed: {
    color: '#10B981',
    bg: '#10B98118',
    icon: 'checkmark-circle',
    grad: ['#10B981', '#059669'],
  },
  pending: {
    color: '#F59E0B',
    bg: '#F59E0B18',
    icon: 'time',
    grad: ['#F59E0B', '#D97706'],
  },
  completed: {
    color: '#6366F1',
    bg: '#6366F118',
    icon: 'checkmark-done-circle',
    grad: ['#6366F1', '#4F46E5'],
  },
  cancelled: {
    color: '#EF4444',
    bg: '#EF444418',
    icon: 'close-circle',
    grad: ['#EF4444', '#DC2626'],
  },
};

const TIPS = [
  { icon: 'water-outline', text: 'Drink 8 glasses of water daily', color: '#06B6D4' },
  { icon: 'walk-outline', text: '30 mins of exercise keeps you fit', color: '#10B981' },
  { icon: 'moon-outline', text: '7–8 hours of sleep is essential', color: '#8B5CF6' },
  { icon: 'nutrition-outline', text: 'Eat balanced meals every day', color: '#F59E0B' },
  { icon: 'heart-outline', text: 'Regular checkups prevent illness', color: '#EF4444' },
  { icon: 'sunny-outline', text: 'Morning sunlight boosts your mood', color: '#F97316' },
];

const Skeleton: React.FC<{ colors: AppColors }> = ({ colors }) => {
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
      <View style={{ padding: PAD, gap: 14 }}>
        {[100, 88, 88, 130, 130].map((h, i) => (
          <View key={i} style={[SK.block, { height: h, backgroundColor: colors.surface }]} />
        ))}
      </View>
    </Animated.View>
  );
};

const SK = StyleSheet.create({
  hdr: {
    height: STATUS_H + 260,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
  },
  block: {
    borderRadius: 20,
  },
});

const Avatar: React.FC<{
  url?: string | null;
  initials: string;
  size: number;
  bgColor?: string;
  textColor?: string;
  textSize?: number;
}> = ({
  url,
  initials,
  size,
  bgColor = 'rgba(255,255,255,0.22)',
  textColor = '#FFF',
  textSize,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  const fontSize = textSize ?? Math.round(size * 0.38);

  if (url && !failed) {
    return (
      <Image
        key={url}
        source={{ uri: url }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bgColor,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: textColor, fontSize, fontWeight: '900' }}>{initials}</Text>
    </View>
  );
};

const RatingModal: React.FC<{
  visible: boolean;
  appt: Appointment | null;
  onClose: () => void;
  onSubmit: (appt: Appointment, rating: number, comment: string) => Promise<void>;
}> = ({ visible, appt, onClose, onSubmit }) => {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);

  const scaleA = useRef(new Animated.Value(0.88)).current;
  const fadeA = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setStars(0);
      setComment('');
      setLoading(false);

      Animated.parallel([
        Animated.timing(fadeA, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.spring(scaleA, {
          toValue: 1,
          tension: 65,
          friction: 12,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeA, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(scaleA, {
          toValue: 0.88,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, fadeA, scaleA]);

  if (!appt) return null;

  const COMMENTS = [
    'Excellent doctor!',
    'Very professional',
    'Great experience',
    'Highly recommend',
    'Good consultation',
    'Very helpful',
  ];

  return (
    <Modal transparent animationType="none" visible={visible} onRequestClose={onClose}>
      <Animated.View style={[RM.backdrop, { opacity: fadeA }]}>
        <TouchableOpacity style={StyleSheet.absoluteFillObject} onPress={onClose} activeOpacity={1} />
      </Animated.View>

      <View style={RM.center} pointerEvents="box-none">
        <Animated.View style={[RM.sheet, { transform: [{ scale: scaleA }], opacity: fadeA }]}>
          <LinearGradient
            colors={['#6366F1', '#4F46E5']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={RM.hdr}
          >
            <View style={RM.hdrGlow} />

            <View style={RM.docAvatar}>
              <Text style={RM.docAvatarTxt}>
                {String(appt.doctorName ?? 'D')
                  .split(' ')
                  .map((w) => w[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </Text>
            </View>

            <Text style={RM.hdrTitle}>Rate Your Experience</Text>
            <Text style={RM.hdrSub}>{String(appt.doctorName ?? 'Doctor')}</Text>

            <TouchableOpacity style={RM.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={18} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>
          </LinearGradient>

          <View style={RM.body}>
            <Text style={RM.starsLabel}>How was your consultation?</Text>

            <View style={RM.starsRow}>
              {[1, 2, 3, 4, 5].map((s) => (
                <TouchableOpacity key={s} onPress={() => setStars(s)} activeOpacity={0.85}>
                  <Ionicons
                    name={s <= stars ? 'star' : 'star-outline'}
                    size={38}
                    color={s <= stars ? '#F59E0B' : '#CBD5E1'}
                  />
                </TouchableOpacity>
              ))}
            </View>

            {stars > 0 && (
              <Text style={RM.starLabel}>
                {['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent!'][stars]}
              </Text>
            )}

            <View style={RM.chips}>
              {COMMENTS.map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setComment(c)}
                  style={[RM.chip, comment === c && RM.chipActive]}
                  activeOpacity={0.8}
                >
                  <Text style={[RM.chipTxt, comment === c && RM.chipTxtActive]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[RM.submitBtn, { opacity: stars === 0 ? 0.45 : 1 }]}
              disabled={stars === 0 || loading}
              activeOpacity={0.88}
              onPress={async () => {
                if (stars === 0) return;
                setLoading(true);
                await onSubmit(appt, stars, comment);
                setLoading(false);
              }}
            >
              <LinearGradient
                colors={['#6366F1', '#4F46E5']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={RM.submitGrad}
              >
                {loading ? (
                  <>
                    <ActivityIndicator size="small" color="#FFF" />
                    <Text style={RM.submitTxt}>Submitting...</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="star" size={16} color="#FFF" />
                    <Text style={RM.submitTxt}>Submit Rating</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const RM = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  sheet: {
    width: '100%',
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#FFF',
  },
  hdr: {
    padding: 24,
    alignItems: 'center',
    gap: 6,
    overflow: 'hidden',
  },
  hdrGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.08)',
    top: -60,
    right: -40,
  },
  docAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
    marginBottom: 4,
  },
  docAvatarTxt: {
    color: '#FFF',
    fontSize: 22,
    fontWeight: '900',
  },
  hdrTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '900',
  },
  hdrSub: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 13,
    fontWeight: '500',
  },
  closeBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 24,
    gap: 16,
    backgroundColor: '#FFF',
  },
  starsLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#374151',
    textAlign: 'center',
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  starLabel: {
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: '#F59E0B',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  chipActive: {
    borderColor: '#6366F1',
    backgroundColor: '#6366F114',
  },
  chipTxt: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  chipTxtActive: {
    color: '#6366F1',
    fontWeight: '700',
  },
  submitBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 4,
  },
  submitGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
  },
  submitTxt: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '900',
  },
});

const QuickAction: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  color: string;
  onPress: () => void;
  badge?: number;
  labelColor?: string;
}> = ({ icon, label, color, onPress, badge, labelColor = '#6B7280' }) => {
  const sc = useRef(new Animated.Value(1)).current;

  return (
    <Animated.View style={{ transform: [{ scale: sc }] }}>
      <TouchableOpacity
        style={QA.wrap}
        onPress={onPress}
        onPressIn={() =>
          Animated.spring(sc, { toValue: 0.92, useNativeDriver: true, speed: 50 }).start()
        }
        onPressOut={() =>
          Animated.spring(sc, { toValue: 1, useNativeDriver: true, speed: 20 }).start()
        }
        activeOpacity={1}
      >
        <LinearGradient
          colors={[color, `${color}CC`]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={QA.btn}
        >
          <View style={QA.glow} />
          <Ionicons name={icon} size={22} color="#FFF" />
          {!!badge && badge > 0 && (
            <View style={QA.badge}>
              <Text style={QA.badgeTxt}>{badge > 9 ? '9+' : badge}</Text>
            </View>
          )}
        </LinearGradient>

        <Text style={[QA.lbl, { color: labelColor }]}>{label}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

const QA = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 7,
    width: 62,
  },
  btn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 5,
  },
  glow: {
    position: 'absolute',
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.18)',
    top: -10,
    right: -8,
  },
  lbl: {
    fontSize: 10.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  badge: {
    position: 'absolute',
    top: -1,
    right: -1,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.45)',
    paddingHorizontal: 2,
  },
  badgeTxt: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '900',
  },
});

const DoctorCard: React.FC<{
  doctor: Doctor;
  colors: AppColors;
  index: number;
  onPress: () => void;
}> = ({ doctor, colors, index, onPress }) => {
  const fadeA = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(24)).current;
  const sc = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA, {
        toValue: 1,
        duration: 360,
        delay: index * 70,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(slideA, {
        toValue: 0,
        tension: 60,
        friction: 10,
        delay: index * 70,
        useNativeDriver: true,
      } as any),
    ]).start();
  }, [fadeA, slideA, index]);

  const initials =
    doctor._name
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || 'DR';

  const stars = Math.min(5, Math.max(0, Math.round(Number(doctor._rating) || 0)));
  const available = doctor.status === 'active' || !!doctor.isVerified;

  return (
    <Animated.View
      style={{
        opacity: fadeA,
        transform: [{ translateY: slideA }, { scale: sc }],
        marginBottom: 14,
      }}
    >
      <TouchableOpacity
        onPress={onPress}
        onPressIn={() =>
          Animated.spring(sc, { toValue: 0.985, useNativeDriver: true, speed: 50 }).start()
        }
        onPressOut={() =>
          Animated.spring(sc, { toValue: 1, useNativeDriver: true, speed: 20 }).start()
        }
        activeOpacity={1}
      >
        <View
          style={[
            DC.card,
            {
              backgroundColor: colors.card ?? colors.surface,
              borderColor: `${colors.accent || '#FFBA08'}22`,
            },
          ]}
        >
          <LinearGradient
            colors={[colors.primary, colors.primaryDark ?? `${colors.primary}CC`]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.6, y: 1 }}
            style={DC.left}
          >
            <View style={DC.leftGlow} />

            <View style={DC.avatarRing}>
              <Avatar url={doctor.photoURL} initials={initials} size={52} />
            </View>

            <Text style={DC.dName} numberOfLines={2}>
              Dr. {doctor._name}
            </Text>

            <View style={DC.specPill}>
              <Ionicons name="medical" size={8} color="rgba(255,255,255,0.85)" />
              <Text style={DC.specTxt} numberOfLines={1}>
                {doctor._specialty}
              </Text>
            </View>

            <View style={DC.starsRow}>
              {[1, 2, 3, 4, 5].map((s) => (
                <Ionicons key={s} name={s <= stars ? 'star' : 'star-outline'} size={10} color="#FFF" />
              ))}
              <Text style={DC.ratingTxt}>{fix(doctor._rating)}</Text>
            </View>

            {doctor._totalReviews > 0 && (
              <Text style={DC.reviewsTxt}>({doctor._totalReviews} reviews)</Text>
            )}
          </LinearGradient>

          <View style={DC.right}>
            <Text style={[DC.detailTitle, { color: colors.textTertiary }]}>DETAILS</Text>

            <View style={DC.detailRow}>
              <View style={[DC.dIcon, { backgroundColor: '#06B6D418' }]}>
                <Ionicons name="time-outline" size={12} color="#06B6D4" />
              </View>
              <View>
                <Text style={[DC.dLbl, { color: colors.textTertiary }]}>EXPERIENCE</Text>
                <Text style={[DC.dVal, { color: colors.text }]}>{doctor._experience} yrs</Text>
              </View>
            </View>

            <View style={DC.detailRow}>
              <View style={[DC.dIcon, { backgroundColor: '#10B98118' }]}>
                <Ionicons name="cash-outline" size={12} color="#10B981" />
              </View>
              <View>
                <Text style={[DC.dLbl, { color: colors.textTertiary }]}>CONSULT FEE</Text>
                <Text style={[DC.dVal, { color: colors.text }]}>
                  {doctor._fee > 0 ? `Rs. ${fmt(doctor._fee)}` : 'Free'}
                </Text>
              </View>
            </View>

            {!!doctor.hospital && (
              <View style={DC.detailRow}>
                <View style={[DC.dIcon, { backgroundColor: '#8B5CF618' }]}>
                  <Ionicons name="business-outline" size={12} color="#8B5CF6" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[DC.dLbl, { color: colors.textTertiary }]}>HOSPITAL</Text>
                  <Text style={[DC.dVal, { color: colors.text }]} numberOfLines={1}>
                    {String(doctor.hospital)}
                  </Text>
                </View>
              </View>
            )}

            <View
              style={[
                DC.avBadge,
                {
                  backgroundColor: available ? '#10B98114' : '#F59E0B14',
                },
              ]}
            >
              <View style={[DC.avDot, { backgroundColor: available ? '#10B981' : '#F59E0B' }]} />
              <Text style={[DC.avTxt, { color: available ? '#10B981' : '#F59E0B' }]}>
                {available ? 'Available' : 'Busy'}
              </Text>
            </View>

            <TouchableOpacity
              style={[DC.bookBtn, { backgroundColor: colors.primary }]}
              onPress={onPress}
              activeOpacity={0.88}
            >
              <Ionicons name="calendar-outline" size={12} color="#FFF" />
              <Text style={DC.bookBtnTxt}>Book Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const DC = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
  },
  left: {
    width: SW * 0.38,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 6,
    overflow: 'hidden',
  },
  leftGlow: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.1)',
    top: -20,
    right: -20,
  },
  avatarRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.5)',
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    overflow: 'hidden',
  },
  dName: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 15,
  },
  specPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 999,
    maxWidth: '100%',
  },
  specTxt: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 8,
    fontWeight: '700',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ratingTxt: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800',
    marginLeft: 3,
  },
  reviewsTxt: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 8,
    fontWeight: '500',
  },
  right: {
    flex: 1,
    padding: 12,
    justifyContent: 'space-between',
    gap: 7,
  },
  detailTitle: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  dLbl: {
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  dVal: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 1,
  },
  avBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  avDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  avTxt: {
    fontSize: 10,
    fontWeight: '700',
  },
  bookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 14,
  },
  bookBtnTxt: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
  },
});

const AppointmentCard: React.FC<{
  appt: Appointment;
  colors: AppColors;
  index: number;
  onPress: () => void;
  onRate?: () => void;
}> = ({ appt, colors, index, onPress, onRate }) => {
  const fadeA = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(20)).current;
  const sc = useRef(new Animated.Value(1)).current;
  const meta = STATUS_META[appt.status ?? 'pending'] ?? STATUS_META.pending;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA, {
        toValue: 1,
        duration: 340,
        delay: index * 60,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(slideA, {
        toValue: 0,
        tension: 60,
        friction: 10,
        delay: index * 60,
        useNativeDriver: true,
      } as any),
    ]).start();
  }, [fadeA, slideA, index]);

  const isCompleted = appt.status === 'completed';
  const canRate = isCompleted && !appt.rated;

  return (
    <Animated.View
      style={{
        opacity: fadeA,
        transform: [{ translateY: slideA }, { scale: sc }],
        marginBottom: 12,
      }}
    >
      <TouchableOpacity
        onPress={onPress}
        onPressIn={() =>
          Animated.spring(sc, { toValue: 0.985, useNativeDriver: true, speed: 50 }).start()
        }
        onPressOut={() =>
          Animated.spring(sc, { toValue: 1, useNativeDriver: true, speed: 20 }).start()
        }
        activeOpacity={1}
      >
        <View style={[APC.card, { backgroundColor: colors.card ?? colors.surface }]}>
          <LinearGradient colors={meta.grad} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={APC.strip} />

          <View style={APC.body}>
            <View style={APC.topRow}>
              <View style={[APC.iconBox, { backgroundColor: meta.bg }]}>
                <Ionicons name={meta.icon} size={22} color={meta.color} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={[APC.docName, { color: colors.text }]} numberOfLines={1}>
                  {String(appt.doctorName ?? 'Doctor')}
                </Text>

                <View style={APC.timeRow}>
                  <Ionicons name="calendar-outline" size={11} color={colors.textSecondary} />
                  <Text style={[APC.timeTxt, { color: colors.textSecondary }]}>
                    {String(appt.date ?? '—')}
                  </Text>

                  <View style={[APC.dot, { backgroundColor: colors.border }]} />

                  <Ionicons name="time-outline" size={11} color={colors.textSecondary} />
                  <Text style={[APC.timeTxt, { color: colors.textSecondary }]}>
                    {String(appt.time ?? '—')}
                  </Text>
                </View>
              </View>

              <View style={[APC.badge, { backgroundColor: meta.bg, borderColor: `${meta.color}40` }]}>
                <Ionicons name={meta.icon} size={10} color={meta.color} />
                <Text style={[APC.badgeTxt, { color: meta.color }]}>
                  {String(appt.status ?? 'pending').charAt(0).toUpperCase() +
                    String(appt.status ?? 'pending').slice(1)}
                </Text>
              </View>
            </View>

            <View style={[APC.divider, { backgroundColor: colors.border }]} />

            <View style={APC.bottomRow}>
              {appt.type != null && (
                <View style={[APC.pill, { backgroundColor: `${colors.primary}12` }]}>
                  <Ionicons
                    name={String(appt.type) === 'video' ? 'videocam-outline' : 'person-outline'}
                    size={10}
                    color={colors.primary}
                  />
                  <Text style={[APC.pillTxt, { color: colors.primary }]}>{String(appt.type)}</Text>
                </View>
              )}

              {appt.fee != null && (
                <View style={[APC.pill, { backgroundColor: '#10B98112' }]}>
                  <Ionicons name="cash-outline" size={10} color="#10B981" />
                  <Text style={[APC.pillTxt, { color: '#10B981' }]}>Rs.{fmt(appt.fee)}</Text>
                </View>
              )}

              {canRate && onRate && (
                <TouchableOpacity
                  onPress={(e) => {
                    e.stopPropagation?.();
                    onRate();
                  }}
                  style={APC.rateBtn}
                  activeOpacity={0.88}
                >
                  <Ionicons name="star" size={11} color="#FFF" />
                  <Text style={APC.rateTxt}>Rate</Text>
                </TouchableOpacity>
              )}

              {isCompleted && appt.rated && (
                <View style={[APC.pill, { backgroundColor: '#F59E0B12' }]}>
                  <Ionicons name="star" size={10} color="#F59E0B" />
                  <Text style={[APC.pillTxt, { color: '#F59E0B' }]}>Rated</Text>
                </View>
              )}

              <View style={{ marginLeft: 'auto' }}>
                <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
              </View>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const APC = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: 22,
    overflow: 'hidden',
  },
  strip: {
    width: 5,
  },
  body: {
    flex: 1,
    padding: 14,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docName: {
    fontSize: 14,
    fontWeight: '800',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  timeTxt: {
    fontSize: 11,
    fontWeight: '500',
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 2,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeTxt: {
    fontSize: 10,
    fontWeight: '800',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillTxt: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  rateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F59E0B',
  },
  rateTxt: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800',
  },
});

const HealthTip: React.FC<{ colors: AppColors }> = ({ colors }) => {
  const tip = TIPS[new Date().getDate() % TIPS.length];
  const slideA = useRef(new Animated.Value(-10)).current;
  const fadeA = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA, {
        toValue: 1,
        duration: 500,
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
  }, [fadeA, slideA]);

  return (
    <Animated.View
      style={{
        opacity: fadeA,
        transform: [{ translateY: slideA }],
        marginBottom: 20,
      }}
    >
      <View
        style={[
          HT.card,
          {
            backgroundColor: colors.card ?? colors.surface,
            borderColor: `${tip.color}28`,
          },
        ]}
      >
        <LinearGradient
          colors={[tip.color, `${tip.color}AA`]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={HT.strip}
        />

        <View style={[HT.iconBox, { backgroundColor: `${tip.color}18` }]}>
          <Ionicons name={tip.icon as any} size={22} color={tip.color} />
        </View>

        <View style={{ flex: 1, paddingVertical: 14 }}>
          <Text style={[HT.label, { color: colors.textTertiary }]}>HEALTH TIP OF THE DAY</Text>
          <Text style={[HT.tip, { color: colors.text }]}>{tip.text}</Text>
        </View>

        <View style={[HT.tipBadge, { backgroundColor: `${tip.color}14` }]}>
          <Ionicons name="bulb-outline" size={14} color={tip.color} />
        </View>
      </View>
    </Animated.View>
  );
};

const HT = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
  },
  strip: {
    width: 5,
    alignSelf: 'stretch',
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  label: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 3,
  },
  tip: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
    paddingRight: 8,
  },
  tipBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
});

const NextAppointmentBanner: React.FC<{
  appt: Appointment;
  onPress: () => void;
}> = ({ appt, onPress }) => {
  const sc = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.5, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    ).start();
  }, [pulse]);

  return (
    <Animated.View style={{ transform: [{ scale: sc }], marginBottom: 20 }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={() =>
          Animated.spring(sc, { toValue: 0.985, useNativeDriver: true, speed: 50 }).start()
        }
        onPressOut={() =>
          Animated.spring(sc, { toValue: 1, useNativeDriver: true, speed: 20 }).start()
        }
        activeOpacity={1}
      >
        <LinearGradient
          colors={['#10B981', '#059669']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={NB.card}
        >
          <View style={NB.glow} />

          <View style={NB.left}>
            <View style={NB.dotWrap}>
              <Animated.View style={[NB.dotOuter, { transform: [{ scale: pulse }] }]} />
              <View style={NB.dotInner} />
            </View>

            <Text style={NB.upNext}>UP NEXT</Text>
            <Text style={NB.docName} numberOfLines={1}>
              {String(appt.doctorName ?? 'Doctor')}
            </Text>

            <View style={NB.timeRow}>
              <Ionicons name="calendar-outline" size={12} color="rgba(255,255,255,0.85)" />
              <Text style={NB.timeTxt}>{String(appt.date ?? '—')}</Text>
              <Text style={NB.sep}>·</Text>
              <Ionicons name="time-outline" size={12} color="rgba(255,255,255,0.85)" />
              <Text style={NB.timeTxt}>{String(appt.time ?? '—')}</Text>
            </View>
          </View>

          <View style={NB.arrowCircle}>
            <Ionicons name="arrow-forward" size={18} color="#10B981" />
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
};

const NB = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 24,
    padding: 18,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(255,255,255,0.08)',
    top: -60,
    right: -40,
  },
  left: {
    gap: 4,
    flex: 1,
  },
  dotWrap: {
    position: 'relative',
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  dotOuter: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  dotInner: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#FFF',
  },
  upNext: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  docName: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '900',
    marginTop: 2,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  timeTxt: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 12,
    fontWeight: '600',
  },
  sep: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
  },
  arrowCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});

const SecHeader: React.FC<{
  title: string;
  count?: number;
  live?: boolean;
  onSeeAll?: () => void;
  colors: AppColors;
  pulseA?: Animated.Value;
}> = ({ title, count, live, onSeeAll, colors, pulseA }) => (
  <View style={SH2.row}>
    <View style={SH2.left}>
      {live && pulseA && <Animated.View style={[SH2.liveDot, { transform: [{ scale: pulseA }] }]} />}

      <Text style={[SH2.title, { color: colors.text }]}>{title}</Text>

      {count !== undefined && count > 0 && (
        <View style={[SH2.badge, { backgroundColor: colors.primary }]}>
          <Text style={SH2.badgeTxt}>{count}</Text>
        </View>
      )}
    </View>

    {onSeeAll && (
      <TouchableOpacity
        onPress={onSeeAll}
        style={[SH2.seeAllBtn, { backgroundColor: `${colors.primary}14` }]}
      >
        <Text style={[SH2.seeAllTxt, { color: colors.primary }]}>See All</Text>
        <Ionicons name="chevron-forward" size={12} color={colors.primary} />
      </TouchableOpacity>
    )}
  </View>
);

const SH2 = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4ADE80',
  },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeTxt: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '900',
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  seeAllTxt: {
    fontSize: 12,
    fontWeight: '700',
  },
});

export const PatientHomeScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme() as any;
  const { user } = useAuth() as any;

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [notifCount, setNotifCount] = useState(0);
  const [photoURL, setPhotoURL] = useState<string | null>(null);
  const [userName, setUserName] = useState('Patient');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ratingAppt, setRatingAppt] = useState<Appointment | null>(null);
  const [submittingRating, setSubmittingRating] = useState(false);

  const fadeA = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(20)).current;
  const hScale = useRef(new Animated.Value(0.97)).current;
  const pulseA = useRef(new Animated.Value(1)).current;

  const accent = colors?.accent || '#FFBA08';

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseA, { toValue: 1.8, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseA, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    ).start();
  }, [pulseA]);

  useEffect(() => {
    if (!loading) {
      Animated.parallel([
        Animated.timing(fadeA, {
          toValue: 1,
          duration: 420,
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
    if (!user?.uid) return;

    return onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (!snap.exists()) return;
      const d = snap.data() as any;
      setPhotoURL(d?.photoURL ?? null);
      setUserName(d?.fullName ?? d?.name ?? 'Patient');
    });
  }, [user?.uid]);

  useEffect(() => {
    return onSnapshot(
      query(collection(db, 'doctors'), limit(20)),
      (snap) => {
        setDoctors(snap.docs.map((d) => resolveDoctor(d.id, d.data() as DoctorRaw)));
        setLoading(false);
        setRefreshing(false);
      },
      (err) => {
        console.warn('Doctors:', err.message);
        setLoading(false);
        setRefreshing(false);
      }
    );
  }, []);

  useEffect(() => {
    if (!user?.uid) return;

    return onSnapshot(
      query(collection(db, 'appointments'), where('patientId', '==', user.uid), limit(30)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Appointment));
        list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setAppointments(list);
      },
      (err) => console.warn('Appointments:', err.message)
    );
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return;

    return onSnapshot(
      query(
        collection(db, 'notifications'),
        where('userId', '==', user.uid),
        where('read', '==', false),
        limit(50)
      ),
      (snap) => setNotifCount(snap.size),
      () => setNotifCount(0)
    );
  }, [user?.uid]);

  const safeNavigate = (routes: string[], params?: any) => {
    for (const route of routes) {
      try {
        navigation?.navigate?.(route, params);
        return true;
      } catch {}
      try {
        navigation?.getParent?.()?.navigate?.(route, params);
        return true;
      } catch {}
    }
    return false;
  };

  const goNotifications = () => {
    const currentRoutes = navigation?.getState?.()?.routeNames ?? [];
    const parentNav = navigation?.getParent?.();
    const parentRoutes = parentNav?.getState?.()?.routeNames ?? [];

    if (currentRoutes.includes('NotificationSettingsScreen')) {
      navigation.navigate('NotificationSettingsScreen');
      return;
    }

    if (parentRoutes.includes('NotificationSettingsScreen')) {
      parentNav.navigate('NotificationSettingsScreen');
      return;
    }

    Alert.alert(
      'Missing Screen',
      'NotificationSettingsScreen is not registered in PatientNavigator.'
    );
  };

  const goAppointments = () => {
    safeNavigate(['Appointments', 'PatientAppointments', 'AppointmentHistory']);
  };

  const goProfile = () => {
    safeNavigate(['Profile', 'PatientProfile', 'EditProfile', 'Settings', 'PatientSettings']);
  };

  const goSearch = () => {
    safeNavigate(['SearchDoctor', 'SearchDoctors', 'DoctorSearch']);
  };

  const goDoctorDetail = (doctor: Doctor) => {
    safeNavigate(['DoctorDetail', 'DoctorDetails'], { doctorId: doctor.id, doctor });
  };

  const handleRatingSubmit = async (appt: Appointment, rating: number, comment: string) => {
    if (!user?.uid || !appt.doctorId) return;

    try {
      setSubmittingRating(true);

      await addDoc(collection(db, 'reviews'), {
        patientId: user.uid,
        patientName: userName,
        doctorId: appt.doctorId,
        appointmentId: appt.id,
        rating,
        comment: comment || '',
        createdAt: Timestamp.now(),
      });

      await updateDoc(doc(db, 'appointments', appt.id), {
        rated: true,
      });

      setRatingAppt(null);
    } catch (e) {
      console.error('Rating error:', e);
    } finally {
      setSubmittingRating(false);
    }
  };

  const upcoming = useMemo(
    () => appointments.filter((a) => a.status === 'confirmed' || a.status === 'pending'),
    [appointments]
  );

  const completed = useMemo(
    () => appointments.filter((a) => a.status === 'completed'),
    [appointments]
  );

  const cancelled = useMemo(
    () => appointments.filter((a) => a.status === 'cancelled').length,
    [appointments]
  );

  const nextAppt = useMemo(() => upcoming[0] ?? null, [upcoming]);

  const availDoctors = useMemo(
    () => doctors.filter((d) => d.status === 'active' || d.isVerified).slice(0, 5),
    [doctors]
  );

  const needsRating = useMemo(
    () => completed.filter((a) => !a.rated),
    [completed]
  );

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const greetIcon = hour < 12 ? '🌤️' : hour < 17 ? '☀️' : '🌙';

  const displayName = userName || user?.fullName || user?.name || 'Patient';
  const userPhoto = photoURL || user?.photoURL || null;
  const initials =
    displayName
      .split(' ')
      .slice(0, 2)
      .map((w: string) => w[0]?.toUpperCase() ?? '')
      .join('') || 'P';

  if (loading) return <Skeleton colors={colors} />;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <Animated.View style={{ transform: [{ scale: hScale }] }}>
        <LinearGradient
          colors={[
            colors.primary ?? '#6B8F71',
            colors.primaryDark ?? '#5A7A5F',
            colors.secondary ?? '#BB8A52',
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.glow1} pointerEvents="none" />
          <View style={S.glow2} pointerEvents="none" />
          <View style={S.glow3} pointerEvents="none" />
          <View style={[S.ring1, { borderColor: `${accent}22` }]} pointerEvents="none" />
          <View style={[S.ring2, { borderColor: `${accent}18` }]} pointerEvents="none" />

          <View style={S.hRow}>
            <View style={S.profileWrap}>
              <View style={S.avatarRing}>
                <Avatar url={userPhoto} initials={initials} size={46} />
              </View>

              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={S.greeting}>
                  {greeting} {greetIcon}
                </Text>
                <Text style={S.userName} numberOfLines={1}>
                  {displayName}
                </Text>
              </View>
            </View>

            <View style={S.hActions}>
              <TouchableOpacity style={S.circBtn} onPress={goNotifications} activeOpacity={0.88}>
                <Ionicons name="notifications-outline" size={18} color="#FFF" />
                {notifCount > 0 && (
                  <View style={S.nBadge}>
                    <Text style={S.nBadgeTxt}>{notifCount > 9 ? '9+' : notifCount}</Text>
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity style={S.circBtn} onPress={goSearch} activeOpacity={0.88}>
                <Ionicons name="search-outline" size={18} color="#FFF" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={S.statsRow}>
            {[
              { icon: 'calendar', val: appointments.length, lbl: 'Total', col: '#FFF' },
              { icon: 'time', val: upcoming.length, lbl: 'Upcoming', col: '#FCD34D' },
              { icon: 'checkmark-circle', val: completed.length, lbl: 'Done', col: '#6EE7B7' },
              { icon: 'close-circle', val: cancelled, lbl: 'Cancelled', col: '#FCA5A5' },
            ].map((s, i) => (
              <View key={i} style={[S.statChip, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
                <Ionicons name={s.icon as any} size={13} color={s.col} />
                <Text style={S.statVal}>{s.val}</Text>
                <Text style={S.statLbl}>{s.lbl}</Text>
              </View>
            ))}
          </View>

          <View style={S.quickRow}>
            <QuickAction
              icon="search-outline"
              label="Find"
              color="#6366F1"
              onPress={goSearch}
              labelColor="rgba(255,255,255,0.92)"
            />
            <QuickAction
              icon="calendar-outline"
              label="Book"
              color="#10B981"
              onPress={goSearch}
              labelColor="rgba(255,255,255,0.92)"
            />
            <QuickAction
              icon="receipt-outline"
              label="History"
              color="#F59E0B"
              onPress={goAppointments}
              labelColor="rgba(255,255,255,0.92)"
            />
            <QuickAction
              icon="star-outline"
              label="Rate"
              color="#F97316"
              onPress={goAppointments}
              badge={needsRating.length}
              labelColor="rgba(255,255,255,0.92)"
            />
            <QuickAction
              icon="person-outline"
              label="Profile"
              color="#8B5CF6"
              onPress={goProfile}
              labelColor="rgba(255,255,255,0.92)"
            />
          </View>
        </LinearGradient>
      </Animated.View>

      <Animated.View
        style={[
          { flex: 1 },
          {
            opacity: fadeA,
            transform: [{ translateY: slideA }],
          },
        ]}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={S.scroll}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => setRefreshing(true)}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
        >
          <HealthTip colors={colors} />

          {nextAppt && <NextAppointmentBanner appt={nextAppt} onPress={goAppointments} />}

          <View style={S.section}>
            <SecHeader
              title="Upcoming"
              count={upcoming.length}
              live
              pulseA={pulseA}
              onSeeAll={goAppointments}
              colors={colors}
            />

            {upcoming.length > 0 ? (
              upcoming.slice(0, 3).map((appt, i) => (
                <AppointmentCard
                  key={appt.id}
                  appt={appt}
                  colors={colors}
                  index={i}
                  onPress={goAppointments}
                />
              ))
            ) : (
              <View
                style={[
                  S.emptyCard,
                  {
                    backgroundColor: colors.card ?? colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <LinearGradient
                  colors={[`${colors.primary}20`, `${colors.primary}06`]}
                  style={S.emptyIconWrap}
                >
                  <Ionicons name="calendar-outline" size={36} color={colors.primary} />
                </LinearGradient>

                <Text style={[S.emptyTitle, { color: colors.text }]}>
                  No upcoming appointments
                </Text>

                <Text style={[S.emptySub, { color: colors.textSecondary }]}>
                  Book a doctor to get started
                </Text>

                <TouchableOpacity
                  style={[S.emptyBtn, { backgroundColor: colors.primary }]}
                  onPress={goSearch}
                  activeOpacity={0.88}
                >
                  <Ionicons name="add-circle-outline" size={15} color="#FFF" />
                  <Text style={S.emptyBtnTxt}>Book Appointment</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {needsRating.length > 0 && (
            <View style={S.section}>
              <SecHeader title="Rate Your Visits" count={needsRating.length} colors={colors} />

              {needsRating.slice(0, 2).map((appt, i) => (
                <AppointmentCard
                  key={appt.id}
                  appt={appt}
                  colors={colors}
                  index={i}
                  onPress={goAppointments}
                  onRate={() => setRatingAppt(appt)}
                />
              ))}
            </View>
          )}

          <View style={S.section}>
            <SecHeader
              title="Top Doctors"
              count={availDoctors.length}
              onSeeAll={goSearch}
              colors={colors}
            />

            {availDoctors.length === 0 ? (
              <View
                style={[
                  S.emptyCard,
                  {
                    backgroundColor: colors.card ?? colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={[S.emptyRound, { backgroundColor: `${colors.primary}12` }]}>
                  <Ionicons name="medkit-outline" size={36} color={colors.primary} />
                </View>
                <Text style={[S.emptyTitle, { color: colors.text }]}>No doctors available</Text>
              </View>
            ) : (
              availDoctors.map((doctor, i) => (
                <DoctorCard
                  key={doctor.id}
                  doctor={doctor}
                  colors={colors}
                  index={i}
                  onPress={() => goDoctorDetail(doctor)}
                />
              ))
            )}
          </View>

          <View style={{ height: 110 }} />
        </ScrollView>
      </Animated.View>

      <RatingModal
        visible={ratingAppt !== null}
        appt={ratingAppt}
        onClose={() => setRatingAppt(null)}
        onSubmit={handleRatingSubmit}
      />

      {submittingRating && (
        <View style={S.loadingOverlay} pointerEvents="none">
          <View style={S.loadingChip}>
            <ActivityIndicator size="small" color="#6366F1" />
            <Text style={S.loadingText}>Saving rating...</Text>
          </View>
        </View>
      )}
    </View>
  );
};

const S = StyleSheet.create({
  root: {
    flex: 1,
  },

  hdr: {
    paddingTop: STATUS_H + 14,
    paddingHorizontal: PAD + 2,
    paddingBottom: 24,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: 'hidden',
  },
  glow1: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(255,255,255,0.07)',
    top: -90,
    right: -70,
  },
  glow2: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255,255,255,0.05)',
    bottom: -40,
    left: -50,
  },
  glow3: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.04)',
    top: 40,
    left: SW / 2,
  },
  ring1: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1,
    top: -105,
    left: -80,
  },
  ring2: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 1,
    right: -45,
    bottom: -50,
  },

  hRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profileWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  avatarRing: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.45)',
    padding: 3,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  greeting: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
    fontWeight: '500',
  },
  userName: {
    color: '#FFF',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginTop: 1,
  },
  hActions: {
    flexDirection: 'row',
    gap: 8,
  },
  circBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
    paddingHorizontal: 2,
  },
  nBadgeTxt: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '900',
  },

  statsRow: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 16,
  },
  statChip: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 10,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  statVal: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '900',
  },
  statLbl: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 8,
    fontWeight: '700',
  },

  quickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    paddingHorizontal: 2,
  },

  scroll: {
    padding: PAD,
    paddingTop: 18,
  },
  section: {
    marginBottom: 24,
  },

  emptyCard: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 28,
    borderRadius: 24,
    borderWidth: 1,
  },
  emptyIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyRound: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 12,
    fontWeight: '500',
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
    marginTop: 4,
  },
  emptyBtnTxt: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '900',
  },

  loadingOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 24,
    alignItems: 'center',
  },
  loadingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 5,
  },
  loadingText: {
    color: '#374151',
    fontSize: 12,
    fontWeight: '700',
  },
});

export default PatientHomeScreen;
