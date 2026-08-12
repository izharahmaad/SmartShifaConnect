// src/screens/patient/BookAppointmentScreen.tsx
import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, Animated, Platform,
  StatusBar, Dimensions, Easing, Alert,
  TextInput,
} from 'react-native';
import { LinearGradient }   from 'expo-linear-gradient';
import { Ionicons }         from '@expo/vector-icons';
import { useTheme }         from '../../context/ThemeContext';
import { useAuth }          from '../../context/AuthContext';
import { db }               from '../../firebase/config';
import {
  collection, addDoc, serverTimestamp,
} from 'firebase/firestore';

const { width: SW } = Dimensions.get('window');
const IS_IOS   = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

// ══════════════════════════════════════════════════════════════════════
// SAFE HELPERS
// ══════════════════════════════════════════════════════════════════════
function resolveName(doctor: any): string {
  return String(
    doctor?._name     ||
    doctor?.fullName  ||
    doctor?.name      ||
    'Unknown Doctor'
  );
}
function resolveSpecialty(doctor: any): string {
  return String(
    doctor?._specialty     ||
    doctor?.specialty      ||
    doctor?.specialization ||
    'General'
  );
}
function resolveFee(doctor: any): number {
  return Number(
    doctor?._fee             ||
    doctor?.fee              ||
    doctor?.consultationFee  ||
    0
  );
}
const safeLocale = (n: any) => Number(n || 0).toLocaleString();

// ══════════════════════════════════════════════════════════════════════
// GENERATE NEXT 7 DAYS DYNAMICALLY
// ══════════════════════════════════════════════════════════════════════
function generateDates() {
  const days  = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const dates = [];
  const today = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    dates.push({
      day:   i === 0 ? 'Today' : days[d.getDay()],
      date:  String(d.getDate()).padStart(2, '0'),
      month: d.toLocaleString('default', { month: 'short' }),
      full:  d.toISOString().split('T')[0],
    });
  }
  return dates;
}
const DATES = generateDates();

const TIME_SLOTS = [
  '09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM',
  '11:00 AM', '11:30 AM', '02:00 PM', '02:30 PM',
  '03:00 PM', '03:30 PM', '04:00 PM', '04:30 PM',
];

const CONSULT_TYPES = [
  { id: 'in-person', icon: 'person',              label: 'In-Person', color: '#6366F1' },
  { id: 'video',     icon: 'videocam',             label: 'Video',     color: '#10B981' },
  { id: 'chat',      icon: 'chatbubble-ellipses',  label: 'Chat',      color: '#F59E0B' },
];

// ══════════════════════════════════════════════════════════════════════
// STEP INDICATOR
// ══════════════════════════════════════════════════════════════════════
const StepIndicator: React.FC<{ step: number; colors: any }> = ({ step, colors }) => (
  <View style={SI.row}>
    {[1, 2, 3].map(s => (
      <React.Fragment key={s}>
        <View style={[SI.circle, {
          backgroundColor: s <= step ? colors.primary : colors.border,
          borderColor:     s <= step ? colors.primary : colors.border,
        }]}>
          {s < step
            ? <Ionicons name="checkmark" size={12} color="#FFF" />
            : <Text style={[SI.num, { color: s === step ? '#FFF' : colors.textTertiary }]}>{s}</Text>
          }
        </View>
        {s < 3 && (
          <View style={[SI.line, { backgroundColor: s < step ? colors.primary : colors.border }]} />
        )}
      </React.Fragment>
    ))}
  </View>
);
const STEP_LABELS = ['Schedule', 'Details', 'Confirm'];
const SI = StyleSheet.create({
  row:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 0 },
  circle: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  line:   { flex: 1, height: 2, maxWidth: 50 },
  num:    { fontSize: 11, fontWeight: '800' },
});

