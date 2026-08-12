// src/screens/patient/AppointmentDetailScreen.tsx
import React, { useRef, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, Animated, Platform,
  StatusBar, Easing, Alert, Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons }       from '@expo/vector-icons';
import { useTheme }       from '../../context/ThemeContext';
import { useAuth }        from '../../context/AuthContext';
import { db }             from '../../firebase/config';
import {
  doc, updateDoc, addDoc,
  collection, increment, serverTimestamp,
} from 'firebase/firestore';

const IS_IOS   = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

const safeStr    = (v: any) => String(v  ?? '—');
const safeNum    = (v: any) => Number(v  ?? 0);
const safeLocale = (v: any) => safeNum(v).toLocaleString();

function typeIcon(type: string): string {
  const t = String(type || '').toLowerCase();
  if (t.includes('video')) return 'videocam';
  if (t.includes('chat'))  return 'chatbubble-ellipses';
  return 'person';
}

const STATUS_CFG: Record<string, {
  color: string; icon: string; gradient: [string, string]; label: string;
}> = {
  pending:   { color: '#F59E0B', icon: 'hourglass-outline',     gradient: ['#F59E0B', '#D97706'], label: 'Pending'   },
  confirmed: { color: '#10B981', icon: 'checkmark-circle',      gradient: ['#10B981', '#059669'], label: 'Confirmed' },
  upcoming:  { color: '#6366F1', icon: 'time',                  gradient: ['#6366F1', '#4F46E5'], label: 'Upcoming'  },
  completed: { color: '#06B6D4', icon: 'checkmark-done-circle', gradient: ['#06B6D4', '#0891B2'], label: 'Completed' },
  cancelled: { color: '#EF4444', icon: 'close-circle',          gradient: ['#EF4444', '#DC2626'], label: 'Cancelled' },
};
const getCfg = (s: string) => STATUS_CFG[s] ?? STATUS_CFG.pending;

