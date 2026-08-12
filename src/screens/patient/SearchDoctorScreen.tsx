// src/screens/patient/SearchDoctorScreen.tsx
import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TextInput, FlatList,
  TouchableOpacity, ActivityIndicator, Animated,
  Platform, StatusBar, Dimensions, Easing, Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons }       from '@expo/vector-icons';
import { useTheme }       from '../../context/ThemeContext';
import { db }             from '../../firebase/config';
import { collection, query, onSnapshot, limit } from 'firebase/firestore';

const { width: SW } = Dimensions.get('window');
const IS_IOS        = Platform.OS === 'ios';
const STATUS_H      = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

// ══════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════
interface DoctorRaw {
  fullName?: string;       name?: string;
  specialization?: string; specialty?: string;
  consultFee?: number;     fee?: number;
  consultationFee?: number; price?: number;
  amount?: number;         visitFee?: number;
  experience?: number;     experienceYears?: number;
  rating?: number;         avgRating?: number;
  totalReviews?: number;   reviews?: number;
  availability?: any;      hospital?: string;
  qualification?: string;
  status?: string;         isVerified?: boolean;
  photoURL?: string;
}
interface Doctor extends DoctorRaw {
  id: string;
  _name: string;
  _specialty: string;
  _fee: number;
  _experience: number;
  _rating: number;
  _reviews: number;
}

// ══════════════════════════════════════════════════
// RESOLVER
// ══════════════════════════════════════════════════
function resolveDoctor(id: string, raw: DoctorRaw): Doctor {
  return {
    id, ...raw,
    _name:       String(raw?.fullName       ?? raw?.name            ?? 'Unknown'),
    _specialty:  String(raw?.specialization ?? raw?.specialty       ?? 'General'),
    _fee:        Number(raw?.consultFee     ?? raw?.fee             ?? raw?.consultationFee ?? raw?.visitFee ?? raw?.price ?? raw?.amount ?? 0),
    _experience: Number(raw?.experience     ?? raw?.experienceYears ?? 0),
    _rating:     Number(raw?.rating         ?? raw?.avgRating       ?? 0),
    _reviews:    Number(raw?.totalReviews   ?? raw?.reviews         ?? 0),
  };
}

const fmt = (n: any) => Number(n ?? 0).toLocaleString();
const fix = (n: any, d = 1) => Number(n ?? 0).toFixed(d);

const SPECIALTIES = [
  'All', 'Cardiologist', 'Dermatologist', 'Orthopedic',
  'Pediatrician', 'Neurologist', 'General', 'ENT', 'Gynecologist',
];

