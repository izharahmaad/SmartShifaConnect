// src/screens/patient/PatientProfileScreen.tsx
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Animated,
  Platform,
  StatusBar,
  Dimensions,
  Easing,
  Image,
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
  doc,
  limit,
} from 'firebase/firestore';

const { width: SW } = Dimensions.get('window');
const IS_IOS = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;
const PAD = 16;

// ══════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════
const safeName = (authUser: any, userDoc?: any) =>
  String(
    userDoc?.fullName ||
      userDoc?.name ||
      authUser?.fullName ||
      authUser?.name ||
      authUser?.displayName ||
      'Patient'
  );

const safeInitials = (authUser: any, userDoc?: any) => {
  const n = safeName(authUser, userDoc);
  return (
    n
      .split(' ')
      .slice(0, 2)
      .map((w: string) => (w && w[0] ? w[0].toUpperCase() : ''))
      .join('') || 'P'
  );
};

// ══════════════════════════════════════════════════════════════════════
// AVATAR
// ══════════════════════════════════════════════════════════════════════
const Avatar: React.FC<{
  url?: string | null;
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
        backgroundColor: 'rgba(255,255,255,0.20)',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: '#FFF',
          fontSize: size * 0.34,
          fontWeight: '900',
        }}
      >
        {initials}
      </Text>
    </View>
  );
};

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
      <View style={{ padding: PAD, gap: 14, marginTop: -10 }}>
        <View style={[SK.card, { backgroundColor: colors.surface, height: 180 }]} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {[1, 2, 3].map((i) => (
            <View
              key={i}
              style={[SK.card, { flex: 1, backgroundColor: colors.surface, height: 90 }]}
            />
          ))}
        </View>
        <View style={[SK.card, { backgroundColor: colors.surface, height: 260 }]} />
      </View>
    </Animated.View>
  );
};

const SK = StyleSheet.create({
  hdr: {
    height: STATUS_H + 250,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
  },
  card: {
    borderRadius: 22,
  },
});

// ══════════════════════════════════════════════════════════════════════
// STAT CARD
// ══════════════════════════════════════════════════════════════════════
const StatCard: React.FC<{
  icon: string;
  value: string | number;
  label: string;
  color: string;
  colors: any;
}> = ({ icon, value, label, color, colors }) => (
  <View
    style={[
      SC.card,
      {
        backgroundColor: colors.card ?? colors.surface,
        borderColor: `${color}20`,
        ...(IS_IOS
          ? {
              shadowColor: color,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.12,
              shadowRadius: 10,
            }
          : { elevation: 2 }),
      },
    ]}
  >
    <View style={[SC.iconBox, { backgroundColor: `${color}18` }]}>
      <Ionicons name={icon as any} size={18} color={color} />
    </View>
    <Text style={[SC.val, { color }]}>{value}</Text>
    <Text style={[SC.lbl, { color: colors.textSecondary }]}>{label}</Text>
  </View>
);

const SC = StyleSheet.create({
  card: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  val: {
    fontSize: 21,
    fontWeight: '900',
  },
  lbl: {
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
});

// ══════════════════════════════════════════════════════════════════════
// INFO ROW
// ══════════════════════════════════════════════════════════════════════
const InfoRow: React.FC<{
  icon: string;
  color: string;
  label: string;
  value: string;
  colors: any;
  isLast?: boolean;
}> = ({ icon, color, label, value, colors, isLast }) => (
  <>
    <View style={IR.row}>
      <View style={[IR.iconBox, { backgroundColor: `${color}16` }]}>
        <Ionicons name={icon as any} size={17} color={color} />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={[IR.label, { color: colors.textTertiary }]}>{label}</Text>
        <Text style={[IR.value, { color: colors.text }]} numberOfLines={2}>
          {value || 'Not set'}
        </Text>
      </View>
    </View>

    {!isLast && <View style={[IR.div, { backgroundColor: colors.border }]} />}
  </>
);

const IR = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginBottom: 3,
  },
  value: {
    fontSize: 14,
    fontWeight: '700',
  },
  div: {
    height: StyleSheet.hairlineWidth,
  },
});

// ══════════════════════════════════════════════════════════════════════
// SECTION CARD
// ══════════════════════════════════════════════════════════════════════
const SectionCard: React.FC<{
  title: string;
  icon: string;
  colors: any;
  children: React.ReactNode;
}> = ({ title, icon, colors, children }) => (
  <View style={GS.wrap}>
    <View style={GS.header}>
      <View style={[GS.headIcon, { backgroundColor: `${colors.primary}14` }]}>
        <Ionicons name={icon as any} size={12} color={colors.primary} />
      </View>
      <Text style={[GS.title, { color: colors.textTertiary }]}>{title}</Text>
    </View>

    <View
      style={[
        GS.card,
        {
          backgroundColor: colors.card ?? colors.surface,
          borderColor: colors.border,
          ...(IS_IOS
            ? {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.06,
                shadowRadius: 10,
              }
            : { elevation: 2 }),
        },
      ]}
    >
      {children}
    </View>
  </View>
);