// ══════════════════════════════════════════════════
// RATING MODAL
// ══════════════════════════════════════════════════
const RatingModal: React.FC<{
  visible: boolean;
  doctorName: string;
  onClose: () => void;
  onSubmit: (stars: number, comment: string) => Promise<void>;
}> = ({ visible, doctorName, onClose, onSubmit }) => {
  const [stars,   setStars]   = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const scaleA = useRef(new Animated.Value(0.85)).current;
  const fadeA  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setStars(0); setComment(''); setLoading(false);
      Animated.parallel([
        Animated.timing(fadeA,  { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.spring(scaleA, { toValue: 1, tension: 65, friction: 12, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeA,  { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(scaleA, { toValue: 0.88, duration: 180, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  const CHIPS = ['Excellent!', 'Very helpful', 'Professional', 'Great advice', 'Highly recommend', 'Good experience'];

  return (
    <Modal transparent animationType="none" visible={visible} onRequestClose={onClose}>
      <Animated.View style={[RM.backdrop, { opacity: fadeA }]}>
        <TouchableOpacity style={StyleSheet.absoluteFillObject} onPress={onClose} activeOpacity={1} />
      </Animated.View>
      <View style={RM.center} pointerEvents="box-none">
        <Animated.View style={[RM.sheet, { transform: [{ scale: scaleA }], opacity: fadeA }]}>
          <LinearGradient colors={['#6366F1', '#4F46E5']} style={RM.hdr}>
            <View style={RM.docAvatar}>
              <Text style={RM.docAvatarTxt}>
                {doctorName.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}
              </Text>
            </View>
            <Text style={RM.hdrTitle}>Rate Your Experience</Text>
            <Text style={RM.hdrSub}>{doctorName}</Text>
            <TouchableOpacity style={RM.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={18} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>
          </LinearGradient>

          <View style={RM.body}>
            <Text style={RM.starsLabel}>How was your consultation?</Text>
            <View style={RM.starsRow}>
              {[1,2,3,4,5].map(s => (
                <TouchableOpacity key={s} onPress={() => setStars(s)} activeOpacity={0.8}>
                  <Ionicons
                    name={s <= stars ? 'star' : 'star-outline'}
                    size={40}
                    color={s <= stars ? '#F59E0B' : '#CBD5E1'}
                  />
                </TouchableOpacity>
              ))}
            </View>
            {stars > 0 && (
              <Text style={RM.starWord}>
                {['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent!'][stars]}
              </Text>
            )}

            <View style={RM.chips}>
              {CHIPS.map(c => (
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
              onPress={async () => {
                setLoading(true);
                await onSubmit(stars, comment);
                setLoading(false);
              }}
              activeOpacity={0.85}
            >
              <LinearGradient colors={['#6366F1', '#4F46E5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={RM.submitGrad}>
                <Ionicons name="star" size={15} color="#FFF" />
                <Text style={RM.submitTxt}>{loading ? 'Submitting…' : 'Submit Rating'}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};
const RM = StyleSheet.create({
  backdrop:     { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.55)' },
  center:       { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheet:        { width: '100%', borderRadius: 28, overflow: 'hidden', backgroundColor: '#FFF' },
  hdr:          { padding: 24, alignItems: 'center', gap: 6, overflow: 'hidden' },
  docAvatar:    { width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)', marginBottom: 4 },
  docAvatarTxt: { color: '#FFF', fontSize: 22, fontWeight: '900' },
  hdrTitle:     { color: '#FFF', fontSize: 18, fontWeight: '900' },
  hdrSub:       { color: 'rgba(255,255,255,0.75)', fontSize: 13 },
  closeBtn:     { position: 'absolute', top: 14, right: 14, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  body:         { padding: 22, gap: 16, backgroundColor: '#FFF' },
  starsLabel:   { fontSize: 14, fontWeight: '700', color: '#374151', textAlign: 'center' },
  starsRow:     { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  starWord:     { textAlign: 'center', fontSize: 15, fontWeight: '800', color: '#F59E0B' },
  chips:        { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  chip:         { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5, borderColor: '#E5E7EB', backgroundColor: '#F9FAFB' },
  chipActive:   { borderColor: '#6366F1', backgroundColor: '#6366F114' },
  chipTxt:      { fontSize: 12, fontWeight: '600', color: '#6B7280' },
  chipTxtActive:{ color: '#6366F1', fontWeight: '700' },
  submitBtn:    { borderRadius: 16, overflow: 'hidden' },
  submitGrad:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 15 },
  submitTxt:    { color: '#FFF', fontSize: 15, fontWeight: '900' },
});

// ══════════════════════════════════════════════════
// INFO ROW
// ══════════════════════════════════════════════════
const InfoRow: React.FC<{
  icon: string; iconColor: string; iconBg: string;
  label: string; value: string;
  isLast?: boolean; colors: any;
}> = ({ icon, iconColor, iconBg, label, value, isLast, colors }) => (
  <View style={[IR.row, !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
    <View style={[IR.icon, { backgroundColor: iconBg }]}>
      <Ionicons name={icon as any} size={14} color={iconColor} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={[IR.lbl, { color: colors.textTertiary }]}>{label}</Text>
      <Text style={[IR.val, { color: colors.text }]}>{value}</Text>
    </View>
  </View>
);
const IR = StyleSheet.create({
  row:  { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  icon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  lbl:  { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, marginBottom: 2 },
  val:  { fontSize: 13, fontWeight: '700' },
});

// ══════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════
export const AppointmentDetailScreen: React.FC<{
  route: any; navigation: any;
}> = ({ route, navigation }) => {
  const { colors } = useTheme() as any;
  const { user }   = useAuth()  as any;

  const appt       = route.params?.appointment ?? {};
  const [ratingModal, setRatingModal] = useState(false);
  const [rated,       setRated]       = useState(!!appt.rated);

  const fadeA  = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(24)).current;
  const hScale = useRef(new Animated.Value(0.97)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA,  { toValue: 1, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(slideA, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
      Animated.spring(hScale, { toValue: 1, tension: 60, friction: 9,  useNativeDriver: true }),
    ]).start();
  }, []);

  const status   = String(appt._status ?? appt.status ?? 'pending').toLowerCase();
  const cfg      = getCfg(status);
  const docName  = safeStr(appt._doctorName ?? appt.doctorName);
  const initials = docName.split(' ').slice(0, 2).map((w: string) => w[0]?.toUpperCase() ?? '').join('') || 'DR';

  const isUpcoming   = status === 'upcoming' || status === 'pending' || status === 'confirmed';
  const isCompleted  = status === 'completed';
  const canRate      = isCompleted && !rated;

  const handleCancel = () => {
    Alert.alert(
      'Cancel Appointment',
      'Are you sure you want to cancel this appointment?',
      [
        { text: 'Keep It', style: 'cancel' },
        {
          text: 'Cancel', style: 'destructive',
          onPress: async () => {
            try {
              await updateDoc(doc(db, 'appointments', appt.id), { status: 'cancelled' });
              navigation.goBack();
            } catch (e: any) {
              Alert.alert('Error', String(e?.message ?? 'Failed'));
            }
          },
        },
      ]
    );
  };

  // ✅ Real rating submission — updates doctor rating in real time
  const handleRatingSubmit = async (stars: number, comment: string) => {
    try {
      const doctorId = String(appt.doctorId ?? appt._doctorId ?? '');

      // 1. Mark appointment as rated
      await updateDoc(doc(db, 'appointments', appt.id), {
        rated:     true,
        userRating: stars,
        ratingComment: comment,
        ratedAt:   serverTimestamp(),
      });

      // 2. Add to reviews sub-collection
      if (doctorId) {
        await addDoc(collection(db, 'doctors', doctorId, 'reviews'), {
          patientId:   String(user?.uid     ?? ''),
          patientName: String(user?.fullName ?? user?.name ?? user?.displayName ?? 'Patient'),
          rating:      stars,
          comment:     comment,
          appointmentId: String(appt.id ?? ''),
          createdAt:   serverTimestamp(),
        });

        // 3. Atomically update doctor's rating stats
        await updateDoc(doc(db, 'doctors', doctorId), {
          rating:       increment(stars),   // will be averaged in cloud function or UI
          totalReviews: increment(1),
        });
      }

      setRated(true);
      setRatingModal(false);
      Alert.alert('⭐ Thank You!', 'Your rating has been submitted successfully.');
    } catch (e: any) {
      Alert.alert('Error', String(e?.message ?? 'Failed to submit rating'));
    }
  };

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>

      {/* ══ HEADER ══ */}
      <Animated.View style={{ transform: [{ scale: hScale }] }}>
        <LinearGradient
          colors={cfg.gradient}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.glow1} pointerEvents="none" />
          <View style={S.glow2} pointerEvents="none" />

          <View style={S.navRow}>
            <TouchableOpacity style={S.backBtn} onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={S.navTitle}>Appointment Details</Text>
            </View>
            <View style={[S.backBtn, { backgroundColor: 'transparent', borderColor: 'transparent' }]} />
          </View>

          {/* Doctor mini card */}
          <View style={[S.docCard, { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
            <View style={S.docAvatar}>
              <Text style={S.docAvatarTxt}>{initials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={S.docName} numberOfLines={1}>{docName}</Text>
              <Text style={S.docSpec} numberOfLines={1}>
                {safeStr(appt._specialty ?? appt.specialty)}
              </Text>
              <View style={S.typePill}>
                <Ionicons name={typeIcon(safeStr(appt._type ?? appt.type)) as any} size={9} color="rgba(255,255,255,0.85)" />
                <Text style={S.typeText}>{safeStr(appt._type ?? appt.type)}</Text>
              </View>
            </View>
            <View style={[S.statusPill, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
              <Ionicons name={cfg.icon as any} size={11} color="#FFF" />
              <Text style={S.statusTxt}>{cfg.label}</Text>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ══ BODY ══ */}
      <Animated.View style={[S.body, { opacity: fadeA, transform: [{ translateY: slideA }] }]}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={S.scroll}>

          {/* Schedule card */}
          <Text style={[S.secLabel, { color: colors.textTertiary }]}>SCHEDULE</Text>
          <View style={[S.card, { backgroundColor: colors.card ?? colors.surface, borderColor: colors.border }]}>
            <InfoRow icon="calendar-outline"  iconColor="#6366F1" iconBg="#6366F118" label="DATE"   value={safeStr(appt._date ?? appt.displayDate ?? appt.date)} colors={colors} />
            <InfoRow icon="time-outline"      iconColor="#10B981" iconBg="#10B98118" label="TIME"   value={safeStr(appt._time ?? appt.time)}   colors={colors} />
            <InfoRow icon="cash-outline"      iconColor="#F59E0B" iconBg="#F59E0B18" label="FEE"    value={`Rs. ${safeLocale(appt._fee ?? appt.fee)}`} colors={colors} isLast />
          </View>

          {/* Patient info */}
          <Text style={[S.secLabel, { color: colors.textTertiary }]}>PATIENT</Text>
          <View style={[S.card, { backgroundColor: colors.card ?? colors.surface, borderColor: colors.border }]}>
            <InfoRow icon="person-outline"  iconColor="#8B5CF6" iconBg="#8B5CF618" label="NAME"  value={safeStr(appt.patientName ?? user?.fullName ?? 'Patient')} colors={colors} />
            <InfoRow icon="mail-outline"    iconColor="#06B6D4" iconBg="#06B6D418" label="EMAIL" value={safeStr(appt.patientEmail ?? user?.email)}  colors={colors} />
            <InfoRow icon="call-outline"    iconColor="#10B981" iconBg="#10B98118" label="PHONE" value={safeStr(appt.patientPhone ?? user?.phone ?? '—')} colors={colors} isLast />
          </View>

          {/* Symptoms if present */}
          {!!appt.symptoms && (
            <>
              <Text style={[S.secLabel, { color: colors.textTertiary }]}>SYMPTOMS</Text>
              <View style={[S.card, S.sympCard, { backgroundColor: colors.card ?? colors.surface, borderColor: colors.border }]}>
                <View style={[S.sympIcon, { backgroundColor: '#8B5CF618' }]}>
                  <Ionicons name="document-text-outline" size={16} color="#8B5CF6" />
                </View>
                <Text style={[S.sympTxt, { color: colors.text }]}>{String(appt.symptoms)}</Text>
              </View>
            </>
          )}

          {/* Notes if present */}
          {!!appt.notes && (
            <>
              <Text style={[S.secLabel, { color: colors.textTertiary }]}>NOTES</Text>
              <View style={[S.card, S.sympCard, { backgroundColor: colors.card ?? colors.surface, borderColor: colors.border }]}>
                <View style={[S.sympIcon, { backgroundColor: '#06B6D418' }]}>
                  <Ionicons name="create-outline" size={16} color="#06B6D4" />
                </View>
                <Text style={[S.sympTxt, { color: colors.text }]}>{String(appt.notes)}</Text>
              </View>
            </>
          )}

          {/* Rating badge if already rated */}
          {rated && (
            <View style={[S.ratedBanner, { backgroundColor: '#F59E0B14', borderColor: '#F59E0B30' }]}>
              <Ionicons name="star" size={18} color="#F59E0B" />
              <Text style={{ color: '#F59E0B', fontWeight: '800', fontSize: 14 }}>
                You rated this appointment
              </Text>
            </View>
          )}

          <View style={{ height: 120 }} />
        </ScrollView>
      </Animated.View>

      {/* ══ FOOTER ACTIONS ══ */}
      <View style={[S.footer, {
        backgroundColor: colors.card ?? colors.surface,
        borderTopColor:  colors.border,
      }]}>
        {isUpcoming && (
          <View style={S.footerRow}>
            <TouchableOpacity
              style={[S.footerBtn, { backgroundColor: '#EF444414', borderColor: '#EF444440', flex: 1 }]}
              onPress={handleCancel}
              activeOpacity={0.85}
            >
              <Ionicons name="close-circle-outline" size={16} color="#EF4444" />
              <Text style={[S.footerBtnTxt, { color: '#EF4444' }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[S.footerBtn, {
                backgroundColor: colors.primary + '14',
                borderColor:     colors.primary + '40',
                flex: 1,
              }]}
              onPress={() =>
                navigation.navigate('BookAppointment', {
                  doctor: {
                    id:         String(appt.doctorId   ?? ''),
                    _name:      docName,
                    _specialty: safeStr(appt._specialty ?? appt.specialty),
                    _fee:       safeNum(appt._fee ?? appt.fee),
                  },
                })
              }
              activeOpacity={0.85}
            >
              <Ionicons name="refresh-circle-outline" size={16} color={colors.primary} />
              <Text style={[S.footerBtnTxt, { color: colors.primary }]}>Reschedule</Text>
            </TouchableOpacity>
          </View>
        )}

        {isCompleted && canRate && (
          <TouchableOpacity
            style={S.rateFullBtn}
            onPress={() => setRatingModal(true)}
            activeOpacity={0.88}
          >
            <LinearGradient
              colors={['#F59E0B', '#D97706']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={S.rateGrad}
            >
              <Ionicons name="star-outline" size={18} color="#FFF" />
              <Text style={S.rateTxt}>Rate This Appointment</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}
      </View>

      {/* ══ RATING MODAL ══ */}
      <RatingModal
        visible={ratingModal}
        doctorName={docName}
        onClose={() => setRatingModal(false)}
        onSubmit={handleRatingSubmit}
      />
    </View>
  );
};

// ══════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════
const S = StyleSheet.create({
  root: { flex: 1 },

  hdr: {
    paddingTop: STATUS_H + 10, paddingHorizontal: 18,
    paddingBottom: 20, borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32, overflow: 'hidden', gap: 14,
  },
  glow1:   { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.07)', top: -70,  right: -50 },
  glow2:   { position: 'absolute', width: 130, height: 130, borderRadius: 65,  backgroundColor: 'rgba(255,255,255,0.05)', bottom: -30, left: -30 },
  navRow:  { flexDirection: 'row', alignItems: 'center' },
  navTitle:{ color: '#FFF', fontSize: 17, fontWeight: '900' },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.28)', alignItems: 'center', justifyContent: 'center' },

  docCard:      { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, padding: 12 },
  docAvatar:    { width: 52, height: 52, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)' },
  docAvatarTxt: { color: '#FFF', fontSize: 18, fontWeight: '900' },
  docName:      { color: '#FFF', fontSize: 14, fontWeight: '800' },
  docSpec:      { color: 'rgba(255,255,255,0.7)', fontSize: 11, marginTop: 2 },
  typePill:     { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, alignSelf: 'flex-start', marginTop: 5 },
  typeText:     { color: 'rgba(255,255,255,0.9)', fontSize: 9, fontWeight: '700' },
  statusPill:   { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  statusTxt:    { color: '#FFF', fontSize: 11, fontWeight: '800' },

  body:     { flex: 1 },
  scroll:   { padding: 16, paddingTop: 20 },
  secLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 },
  card:     { borderRadius: 20, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, marginBottom: 20 },
  sympCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16 },
  sympIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  sympTxt:  { flex: 1, fontSize: 13, lineHeight: 21, fontWeight: '500' },

  ratedBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, borderWidth: 1, marginBottom: 16 },

  footer:     { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, paddingBottom: IS_IOS ? 32 : 16, borderTopWidth: StyleSheet.hairlineWidth },
  footerRow:  { flexDirection: 'row', gap: 12 },
  footerBtn:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 13, borderRadius: 14, borderWidth: 1.5 },
  footerBtnTxt:{ fontSize: 13, fontWeight: '800' },

  rateFullBtn: { borderRadius: 16, overflow: 'hidden' },
  rateGrad:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 15 },
  rateTxt:     { color: '#FFF', fontSize: 15, fontWeight: '900' },
});
