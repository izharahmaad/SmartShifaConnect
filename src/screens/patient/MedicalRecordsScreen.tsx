// src/screens/patient/MedicalRecordsScreen.tsx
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
  limit,
} from 'firebase/firestore';

const IS_IOS = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

type RecordType = 'consultation' | 'prescription' | 'labtest' | 'checkup';
type FilterType = 'all' | RecordType;

type TypeConfig = {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
};

interface MedicalRecord {
  id: string;
  type: RecordType;
  doctorName: string;
  date: string;
  diagnosis: string;
  prescription: string;
  status: 'completed';
  createdAt?: any;
}

const TYPE_CFG: { [K in RecordType]: TypeConfig } = {
  consultation: {
    icon: 'person-outline',
    color: '#6366F1',
    label: 'Consultation',
  },
  prescription: {
    icon: 'document-text-outline',
    color: '#10B981',
    label: 'Prescription',
  },
  labtest: {
    icon: 'flask-outline',
    color: '#F59E0B',
    label: 'Lab Test',
  },
  checkup: {
    icon: 'medkit-outline',
    color: '#06B6D4',
    label: 'Checkup',
  },
};

const FILTERS: { key: FilterType; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'consultation', label: 'Consultation' },
  { key: 'prescription', label: 'Prescription' },
  { key: 'labtest', label: 'Lab Test' },
  { key: 'checkup', label: 'Checkup' },
];

const getType = (value: any): RecordType => {
  const t = String(value || 'consultation').toLowerCase();
  if (t === 'prescription' || t === 'labtest' || t === 'checkup') return t;
  return 'consultation';
};

const getCfg = (type?: string): TypeConfig => {
  return TYPE_CFG[getType(type)];
};

const getTimeValue = (value: any): number => {
  if (!value) return 0;
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (typeof value?.seconds === 'number') return value.seconds * 1000;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
};

const currentYear = String(new Date().getFullYear());