const GS = StyleSheet.create({
  wrap: {
    marginBottom: 22,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 9,
    marginLeft: 2,
  },
  headIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.15,
    textTransform: 'uppercase',
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
});

// ══════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════════
export const PatientProfileScreen: React.FC = () => {
  const { colors } = useTheme() as any;
  const { user } = useAuth() as any;

  const [loading, setLoading] = useState(true);
  const [userDoc, setUserDoc] = useState<any>(null);
  const [patientData, setPatientData] = useState<any>(null);
  const [appointments, setAppointments] = useState<any[]>([]);

  const fadeA = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(24)).current;
  const hScale = useRef(new Animated.Value(0.97)).current;
  const pulseA = useRef(new Animated.Value(1)).current;
  const avatarScale = useRef(new Animated.Value(0.84)).current;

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
        Animated.spring(avatarScale, {
          toValue: 1,
          tension: 55,
          friction: 8,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [loading, fadeA, slideA, hScale, avatarScale]);

  // realtime user + patient + appointments
  useEffect(() => {
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    const unsubUser = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) setUserDoc(snap.data());
      },
      (err) => console.warn('Profile user:', err.message)
    );

    const unsubPatient = onSnapshot(
      doc(db, 'patients', user.uid),
      (snap) => {
        if (snap.exists()) setPatientData(snap.data());
      },
      (err) => console.warn('Profile patient:', err.message)
    );

    const unsubAppts = onSnapshot(
      query(collection(db, 'appointments'), where('patientId', '==', user.uid), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort(
          (a: any, b: any) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
        );
        setAppointments(list);
        setLoading(false);
      },
      (err) => {
        console.warn('Profile appointments:', err.message);
        setLoading(false);
      }
    );

    return () => {
      unsubUser();
      unsubPatient();
      unsubAppts();
    };
  }, [user?.uid]);

  const displayName = safeName(user, userDoc);
  const initials = safeInitials(user, userDoc);
  const email = String(userDoc?.email || user?.email || '—');
  const photoURL = userDoc?.photoURL || user?.photoURL || null;
  const phone = String(
    userDoc?.phone ||
      userDoc?.phoneNumber ||
      patientData?.phone ||
      patientData?.phoneNumber ||
      'Not set'
  );
  const city = String(patientData?.city || userDoc?.city || 'Not set');
  const address = String(patientData?.address || userDoc?.address || 'Not set');
  const age = patientData?.age || userDoc?.age || null;
  const gender = String(patientData?.gender || userDoc?.gender || 'Not set');
  const bloodGroup = String(patientData?.bloodGroup || userDoc?.bloodGroup || 'Not set');
  const allergies = String(patientData?.allergies || userDoc?.allergies || 'Not set');
  const medHistory = String(patientData?.medHistory || userDoc?.medHistory || 'Not set');

  const totalAppts = appointments.length;
  const upcomingAppts = useMemo(
    () => appointments.filter((a: any) => a.status === 'confirmed' || a.status === 'pending').length,
    [appointments]
  );
  const completedAppts = useMemo(
    () => appointments.filter((a: any) => a.status === 'completed').length,
    [appointments]
  );

  if (loading) return <Skeleton colors={colors} />;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <Animated.View style={{ transform: [{ scale: hScale }] }}>
        <LinearGradient
          colors={[
            colors.primary ?? '#6366F1',
            colors.primaryDark ?? (colors.primary ?? '#6366F1'),
            (colors.accent ?? '#F59E0B') + 'CC',
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.glow1} pointerEvents="none" />
          <View style={S.glow2} pointerEvents="none" />
          <View style={S.glow3} pointerEvents="none" />
          <View style={S.ring1} pointerEvents="none" />
          <View style={S.ring2} pointerEvents="none" />

          <View style={S.navRow}>
            <View style={{ flex: 1 }}>
              <View style={S.liveBadge}>
                <Animated.View style={[S.liveDot, { transform: [{ scale: pulseA }] }]} />
                <Text style={S.liveTxt}>Real-time Profile</Text>
              </View>
              <Text style={S.navTitle}>Patient Profile</Text>
            </View>
          </View>

          <View style={S.profileCard}>
            <View style={S.avatarSection}>
              <Animated.View style={{ transform: [{ scale: avatarScale }] }}>
                <View style={S.avatarOuter}>
                  <View style={S.avatarRing}>
                    <Avatar url={photoURL} initials={initials} size={84} />
                  </View>
                </View>
              </Animated.View>

              <View style={{ flex: 1 }}>
                <Text style={S.displayName} numberOfLines={1}>
                  {displayName}
                </Text>
                <Text style={S.emailTxt} numberOfLines={1}>
                  {email}
                </Text>

                <View style={S.badgesRow}>
                  <View style={[S.badge, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
                    <Ionicons name="person" size={10} color="#FFF" />
                    <Text style={S.badgeTxt}>Patient</Text>
                  </View>

                  <View style={[S.badge, { backgroundColor: '#10B98133' }]}>
                    <Ionicons name="sync" size={10} color="#A7F3D0" />
                    <Text style={[S.badgeTxt, { color: '#A7F3D0' }]}>Live</Text>
                  </View>
                </View>

                <Text style={S.helperText}>
                  Basic info updates here automatically when profile data changes.
                </Text>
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
          <View style={S.statsRow}>
            <StatCard
              icon="calendar-outline"
              value={totalAppts}
              label="Appointments"
              color="#6366F1"
              colors={colors}
            />
            <StatCard
              icon="time-outline"
              value={upcomingAppts}
              label="Upcoming"
              color="#10B981"
              colors={colors}
            />
            <StatCard
              icon="checkmark-circle-outline"
              value={completedAppts}
              label="Completed"
              color="#F59E0B"
              colors={colors}
            />
          </View>

          <SectionCard title="Basic Information" icon="person-outline" colors={colors}>
            <InfoRow
              icon="person-outline"
              color="#6366F1"
              label="Full Name"
              value={displayName}
              colors={colors}
            />
            <InfoRow
              icon="mail-outline"
              color="#10B981"
              label="Email"
              value={email}
              colors={colors}
            />
            <InfoRow
              icon="call-outline"
              color="#06B6D4"
              label="Phone Number"
              value={phone}
              colors={colors}
            />
            <InfoRow
              icon="location-outline"
              color="#8B5CF6"
              label="City"
              value={city}
              colors={colors}
            />
            <InfoRow
              icon="home-outline"
              color="#10B981"
              label="Address"
              value={address}
              colors={colors}
              isLast
            />
          </SectionCard>

          <SectionCard title="Health Information" icon="fitness-outline" colors={colors}>
            <InfoRow
              icon="calendar-outline"
              color="#F59E0B"
              label="Age"
              value={age ? `${age}` : 'Not set'}
              colors={colors}
            />
            <InfoRow
              icon="male-female-outline"
              color="#8B5CF6"
              label="Gender"
              value={gender}
              colors={colors}
            />
            <InfoRow
              icon="water-outline"
              color="#EF4444"
              label="Blood Group"
              value={bloodGroup}
              colors={colors}
            />
            <InfoRow
              icon="alert-circle-outline"
              color="#F59E0B"
              label="Known Allergies"
              value={allergies}
              colors={colors}
            />
            <InfoRow
              icon="document-text-outline"
              color="#6366F1"
              label="Medical History"
              value={medHistory}
              colors={colors}
              isLast
            />
          </SectionCard>

          <Text style={[S.version, { color: colors.textTertiary }]}>
            ShifaConnect · Patient Profile
          </Text>

          <View style={{ height: 80 }} />
        </ScrollView>
      </Animated.View>
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════════════════════════
const S = StyleSheet.create({
  root: {
    flex: 1,
  },

  hdr: {
    paddingTop: STATUS_H + 12,
    paddingHorizontal: 18,
    paddingBottom: 26,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: 'hidden',
    gap: 18,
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
    backgroundColor: 'rgba(255,255,255,0.04)',
    bottom: -40,
    left: -50,
  },
  glow3: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255,255,255,0.04)',
    top: 46,
    left: SW / 2 - 20,
  },
  ring1: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    top: -95,
    left: -70,
  },
  ring2: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    right: -15,
    bottom: 18,
  },

  navRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#4ADE80',
  },
  liveTxt: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 11,
    fontWeight: '700',
  },
  navTitle: {
    color: '#FFF',
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.4,
  },

  profileCard: {
    gap: 16,
  },
  avatarSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarOuter: {
    width: 98,
    height: 98,
    borderRadius: 49,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  avatarRing: {
    width: 90,
    height: 90,
    borderRadius: 45,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.42)',
    overflow: 'hidden',
  },
  displayName: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  emailTxt: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
    marginTop: 3,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeTxt: {
    color: '#FFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  helperText: {
    color: 'rgba(255,255,255,0.76)',
    fontSize: 11,
    marginTop: 10,
    lineHeight: 16,
    fontWeight: '600',
  },

  body: {
    flex: 1,
  },
  scroll: {
    padding: 16,
    paddingTop: 20,
  },

  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 22,
  },

  version: {
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 6,
  },
});

export default PatientProfileScreen;