// ══════════════════════════════════════════════════
// AVATAR  ✅ no radius prop — uses size/2
// ══════════════════════════════════════════════════
const Avatar: React.FC<{
  url?: string | null;
  initials: string;
  size: number;
  bgColor?: string;
}> = ({ url, initials, size, bgColor = '#6366F1' }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [url]);

  if (url && !failed) {
    return (
      <Image
        source={{ uri: url }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <View style={{
      width: size, height: size, borderRadius: size / 2,
      backgroundColor: bgColor,
      alignItems: 'center', justifyContent: 'center',
    }}>
      <Text style={{ color: '#FFF', fontSize: size * 0.36, fontWeight: '900' }}>
        {initials}
      </Text>
    </View>
  );
};

// ══════════════════════════════════════════════════
// DOCTOR CARD
// ══════════════════════════════════════════════════
const DoctorCard: React.FC<{
  doctor: Doctor; colors: any; index: number; onPress: () => void;
}> = ({ doctor, colors, index, onPress }) => {
  const fadeA  = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(28)).current;
  const sc     = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA, {
        toValue: 1, duration: 340, delay: index * 60,
        easing: Easing.out(Easing.quad), useNativeDriver: true,
      }),
      Animated.spring(slideA, {
        toValue: 0, tension: 65, friction: 11,
        delay: index * 60, useNativeDriver: true,
      } as any),
    ]).start();
  }, []);

  const initials  = doctor._name.split(' ').slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('') || 'DR';
  const stars     = Math.min(5, Math.max(0, Math.round(doctor._rating)));
  const available = doctor.status === 'active' || !!doctor.isVerified;

  return (
    <Animated.View style={{
      opacity: fadeA,
      transform: [{ translateY: slideA }, { scale: sc }],
      marginBottom: 14,
    }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={() =>
          Animated.spring(sc, { toValue: 0.97, useNativeDriver: true, speed: 50 }).start()
        }
        onPressOut={() =>
          Animated.spring(sc, { toValue: 1, useNativeDriver: true, speed: 20 }).start()
        }
        activeOpacity={1}
      >
        <View style={[DC.card, { backgroundColor: colors.card ?? colors.surface }]}>

          {/* ── Left gradient panel ── */}
          <LinearGradient
            colors={[colors.primary, (colors.primaryDark ?? colors.primary) + 'AA']}
            start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }}
            style={DC.left}
          >
            <View style={DC.leftGlow} />
            <View style={DC.avatarRing}>
              {/* ✅ no radius prop */}
              <Avatar
                url={doctor.photoURL}
                initials={initials}
                size={52}
                bgColor="rgba(255,255,255,0.25)"
              />
            </View>
            <Text style={DC.dName} numberOfLines={2}>{doctor._name}</Text>
            <View style={DC.specPill}>
              <Ionicons name="medical" size={8} color="rgba(255,255,255,0.85)" />
              <Text style={DC.specTxt} numberOfLines={1}>{doctor._specialty}</Text>
            </View>
            <View style={DC.starsRow}>
              {[1,2,3,4,5].map(s => (
                <Ionicons
                  key={s}
                  name={s <= stars ? 'star' : 'star-outline'}
                  size={9} color="#FFF"
                />
              ))}
              <Text style={DC.ratingTxt}>{fix(doctor._rating)}</Text>
            </View>
            {doctor._reviews > 0 && (
              <Text style={DC.reviewsTxt}>({doctor._reviews} reviews)</Text>
            )}
          </LinearGradient>

          {/* ── Right detail panel ── */}
          <View style={DC.right}>

            {/* Fee */}
            <View style={DC.detailRow}>
              <View style={[DC.dIcon, { backgroundColor: '#10B98118' }]}>
                <Ionicons name="cash-outline" size={13} color="#10B981" />
              </View>
              <View>
                <Text style={[DC.dLbl, { color: colors.textTertiary }]}>CONSULT FEE</Text>
                <Text style={[DC.dVal, { color: colors.text }]}>
                  {doctor._fee > 0 ? `Rs. ${fmt(doctor._fee)}` : 'Free'}
                </Text>
              </View>
            </View>

            {/* Experience */}
            <View style={DC.detailRow}>
              <View style={[DC.dIcon, { backgroundColor: '#6366F118' }]}>
                <Ionicons name="time-outline" size={13} color="#6366F1" />
              </View>
              <View>
                <Text style={[DC.dLbl, { color: colors.textTertiary }]}>EXPERIENCE</Text>
                <Text style={[DC.dVal, { color: colors.text }]}>{doctor._experience} yrs</Text>
              </View>
            </View>

            {/* Hospital */}
            {!!doctor.hospital && (
              <View style={DC.detailRow}>
                <View style={[DC.dIcon, { backgroundColor: '#F59E0B18' }]}>
                  <Ionicons name="business-outline" size={13} color="#F59E0B" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[DC.dLbl, { color: colors.textTertiary }]}>HOSPITAL</Text>
                  <Text style={[DC.dVal, { color: colors.text }]} numberOfLines={1}>
                    {String(doctor.hospital)}
                  </Text>
                </View>
              </View>
            )}

            {/* Qualification */}
            {!!doctor.qualification && (
              <View style={DC.detailRow}>
                <View style={[DC.dIcon, { backgroundColor: '#8B5CF618' }]}>
                  <Ionicons name="school-outline" size={13} color="#8B5CF6" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[DC.dLbl, { color: colors.textTertiary }]}>QUALIFICATION</Text>
                  <Text style={[DC.dVal, { color: colors.text }]} numberOfLines={1}>
                    {String(doctor.qualification)}
                  </Text>
                </View>
              </View>
            )}

            {/* Availability */}
            <View style={[DC.avBadge, {
              backgroundColor: available ? '#10B98114' : '#F59E0B14',
            }]}>
              <View style={[DC.avDot, { backgroundColor: available ? '#10B981' : '#F59E0B' }]} />
              <Text style={[DC.avTxt, { color: available ? '#10B981' : '#F59E0B' }]}>
                {available ? 'Available Now' : 'Busy'}
              </Text>
            </View>

            {/* Book button */}
            <TouchableOpacity
              style={[DC.bookBtn, { backgroundColor: colors.primary }]}
              onPress={onPress}
              activeOpacity={0.85}
            >
              <Ionicons name="calendar-outline" size={13} color="#FFF" />
              <Text style={DC.bookBtnTxt}>Book Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const DC = StyleSheet.create({
  card:       { flexDirection: 'row', borderRadius: 22, overflow: 'hidden' },
  left:       { width: SW * 0.36, paddingVertical: 16, paddingHorizontal: 10, alignItems: 'center', gap: 6, overflow: 'hidden' },
  leftGlow:   { position: 'absolute', width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.1)', top: -20, right: -20 },
  avatarRing: { width: 62, height: 62, borderRadius: 31, borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.5)', padding: 3, alignItems: 'center', justifyContent: 'center' },
  dName:      { color: '#FFF', fontSize: 11, fontWeight: '800', textAlign: 'center', lineHeight: 15 },
  specPill:   { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, maxWidth: '100%' },
  specTxt:    { color: 'rgba(255,255,255,0.92)', fontSize: 8, fontWeight: '700' },
  starsRow:   { flexDirection: 'row', alignItems: 'center', gap: 2 },
  ratingTxt:  { color: '#FFF', fontSize: 9, fontWeight: '800', marginLeft: 3 },
  reviewsTxt: { color: 'rgba(255,255,255,0.6)', fontSize: 8 },
  right:      { flex: 1, padding: 12, gap: 8, justifyContent: 'center' },
  detailRow:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dIcon:      { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  dLbl:       { fontSize: 8, fontWeight: '700', letterSpacing: 0.5 },
  dVal:       { fontSize: 12, fontWeight: '800', marginTop: 1 },
  avBadge:    { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start' },
  avDot:      { width: 6, height: 6, borderRadius: 3 },
  avTxt:      { fontSize: 10, fontWeight: '700' },
  bookBtn:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 9, borderRadius: 12 },
  bookBtnTxt: { color: '#FFF', fontSize: 11, fontWeight: '800' },
});

// ══════════════════════════════════════════════════
// EMPTY STATE
// ══════════════════════════════════════════════════
const EmptyState: React.FC<{ searchQuery: string; colors: any }> = ({ searchQuery: q, colors }) => (
  <View style={ES.wrap}>
    <View style={[ES.iconBox, { backgroundColor: colors.primary + '14' }]}>
      <Ionicons name="search-outline" size={48} color={colors.primary} />
    </View>
    <Text style={[ES.title, { color: colors.text }]}>
      {q.length > 0 ? `No results for "${q}"` : 'No doctors found'}
    </Text>
    <Text style={[ES.sub, { color: colors.textSecondary }]}>
      {q.length > 0
        ? 'Try a different name, specialty or hospital'
        : 'Doctors will appear here once added'}
    </Text>
  </View>
);
const ES = StyleSheet.create({
  wrap:    { alignItems: 'center', paddingTop: 60, gap: 12 },
  iconBox: { width: 90, height: 90, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  title:   { fontSize: 16, fontWeight: '800' },
  sub:     { fontSize: 13, fontWeight: '500', textAlign: 'center', paddingHorizontal: 32 },
});

// ══════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════
export const SearchDoctorScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme() as any;

  const [searchQuery,       setSearchQuery]       = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');
  const [doctors,           setDoctors]           = useState<Doctor[]>([]);
  const [loading,           setLoading]           = useState(true);

  const headerScale = useRef(new Animated.Value(0.97)).current;
  const fadeA       = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(headerScale, { toValue: 1, tension: 60, friction: 10, useNativeDriver: true }),
      Animated.timing(fadeA, { toValue: 1, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, []);

  // ✅ Real-time listener
  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'doctors'), limit(50)),
      snap => {
        setDoctors(snap.docs.map(d => resolveDoctor(d.id, d.data() as DoctorRaw)));
        setLoading(false);
      },
      err => { console.warn('SearchDoctors:', err.message); setLoading(false); }
    );
    return unsub;
  }, []);

  // ✅ Safe filter — String() guards every field before toLowerCase
  const filteredDoctors = doctors.filter(doctor => {
    const q    = String(searchQuery ?? '').toLowerCase().trim();
    const name = String(doctor._name        ?? '').toLowerCase();
    const spec = String(doctor._specialty   ?? '').toLowerCase();
    const hosp = String(doctor.hospital     ?? '').toLowerCase();
    const qual = String(doctor.qualification ?? '').toLowerCase();

    const matchesSearch =
      q.length === 0 ||
      name.includes(q) ||
      spec.includes(q) ||
      hosp.includes(q) ||
      qual.includes(q);

    const matchesSpecialty =
      selectedSpecialty === 'All' ||
      String(doctor._specialty ?? '').toLowerCase() ===
      String(selectedSpecialty).toLowerCase();

    return matchesSearch && matchesSpecialty;
  });

  if (loading) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <LinearGradient
          colors={[colors.primary, colors.primary + 'BB']}
          style={S.loadHdr}
        />
        <View style={S.loadBody}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[S.loadTxt, { color: colors.textSecondary }]}>Finding doctors…</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>

      {/* ══════════ HEADER ══════════ */}
      <Animated.View style={{ transform: [{ scale: headerScale }] }}>
        <LinearGradient
          colors={[colors.primary, (colors.primaryDark ?? colors.primary) + 'BB']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.hdrGlow1} pointerEvents="none" />
          <View style={S.hdrGlow2} pointerEvents="none" />

          <View style={S.hRow}>
            <TouchableOpacity style={S.backBtn} onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={S.hTitle}>Find Doctors</Text>
              <Text style={S.hSub}>
                {filteredDoctors.length} doctor{filteredDoctors.length !== 1 ? 's' : ''} available
              </Text>
            </View>
          </View>

          {/* Search bar */}
          <View style={[S.searchBox, { backgroundColor: colors.surface }]}>
            <Ionicons name="search" size={18} color={colors.textTertiary} />
            <TextInput
              style={[S.searchInput, { color: colors.text }]}
              placeholder="Search by name, specialty, hospital…"
              placeholderTextColor={colors.textTertiary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
              </TouchableOpacity>
            )}
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ══════════ SPECIALTY CHIPS ══════════ */}
      <Animated.View style={{ opacity: fadeA }}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={SPECIALTIES}
          keyExtractor={item => item}
          contentContainerStyle={S.chipList}
          renderItem={({ item }) => {
            const active = selectedSpecialty === item;
            return (
              <TouchableOpacity
                onPress={() => setSelectedSpecialty(item)}
                style={[S.chip, {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor:     active ? colors.primary : colors.border,
                }]}
                activeOpacity={0.8}
              >
                <Text style={[S.chipTxt, { color: active ? '#FFF' : colors.text }]}>
                  {item}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </Animated.View>

      {/* ══════════ DOCTOR LIST ══════════ */}
      <Animated.View style={[{ flex: 1 }, { opacity: fadeA }]}>
        <FlatList
          data={filteredDoctors}
          keyExtractor={item => item.id}
          contentContainerStyle={S.list}
          showsVerticalScrollIndicator={false}
          // ✅ item instead of doctor — was the ReferenceError crash
          renderItem={({ item, index }) => (
            <DoctorCard
              doctor={item}
              colors={colors}
              index={index}
              onPress={() =>
                navigation.navigate('DoctorDetail', {
                  doctorId: item.id,
                  doctor:   item,
                })
              }
            />
          )}
          ListEmptyComponent={
            <EmptyState searchQuery={searchQuery} colors={colors} />
          }
        />
      </Animated.View>
    </View>
  );
};

// ══════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════
const S = StyleSheet.create({
  root:     { flex: 1 },
  hdr:      { paddingTop: STATUS_H + 12, paddingHorizontal: 18, paddingBottom: 22, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' },
  hdrGlow1: { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.07)', top: -70,  right: -50 },
  hdrGlow2: { position: 'absolute', width: 130, height: 130, borderRadius: 65,  backgroundColor: 'rgba(255,255,255,0.05)', bottom: -30, left: -30 },
  hRow:     { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  backBtn:  { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.28)', alignItems: 'center', justifyContent: 'center' },
  hTitle:   { color: '#FFF', fontSize: 20, fontWeight: '900' },
  hSub:     { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '500', marginTop: 2 },
  searchBox:   { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, borderRadius: 16, height: 48, gap: 10 },
  searchInput: { flex: 1, fontSize: 14, fontWeight: '500' },
  chipList: { paddingHorizontal: 16, paddingVertical: 14, gap: 8 },
  chip:     { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, marginRight: 8 },
  chipTxt:  { fontSize: 12, fontWeight: '700' },
  list:     { padding: 16, paddingTop: 4, paddingBottom: 100 },
  loadHdr:  { height: STATUS_H + 120, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  loadBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  loadTxt:  { fontSize: 14, fontWeight: '600' },
});