// ══════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════════
export const BookAppointmentScreen: React.FC<{ route: any; navigation: any }> = ({
  route, navigation,
}) => {
  const { colors } = useTheme() as any;
  const { user }   = useAuth()  as any;

  const doctor  = route.params?.doctor ?? {};
  const docName = resolveName(doctor);
  const docSpec = resolveSpecialty(doctor);
  const docFee  = resolveFee(doctor);
  const docId   = String(doctor?.id ?? doctor?._id ?? '');

  const initials = docName
    .split(' ').slice(0, 2)
    .map((w: string) => (w && w[0] ? w[0].toUpperCase() : ''))
    .join('') || 'DR';

  const [step,         setStep]         = useState(1);
  const [selectedDate, setSelectedDate] = useState(DATES[0]);
  const [selectedTime, setSelectedTime] = useState('');
  const [consultType,  setConsultType]  = useState('in-person');
  const [symptoms,     setSymptoms]     = useState('');
  const [notes,        setNotes]        = useState('');
  const [loading,      setLoading]      = useState(false);

  const fadeA  = useRef(new Animated.Value(0)).current;
  const slideA = useRef(new Animated.Value(20)).current;
  const hScale = useRef(new Animated.Value(0.97)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA,  { toValue: 1, duration: 400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(slideA, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
      Animated.spring(hScale, { toValue: 1, tension: 60, friction: 9,  useNativeDriver: true }),
    ]).start();
  }, []);

  const animateStep = () => {
    slideA.setValue(20);
    fadeA.setValue(0);
    Animated.parallel([
      Animated.timing(fadeA,  { toValue: 1, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(slideA, { toValue: 0, tension: 65, friction: 10, useNativeDriver: true }),
    ]).start();
  };

  const goNext = () => {
    if (step === 1 && !selectedTime) {
      Alert.alert('Select Time', 'Please select a time slot to continue.');
      return;
    }
    setStep(s => s + 1);
    animateStep();
  };

  const goBack = () => {
    if (step === 1) { navigation.goBack(); return; }
    setStep(s => s - 1);
    animateStep();
  };

  // ══════════════════════════════════════════════════════════════════
  // ✅ FIXED — navigation.popToTop() instead of navigate('PatientHome')
  // popToTop() always works regardless of navigator name/structure
  // ══════════════════════════════════════════════════════════════════
  const handleConfirm = async () => {
    if (!user?.uid) {
      Alert.alert('Error', 'Please login to book an appointment.');
      return;
    }
    setLoading(true);
    try {
      await addDoc(collection(db, 'appointments'), {
        patientId:    user.uid,
        patientName:  String(user?.fullName || user?.name || user?.displayName || 'Patient'),
        patientEmail: String(user?.email || ''),
        patientPhone: String(user?.phone || user?.phoneNumber || ''),
        doctorId:     docId,
        doctorName:   docName,
        specialty:    docSpec,
        fee:          docFee,
        date:         selectedDate.full,
        displayDate:  `${selectedDate.day}, ${selectedDate.date} ${selectedDate.month}`,
        time:         selectedTime,
        type:         consultType,
        symptoms:     symptoms.trim(),
        notes:        notes.trim(),
        status:       'pending',
        createdAt:    serverTimestamp(),
        updatedAt:    serverTimestamp(),
      });

      Alert.alert(
        '🎉 Appointment Booked!',
        `Your appointment with Dr. ${docName} is confirmed for ${selectedDate.day}, ${selectedDate.date} ${selectedDate.month} at ${selectedTime}.`,
        [{
          text: 'Done',
          // ✅ FIXED — pops entire stack back to root tab, no name needed
          onPress: () => navigation.popToTop(),
        }]
      );
    } catch (err: any) {
      console.error('Booking error:', err.message);
      Alert.alert('Booking Failed', 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>

      {/* ══ HEADER ══ */}
      <Animated.View style={{ transform: [{ scale: hScale }] }}>
        <LinearGradient
          colors={[colors.primary ?? '#6366F1', colors.primaryDark ?? (colors.primary ?? '#6366F1') + 'BB']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.hdr}
        >
          <View style={S.glow1} pointerEvents="none" />
          <View style={S.glow2} pointerEvents="none" />

          <View style={S.navRow}>
            <TouchableOpacity style={S.circBtn} onPress={goBack}>
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={S.navTitle}>Book Appointment</Text>
              <Text style={S.navSub}>{STEP_LABELS[step - 1]}</Text>
            </View>
            <View style={[S.circBtn, { backgroundColor: 'transparent', borderColor: 'transparent' }]} />
          </View>

          <StepIndicator step={step} colors={colors} />

          <View style={[S.docMini, { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
            <View style={S.docMiniAvatar}>
              <Text style={S.docMiniAvatarTxt}>{initials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={S.docMiniName} numberOfLines={1}>Dr. {docName}</Text>
              <Text style={S.docMiniSpec} numberOfLines={1}>{docSpec}</Text>
            </View>
            <View style={[S.feePill, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
              <Ionicons name="cash-outline" size={11} color="#FFF" />
              <Text style={S.feePillTxt}>Rs.{safeLocale(docFee)}</Text>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      {/* ══ BODY ══ */}
      <Animated.View style={[S.body, { opacity: fadeA, transform: [{ translateY: slideA }] }]}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={S.scroll}
        >

          {/* ────────── STEP 1: SCHEDULE ────────── */}
          {step === 1 && (
            <>
              <View style={S.section}>
                <Text style={[S.secTitle, { color: colors.text }]}>Consultation Type</Text>
                <View style={S.consultRow}>
                  {CONSULT_TYPES.map(ct => (
                    <TouchableOpacity
                      key={ct.id}
                      style={[S.consultChip, {
                        backgroundColor: consultType === ct.id ? ct.color + '18' : colors.card ?? colors.surface,
                        borderColor:     consultType === ct.id ? ct.color        : colors.border,
                      }]}
                      onPress={() => setConsultType(ct.id)}
                      activeOpacity={0.8}
                    >
                      <View style={[S.consultIcon, { backgroundColor: ct.color + (consultType === ct.id ? '22' : '10') }]}>
                        <Ionicons name={ct.icon as any} size={18} color={ct.color} />
                      </View>
                      <Text style={[S.consultLbl, {
                        color:      consultType === ct.id ? ct.color : colors.textSecondary,
                        fontWeight: consultType === ct.id ? '800'    : '600',
                      }]}>
                        {ct.label}
                      </Text>
                      {consultType === ct.id && (
                        <Ionicons name="checkmark-circle" size={14} color={ct.color} />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={S.section}>
                <Text style={[S.secTitle, { color: colors.text }]}>Select Date</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }}>
                  <View style={{ flexDirection: 'row', paddingHorizontal: 16, gap: 10 }}>
                    {DATES.map((date, i) => {
                      const active = selectedDate.full === date.full;
                      return (
                        <TouchableOpacity key={i} onPress={() => setSelectedDate(date)} activeOpacity={0.85}>
                          <LinearGradient
                            colors={active
                              ? [colors.primary, colors.primaryDark ?? colors.primary + 'AA']
                              : [colors.card ?? colors.surface, colors.card ?? colors.surface]}
                            style={[S.dateCard, {
                              borderColor: active ? colors.primary : colors.border,
                              ...(IS_IOS
                                ? { shadowColor: active ? colors.primary : '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: active ? 0.25 : 0.06, shadowRadius: 8 }
                                : { elevation: active ? 4 : 1 }),
                            }]}
                          >
                            <Text style={[S.dateDay, { color: active ? 'rgba(255,255,255,0.8)' : colors.textSecondary }]}>
                              {date.day}
                            </Text>
                            <Text style={[S.dateNum, { color: active ? '#FFF' : colors.text }]}>
                              {date.date}
                            </Text>
                            <Text style={[S.dateMon, { color: active ? 'rgba(255,255,255,0.7)' : colors.textTertiary }]}>
                              {date.month}
                            </Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>

              <View style={S.section}>
                <Text style={[S.secTitle, { color: colors.text }]}>Select Time</Text>
                <View style={S.timeGrid}>
                  {TIME_SLOTS.map((time, i) => {
                    const active = selectedTime === time;
                    return (
                      <TouchableOpacity
                        key={i}
                        onPress={() => setSelectedTime(time)}
                        activeOpacity={0.85}
                        style={[S.timeSlot, {
                          backgroundColor: active ? colors.primary + '18' : colors.card ?? colors.surface,
                          borderColor:     active ? colors.primary        : colors.border,
                        }]}
                      >
                        <Ionicons name="time-outline" size={12} color={active ? colors.primary : colors.textTertiary} />
                        <Text style={[S.timeTxt, {
                          color:      active ? colors.primary : colors.text,
                          fontWeight: active ? '800' : '600',
                        }]}>
                          {time}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </>
          )}

          {/* ────────── STEP 2: DETAILS ────────── */}
          {step === 2 && (
            <>
              <View style={S.section}>
                <Text style={[S.secTitle, { color: colors.text }]}>Patient Information</Text>
                <View style={[S.infoCard, { backgroundColor: colors.card ?? colors.surface, borderColor: colors.border }]}>
                  {[
                    { icon: 'person-outline', label: 'NAME',  value: String(user?.fullName || user?.name || user?.displayName || 'Patient'), color: '#6366F1' },
                    { icon: 'mail-outline',   label: 'EMAIL', value: String(user?.email || '—'),                                             color: '#10B981' },
                    { icon: 'call-outline',   label: 'PHONE', value: String(user?.phone || user?.phoneNumber || 'Not provided'),             color: '#F59E0B' },
                  ].map((row, i, arr) => (
                    <React.Fragment key={i}>
                      <View style={S.infoRow}>
                        <View style={[S.infoIcon, { backgroundColor: row.color + '18' }]}>
                          <Ionicons name={row.icon as any} size={14} color={row.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[S.infoLabel, { color: colors.textTertiary }]}>{row.label}</Text>
                          <Text style={[S.infoValue, { color: colors.text }]} numberOfLines={1}>{row.value}</Text>
                        </View>
                      </View>
                      {i < arr.length - 1 && <View style={[S.rowDiv, { backgroundColor: colors.border }]} />}
                    </React.Fragment>
                  ))}
                </View>
              </View>

              <View style={S.section}>
                <Text style={[S.secTitle, { color: colors.text }]}>Symptoms / Reason</Text>
                <View style={[S.textareaWrap, {
                  backgroundColor: colors.card ?? colors.surface,
                  borderColor: symptoms ? colors.primary : colors.border,
                }]}>
                  <Ionicons name="document-text-outline" size={16} color={colors.textTertiary} style={{ marginTop: 2 }} />
                  <TextInput
                    value={symptoms}
                    onChangeText={setSymptoms}
                    placeholder="Describe your symptoms or reason for visit…"
                    placeholderTextColor={colors.textTertiary}
                    style={[S.textarea, { color: colors.text }]}
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                  />
                </View>
              </View>

              <View style={S.section}>
                <Text style={[S.secTitle, { color: colors.text }]}>Additional Notes</Text>
                <View style={[S.textareaWrap, {
                  backgroundColor: colors.card ?? colors.surface,
                  borderColor: notes ? colors.primary : colors.border,
                }]}>
                  <Ionicons name="create-outline" size={16} color={colors.textTertiary} style={{ marginTop: 2 }} />
                  <TextInput
                    value={notes}
                    onChangeText={setNotes}
                    placeholder="Any special requests or notes for the doctor…"
                    placeholderTextColor={colors.textTertiary}
                    style={[S.textarea, { color: colors.text }]}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                  />
                </View>
              </View>
            </>
          )}

          {/* ────────── STEP 3: CONFIRM ────────── */}
          {step === 3 && (
            <>
              <View style={S.section}>
                <Text style={[S.secTitle, { color: colors.text }]}>Appointment Summary</Text>
                <View style={[S.summaryCard, {
                  backgroundColor: colors.card ?? colors.surface,
                  borderColor: colors.border,
                  ...(IS_IOS
                    ? { shadowColor: colors.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 14 }
                    : { elevation: 3 }),
                }]}>
                  <LinearGradient
                    colors={[colors.primary, colors.primaryDark ?? colors.primary + 'AA']}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                    style={S.summaryHdr}
                  >
                    <View style={S.summaryAvatar}>
                      <Text style={S.summaryAvatarTxt}>{initials}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={S.summaryDocName}>Dr. {docName}</Text>
                      <Text style={S.summaryDocSpec}>{docSpec}</Text>
                    </View>
                    <View style={[S.summaryFee, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
                      <Text style={S.summaryFeeTxt}>Rs.{safeLocale(docFee)}</Text>
                    </View>
                  </LinearGradient>

                  <View style={S.summaryBody}>
                    {[
                      { icon: 'calendar',       label: 'DATE',    value: `${selectedDate.day}, ${selectedDate.date} ${selectedDate.month}`,  color: '#6366F1' },
                      { icon: 'time',           label: 'TIME',    value: selectedTime,                                                        color: '#10B981' },
                      { icon: 'videocam',       label: 'TYPE',    value: CONSULT_TYPES.find(c => c.id === consultType)?.label ?? 'In-Person', color: '#F59E0B' },
                      { icon: 'person-outline', label: 'PATIENT', value: String(user?.fullName || user?.name || 'Patient'),                   color: '#06B6D4' },
                    ].map((row, i, arr) => (
                      <React.Fragment key={i}>
                        <View style={S.summaryRow}>
                          <View style={[S.infoIcon, { backgroundColor: row.color + '18' }]}>
                            <Ionicons name={row.icon as any} size={14} color={row.color} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[S.infoLabel, { color: colors.textTertiary }]}>{row.label}</Text>
                            <Text style={[S.infoValue, { color: colors.text }]}>{String(row.value || '—')}</Text>
                          </View>
                        </View>
                        {i < arr.length - 1 && <View style={[S.rowDiv, { backgroundColor: colors.border }]} />}
                      </React.Fragment>
                    ))}

                    {symptoms.trim().length > 0 && (
                      <>
                        <View style={[S.rowDiv, { backgroundColor: colors.border }]} />
                        <View style={S.summaryRow}>
                          <View style={[S.infoIcon, { backgroundColor: '#8B5CF618' }]}>
                            <Ionicons name="document-text-outline" size={14} color="#8B5CF6" />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[S.infoLabel, { color: colors.textTertiary }]}>SYMPTOMS</Text>
                            <Text style={[S.infoValue, { color: colors.text }]} numberOfLines={3}>{symptoms}</Text>
                          </View>
                        </View>
                      </>
                    )}
                  </View>
                </View>
              </View>

              <View style={[S.totalCard, {
                backgroundColor: colors.primary + '12',
                borderColor:     colors.primary + '30',
              }]}>
                <View style={S.totalRow}>
                  <Text style={[S.totalLabel, { color: colors.textSecondary }]}>Consultation Fee</Text>
                  <Text style={[S.totalAmt,   { color: colors.text }]}>Rs.{safeLocale(docFee)}</Text>
                </View>
                <View style={[S.rowDiv, { backgroundColor: colors.primary + '20' }]} />
                <View style={S.totalRow}>
                  <Text style={[S.totalLabel, { color: colors.text, fontWeight: '800' }]}>Total</Text>
                  <Text style={[S.totalAmt,   { color: colors.primary, fontSize: 20 }]}>Rs.{safeLocale(docFee)}</Text>
                </View>
              </View>
            </>
          )}

          <View style={{ height: 120 }} />
        </ScrollView>
      </Animated.View>

      {/* ══ FOOTER ══ */}
      <View style={[S.footer, {
        backgroundColor: colors.card ?? colors.surface,
        borderTopColor:  colors.border,
        ...(IS_IOS
          ? { shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.08, shadowRadius: 12 }
          : { elevation: 8 }),
      }]}>
        {step < 3 ? (
          <TouchableOpacity
            style={S.nextBtn}
            onPress={goNext}
            activeOpacity={0.88}
          >
            <LinearGradient
              colors={[colors.primary, colors.primaryDark ?? colors.primary + 'AA']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={S.nextBtnGrad}
            >
              <Text style={S.nextBtnTxt}>Continue</Text>
              <Ionicons name="arrow-forward" size={18} color="#FFF" />
            </LinearGradient>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[S.nextBtn, { opacity: loading ? 0.7 : 1 }]}
            onPress={handleConfirm}
            disabled={loading}
            activeOpacity={0.88}
          >
            <LinearGradient
              colors={['#10B981', '#059669']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={S.nextBtnGrad}
            >
              {loading
                ? <Text style={S.nextBtnTxt}>Booking…</Text>
                : <>
                    <Ionicons name="checkmark-circle" size={18} color="#FFF" />
                    <Text style={S.nextBtnTxt}>Confirm Booking</Text>
                  </>
              }
            </LinearGradient>
          </TouchableOpacity>
        )}
      </View>

    </View>
  );
};

// ══════════════════════════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════════════════════════
const S = StyleSheet.create({
  root: { flex: 1 },

  hdr: {
    paddingTop: STATUS_H + 10, paddingHorizontal: 18,
    paddingBottom: 20, borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32, overflow: 'hidden', gap: 14,
    ...(IS_IOS
      ? { shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.2, shadowRadius: 18 }
      : { elevation: 0 }),
  },
  glow1: { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.07)', top: -70, right: -50 },
  glow2: { position: 'absolute', width: 130, height: 130, borderRadius: 65,  backgroundColor: 'rgba(255,255,255,0.04)', bottom: -30, left: -40 },

  navRow:   { flexDirection: 'row', alignItems: 'center' },
  navTitle: { color: '#FFF', fontSize: 17, fontWeight: '900' },
  navSub:   { color: 'rgba(255,255,255,0.65)', fontSize: 11, fontWeight: '500', marginTop: 2 },
  circBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center', justifyContent: 'center',
  },

  docMini: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, padding: 12 },
  docMiniAvatar: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center', justifyContent: 'center',
  },
  docMiniAvatarTxt: { color: '#FFF', fontSize: 16, fontWeight: '900' },
  docMiniName:      { color: '#FFF', fontSize: 13, fontWeight: '800' },
  docMiniSpec:      { color: 'rgba(255,255,255,0.65)', fontSize: 11, marginTop: 2 },
  feePill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  feePillTxt: { color: '#FFF', fontSize: 12, fontWeight: '800' },

  body:   { flex: 1 },
  scroll: { padding: 16, paddingTop: 20 },

  section:  { marginBottom: 24 },
  secTitle: { fontSize: 16, fontWeight: '900', marginBottom: 12 },

  consultRow: { gap: 10 },
  consultChip: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, borderWidth: 1.5 },
  consultIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  consultLbl:  { flex: 1, fontSize: 14 },

  dateCard: { width: 68, paddingVertical: 14, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', gap: 3 },
  dateDay:  { fontSize: 10, fontWeight: '700' },
  dateNum:  { fontSize: 22, fontWeight: '900' },
  dateMon:  { fontSize: 9,  fontWeight: '600' },

  timeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  timeSlot: {
    width: (SW - 32 - 20) / 3,
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 5,
    paddingVertical: 12, borderRadius: 14, borderWidth: 1.5,
  },
  timeTxt: { fontSize: 12 },

  infoCard:  { borderRadius: 18, overflow: 'hidden', borderWidth: 1, padding: 14, gap: 12 },
  infoRow:   { flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoIcon:  { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  infoLabel: { fontSize: 9,  fontWeight: '700', letterSpacing: 0.5, marginBottom: 2 },
  infoValue: { fontSize: 13, fontWeight: '700' },
  rowDiv:    { height: StyleSheet.hairlineWidth, marginVertical: 2 },

  textareaWrap: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', borderRadius: 16, borderWidth: 1.5, padding: 14 },
  textarea:     { flex: 1, fontSize: 14, minHeight: 90, lineHeight: 22 },

  summaryCard:     { borderRadius: 22, overflow: 'hidden', borderWidth: 1 },
  summaryHdr:      { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  summaryAvatar:   { width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  summaryAvatarTxt:{ color: '#FFF', fontSize: 17, fontWeight: '900' },
  summaryDocName:  { color: '#FFF', fontSize: 14, fontWeight: '800' },
  summaryDocSpec:  { color: 'rgba(255,255,255,0.7)', fontSize: 11, marginTop: 2 },
  summaryFee:      { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  summaryFeeTxt:   { color: '#FFF', fontSize: 13, fontWeight: '900' },
  summaryBody:     { padding: 14, gap: 12 },
  summaryRow:      { flexDirection: 'row', alignItems: 'center', gap: 10 },

  totalCard:  { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  totalRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  totalLabel: { fontSize: 13, fontWeight: '600' },
  totalAmt:   { fontSize: 16, fontWeight: '900' },

  footer: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: 16, paddingBottom: IS_IOS ? 32 : 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  nextBtn:     { borderRadius: 18, overflow: 'hidden' },
  nextBtnGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16 },
  nextBtnTxt:  { color: '#FFF', fontSize: 16, fontWeight: '900' },
});
