// src/components/EmptyState.tsx
import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { typography, spacing, borderRadius } from '../theme';

interface EmptyStateProps {
  icon: string;
  title: string;
  description?: string;
  actionTitle?: string;
  onAction?: () => void;
  // Optional accent color override
  accentColor?: string;
  // Optional secondary action
  secondaryTitle?: string;
  onSecondary?: () => void;
}

// Floating dots decoration
const FloatingDot: React.FC<{
  size: number;
  color: string;
  top: number;
  left?: number;
  right?: number;
  delay: number;
}> = ({ size, color, top, left, right, delay }) => {
  const floatAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.parallel([
          Animated.timing(floatAnim, {
            toValue: -10,
            duration: 2000,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(opacityAnim, {
            toValue: 0.7,
            duration: 2000,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(floatAnim, {
            toValue: 0,
            duration: 2000,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(opacityAnim, {
            toValue: 0.3,
            duration: 2000,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ])
    ).start();
  }, []);

  return (
    <Animated.View
      style={{
        position: 'absolute',
        top,
        left,
        right,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity: opacityAnim,
        transform: [{ translateY: floatAnim }],
      }}
    />
  );
};

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionTitle,
  onAction,
  accentColor,
  secondaryTitle,
  onSecondary,
}) => {
  const { colors } = useTheme();
  const accent = accentColor ?? colors.primary;

  // Entry animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  // Icon pulse
  const iconPulse = useRef(new Animated.Value(1)).current;
  const iconRingScale = useRef(new Animated.Value(1)).current;
  const iconRingOpacity = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    // Entry
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 60,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 500,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();

    // Icon gentle float
    Animated.loop(
      Animated.sequence([
        Animated.timing(iconPulse, {
          toValue: 1.06,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(iconPulse, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Ring ripple
    Animated.loop(
      Animated.parallel([
        Animated.timing(iconRingScale, {
          toValue: 1.35,
          duration: 2200,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(iconRingOpacity, {
          toValue: 0,
          duration: 2200,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: fadeAnim,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      {/* Floating decoration dots */}
      <FloatingDot
        size={12}
        color={accent}
        top={30}
        left={40}
        delay={0}
      />
      <FloatingDot
        size={8}
        color={accent}
        top={60}
        right={50}
        delay={400}
      />
      <FloatingDot
        size={6}
        color={accent}
        top={10}
        right={80}
        delay={800}
      />
      <FloatingDot
        size={10}
        color={accent}
        top={90}
        left={70}
        delay={600}
      />

      {/* Icon section */}
      <Animated.View
        style={[
          styles.iconSection,
          { transform: [{ scale: iconPulse }] },
        ]}
      >
        {/* Ripple ring */}
        <Animated.View
          style={[
            styles.rippleRing,
            {
              borderColor: accent + '55',
              transform: [{ scale: iconRingScale }],
              opacity: iconRingOpacity,
            },
          ]}
        />

        {/* Outer glow ring */}
        <View
          style={[
            styles.outerRing,
            { borderColor: accent + '30' },
          ]}
        >
          {/* Middle ring */}
          <View
            style={[
              styles.middleRing,
              { borderColor: accent + '55' },
            ]}
          >
            {/* Inner icon circle */}
            <View
              style={[
                styles.iconCircle,
                { backgroundColor: accent + '14' },
              ]}
            >
              <Ionicons
                name={icon as any}
                size={44}
                color={accent}
              />
            </View>
          </View>
        </View>
      </Animated.View>

      {/* Text section */}
      <Animated.View
        style={[
          styles.textSection,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <Text
          style={[styles.title, { color: colors.text }]}
        >
          {title}
        </Text>

        {description && (
          <Text
            style={[
              styles.description,
              { color: colors.textSecondary },
            ]}
          >
            {description}
          </Text>
        )}
      </Animated.View>

      {/* Action buttons */}
      {(actionTitle && onAction) && (
        <Animated.View
          style={[
            styles.buttonsCol,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          {/* Primary action */}
          <TouchableOpacity
            style={[
              styles.primaryBtn,
              { backgroundColor: accent },
            ]}
            onPress={onAction}
            activeOpacity={0.85}
          >
            <Ionicons
              name="arrow-forward-circle-outline"
              size={18}
              color="#FFF"
            />
            <Text style={styles.primaryBtnTxt}>
              {actionTitle}
            </Text>
          </TouchableOpacity>

          {/* Secondary action */}
          {secondaryTitle && onSecondary && (
            <TouchableOpacity
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: accent + '12',
                  borderColor: accent + '30',
                },
              ]}
              onPress={onSecondary}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.secondaryBtnTxt,
                  { color: accent },
                ]}
              >
                {secondaryTitle}
              </Text>
            </TouchableOpacity>
          )}
        </Animated.View>
      )}
    </Animated.View>
  );
};

const ICON_SIZE = 96;
const MIDDLE_SIZE = ICON_SIZE + 24;
const OUTER_SIZE = ICON_SIZE + 52;
const RIPPLE_SIZE = ICON_SIZE + 80;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    position: 'relative',
    overflow: 'hidden',
  },

  // ── Icon ─────────────────────────────────────
  iconSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  rippleRing: {
    position: 'absolute',
    width: RIPPLE_SIZE,
    height: RIPPLE_SIZE,
    borderRadius: RIPPLE_SIZE / 2,
    borderWidth: 1.5,
  },
  outerRing: {
    width: OUTER_SIZE,
    height: OUTER_SIZE,
    borderRadius: OUTER_SIZE / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middleRing: {
    width: MIDDLE_SIZE,
    height: MIDDLE_SIZE,
    borderRadius: MIDDLE_SIZE / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Text ─────────────────────────────────────
  textSection: {
    alignItems: 'center',
    marginBottom: spacing.xl,
    gap: spacing.sm,
  },
  title: {
    fontSize: typography.sizes.xxl,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  description: {
    fontSize: typography.sizes.md,
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 280,
  },

  // ── Buttons ───────────────────────────────────
  buttonsCol: {
    width: '100%',
    gap: spacing.sm,
    alignItems: 'center',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    width: '80%',
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  },
  primaryBtnTxt: {
    color: '#FFF',
    fontSize: typography.sizes.md,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  secondaryBtn: {
    width: '80%',
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnTxt: {
    fontSize: typography.sizes.md,
    fontWeight: '600',
  },
});