export const MedicalRecordsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = (useTheme() as any) || {};
  const { user } = (useAuth() as any) || {};

  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<FilterType>('all');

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
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'appointments'),
      where('patientId', '==', user.uid),
      where('status', '==', 'completed'),
      limit(40)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((doc): MedicalRecord => {
            const data = doc.data();

            return {
              id: doc.id,
              type: getType(data.type),
              doctorName: String(data.doctorName || 'Doctor'),
              date: String(data.displayDate || data.date || '—'),
              diagnosis: String(data.symptoms || '—'),
              prescription: String(data.notes || '—'),
              status: 'completed',
              createdAt: data.createdAt,
            };
          })
          .sort((a, b) => getTimeValue(b.createdAt) - getTimeValue(a.createdAt));

        setRecords(list);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    return () => unsub();
  }, [user?.uid]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();

    return records.filter((item) => {
      const matchesFilter = selectedFilter === 'all' || item.type === selectedFilter;
      const matchesSearch =
        !q ||
        item.doctorName.toLowerCase().includes(q) ||
        item.diagnosis.toLowerCase().includes(q) ||
        item.date.toLowerCase().includes(q);

      return matchesFilter && matchesSearch;
    });
  }, [records, search, selectedFilter]);

  const totalVisits = filteredRecords.length;
  const thisYearVisits = filteredRecords.filter((r) => r.date.includes(currentYear)).length;
  const notesCount = filteredRecords.filter((r) => r.prescription !== '—').length;

  const renderItem = ({ item, index }: { item: MedicalRecord; index: number }) => {
    const cfg = getCfg(item.type);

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
          marginBottom: 14,
        }}
      >
        <TouchableOpacity activeOpacity={0.92}>
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors?.card || colors?.surface || '#FFFFFF',
                borderColor: colors?.border || '#E5E7EB',
              },
            ]}
          >
            <View style={[styles.colorBar, { backgroundColor: cfg.color }]} />

            <View style={styles.cardInner}>
              <View style={styles.cardHeader}>
                <View style={[styles.iconWrap, { backgroundColor: cfg.color + '18' }]}>
                  <Ionicons name={cfg.icon} size={18} color={cfg.color} />
                </View>

                <View style={styles.headerTextWrap}>
                  <Text
                    style={[styles.doctorName, { color: colors?.text || '#111827' }]}
                    numberOfLines={1}
                  >
                    {item.doctorName}
                  </Text>
                  <Text
                    style={[
                      styles.dateText,
                      { color: colors?.textTertiary || colors?.textSecondary || '#6B7280' },
                    ]}
                    numberOfLines={1}
                  >
                    {item.date}
                  </Text>
                </View>

                <View style={[styles.badge, { backgroundColor: cfg.color + '18' }]}>
                  <Text style={[styles.badgeText, { color: cfg.color }]}>{cfg.label}</Text>
                </View>
              </View>

              <View
                style={[
                  styles.divider,
                  { backgroundColor: colors?.border || '#E5E7EB' },
                ]}
              />

              <View style={styles.infoRow}>
                <View style={[styles.smallIconBox, { backgroundColor: '#EF444418' }]}>
                  <Ionicons name="pulse-outline" size={13} color="#EF4444" />
                </View>
                <View style={styles.infoTextWrap}>
                  <Text
                    style={[
                      styles.sectionLabel,
                      { color: colors?.textTertiary || colors?.textSecondary || '#6B7280' },
                    ]}
                  >
                    SYMPTOMS / REASON
                  </Text>
                  <Text
                    style={[styles.sectionValue, { color: colors?.text || '#111827' }]}
                    numberOfLines={2}
                  >
                    {item.diagnosis}
                  </Text>
                </View>
              </View>

              {item.prescription !== '—' && (
                <View style={styles.infoRow}>
                  <View style={[styles.smallIconBox, { backgroundColor: '#10B98118' }]}>
                    <Ionicons name="document-text-outline" size={13} color="#10B981" />
                  </View>
                  <View style={styles.infoTextWrap}>
                    <Text
                      style={[
                        styles.sectionLabel,
                        { color: colors?.textTertiary || colors?.textSecondary || '#6B7280' },
                      ]}
                    >
                      NOTES
                    </Text>
                    <Text
                      style={[styles.sectionValue, { color: colors?.text || '#111827' }]}
                      numberOfLines={2}
                    >
                      {item.prescription}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </View>
        </TouchableOpacity>
      </Animated.View>
    );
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
          colors={['#8B5CF6', '#7C3AED', '#6D28D9']}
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
              <Text style={styles.headerTitle}>Medical Records</Text>
              <View style={styles.liveRow}>
                <Text style={styles.headerSub}>{records.length} completed visits</Text>
                <View style={styles.liveBadge}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>LIVE</Text>
                </View>
              </View>
            </View>

            <View style={[styles.backBtn, styles.docBtn]}>
              <Ionicons name="document-text-outline" size={20} color="#FFF" />
            </View>
          </View>

          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={18} color="rgba(255,255,255,0.78)" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search doctor, symptoms, date"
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
            {FILTERS.map((item) => {
              const active = selectedFilter === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  activeOpacity={0.9}
                  onPress={() => setSelectedFilter(item.key)}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      active && styles.filterChipTextActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.statsRow}>
            <View style={styles.statChip}>
              <Ionicons name="layers-outline" size={15} color="#DDD6FE" />
              <Text style={[styles.statValue, { color: '#DDD6FE' }]}>{totalVisits}</Text>
              <Text style={styles.statLabel}>Total</Text>
            </View>

            <View style={styles.statChip}>
              <Ionicons name="calendar-outline" size={15} color="#A7F3D0" />
              <Text style={[styles.statValue, { color: '#A7F3D0' }]}>{thisYearVisits}</Text>
              <Text style={styles.statLabel}>This Year</Text>
            </View>

            <View style={styles.statChip}>
              <Ionicons name="document-text-outline" size={15} color="#FDE68A" />
              <Text style={[styles.statValue, { color: '#FDE68A' }]}>{notesCount}</Text>
              <Text style={styles.statLabel}>Notes</Text>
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
            Loading medical records...
          </Text>
        </View>
      ) : (
        <Animated.View style={{ flex: 1, opacity: fadeA }}>
          <FlatList
            data={filteredRecords}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              padding: 16,
              paddingBottom: 100,
              flexGrow: filteredRecords.length === 0 ? 1 : 0,
            }}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <View style={styles.emptyIconWrap}>
                  <Ionicons name="document-text-outline" size={40} color="#8B5CF6" />
                </View>
                <Text style={[styles.emptyTitle, { color: colors?.text || '#111827' }]}>
                  No matching medical records
                </Text>
                <Text
                  style={[styles.emptySub, { color: colors?.textSecondary || '#6B7280' }]}
                >
                  Try another search or switch the selected filter.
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
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  filterChipActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  filterChipText: {
    color: '#F5F3FF',
    fontSize: 12,
    fontWeight: '700',
  },
  filterChipTextActive: {
    color: '#6D28D9',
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
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  headerTextWrap: {
    flex: 1,
  },
  doctorName: {
    fontSize: 14,
    fontWeight: '800',
  },
  dateText: {
    fontSize: 11,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    marginLeft: 10,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 12,
  },
  infoRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  smallIconBox: {
    width: 28,
    height: 28,
    borderRadius: 9,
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

export default MedicalRecordsScreen;
