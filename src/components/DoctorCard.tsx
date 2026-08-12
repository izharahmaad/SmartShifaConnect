// src/components/DoctorCard.tsx
import React, { useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { GlassmorphicCard } from './GlassmorphicCard';
import { typography, spacing, borderRadius } from '../theme';

interface Doctor {
  id: string;
  name: string;
  specialty: string;
  experience: number;
  rating: number;
  fee: number;
  availability?: string;
}

interface DoctorCardProps {
  doctor: Doctor;
  onPress: () => void;
}

// Specialty → color + icon map
const SPECIALTY_META: Record<
  string,
  { color: string; icon: string }
> = {
  Cardiologist:       { color: '#EF4444', icon: 'heart-outline' },
  Dermatologist:      { color: '#A855F7', icon: 'color-palette-outline' },
  Neurologist:        { color: '#6366F1', icon: 'brain' },
  Pediatrician:       { color: '#F59E0B', icon: 'happy-outline' },
  'Orthopedic Surgeon': { color: '#10B981', icon: 'body-outline' },
  Psychiatrist:       { color: '#EC4899', icon: 'bulb-outline' },
  default:            { color: '#06B6D4', icon: 'medkit-outline' },
};

function getSpecialtyMeta(specialty: string) {
  return (
    SPECIALTY_META[specialty] ?? SPECIALTY_META['default']
  );
}

function getRatingColor(rating: number) {
  if (rating >= 4.8) return '#10B981';
  if (rating >= 4.5) return '#F59E0B';
  return '#6366F1';
}

export const DoctorCard: React.FC<DoctorCardProps> = ({
  doctor,
  onPress,
}) => {
  const { colors } = useTheme();
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const meta = getSpecialtyMeta(doctor.specialty);
  const ratingColor = getRatingColor(doctor.rating);

  const initials = doctor.name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.97,
      useNativeDriver: true,
      speed: 40,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 20,
    }).start();
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={1}
    >
      <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
        <GlassmorphicCard style={styles.card}>

          {/* Top row */}
          <View style={styles.topRow}>

            {/* Avatar */}
            <View style={styles.avatarWrap}>
              <View
                style={[
                  styles.avatarRing,
                  { borderColor: meta.color + '55' },
                ]}
              >
                <View
                  style={[
                    styles.avatarInner,
                    { backgroundColor: meta.color + '18' },
                  ]}
                >
                  <Text
                    style={[
                      styles.avatarText,
                      { color: meta.color },
                    ]}
                  >
                    {initials}
                  </Text>
                </View>
              </View>
              {/* Online dot */}
              {doctor.availability?.toLowerCase().includes('today') && (
                <View style={styles.onlineDot} />
              )}
            </View>

            {/* Name + specialty */}
            <View style={styles.nameCol}>
              <Text
                style={[styles.name, { color: colors.text }]}
                numberOfLines={1}
              >
                {doctor.name}
              </Text>

              <View style={styles.specialtyRow}>
                <View
                  style={[
                    styles.specialtyBadge,
                    { backgroundColor: meta.color + '14' },
                  ]}
                >
                  <Ionicons
                    name={meta.icon as any}
                    size={11}
                    color={meta.color}
                  />
                  <Text
                    style={[
                      styles.specialtyTxt,
                      { color: meta.color },
                    ]}
                  >
                    {doctor.specialty}
                  </Text>
                </View>
              </View>

              {/* Rating + exp */}
              <View style={styles.metaRow}>
                <View
                  style={[
                    styles.ratingPill,
                    { backgroundColor: ratingColor + '14' },
                  ]}
                >
                  <Ionicons
                    name="star"
                    size={11}
                    color={ratingColor}
                  />
                  <Text
                    style={[
                      styles.ratingTxt,
                      { color: ratingColor },
                    ]}
                  >
                    {doctor.rating}
                  </Text>
                </View>
                <View style={styles.dotSep} />
                <Ionicons
                  name="time-outline"
                  size={12}
                  color={colors.textTertiary}
                />
                <Text
                  style={[
                    styles.expTxt,
                    { color: colors.textSecondary },
                  ]}
                >
                  {doctor.experience} yrs
                </Text>
              </View>
            </View>

            {/* Fee */}
            <View style={styles.feeCol}>
              <View
                style={[
                  styles.feeBadge,
                  { backgroundColor: colors.primary + '12' },
                ]}
              >
                <Text
                  style={[
                    styles.feeTxt,
                    { color: colors.primary },
                  ]}
                >
                  Rs.
                </Text>
                <Text
                  style={[
                    styles.feeAmt,
                    { color: colors.primary },
                  ]}
                >
                  {doctor.fee}
                </Text>
              </View>
            </View>
          </View>

          {/* Divider */}
          <View
            style={[
              styles.divider,
              { backgroundColor: colors.border },
            ]}
          />

          {/* Bottom row */}
          <View style={styles.bottomRow}>
            {/* Availability */}
            <View style={styles.availRow}>
              <View
                style={[
                  styles.availDot,
                  {
                    backgroundColor:
                      doctor.availability
                        ?.toLowerCase()
                        .includes('today')
                        ? '#10B981'
                        : colors.warning,
                  },
                ]}
              />
              <Text
                style={[
                  styles.availTxt,
                  { color: colors.textSecondary },
                ]}
              >
                {doctor.availability ?? 'Check availability'}
              </Text>
            </View>

            {/* Book button */}
            <TouchableOpacity
              style={[
                styles.bookBtn,
                { backgroundColor: colors.primary },
              ]}
              onPress={onPress}
              activeOpacity={0.85}
            >
              <Text style={styles.bookTxt}>Book</Text>
              <Ionicons
                name="arrow-forward"
                size={13}
                color="#FFF"
              />
            </TouchableOpacity>
          </View>

        </GlassmorphicCard>
      </Animated.View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.md,
    padding: spacing.md,
  },

  // ── Top row ────────────────────────────────────
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },

  // Avatar
  avatarWrap: {
    position: 'relative',
  },
  avatarRing: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 2,
    padding: 3,
  },
  avatarInner: {
    flex: 1,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: typography.sizes.lg,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFF',
  },

  // Name col
  nameCol: {
    flex: 1,
    gap: 5,
  },
  name: {
    fontSize: typography.sizes.md,
    fontWeight: '700',
    letterSpacing: 0.1,
  },

  // Specialty badge
  specialtyRow: {
    flexDirection: 'row',
  },
  specialtyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  specialtyTxt: {
    fontSize: 11,
    fontWeight: '600',
  },

  // Meta row
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 20,
  },
  ratingTxt: {
    fontSize: 11,
    fontWeight: '700',
  },
  dotSep: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
  },
  expTxt: {
    fontSize: 11,
    fontWeight: '500',
  },

  // Fee
  feeCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  feeBadge: {
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 12,
  },
  feeTxt: {
    fontSize: 10,
    fontWeight: '500',
  },
  feeAmt: {
    fontSize: typography.sizes.md,
    fontWeight: '800',
  },

  // ── Divider ───────────────────────────────────
  divider: {
    height: 1,
    marginVertical: spacing.sm,
  },

  // ── Bottom row ────────────────────────────────
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  availRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  availDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  availTxt: {
    fontSize: typography.sizes.sm,
    fontWeight: '500',
  },
  bookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 12,
  },
  bookTxt: {
    color: '#FFF',
    fontSize: typography.sizes.sm,
    fontWeight: '700',
  },
});
