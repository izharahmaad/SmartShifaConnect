// src/components/GlassmorphicCard.tsx
import React, { useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ViewStyle,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../context/ThemeContext';
import { borderRadius } from '../theme';

type CardVariant =
  | 'default'
  | 'elevated'
  | 'bordered'
  | 'flat'
  | 'glow';

interface GlassmorphicCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  contentStyle?: ViewStyle;
  intensity?: number;
  // Visual variant
  variant?: CardVariant;
  // Accent color for glow/border highlight
  accentColor?: string;
  // Animate in on mount
  animateIn?: boolean;
  // Subtle shimmer on the top edge
  shimmer?: boolean;
  // Disable blur (pure surface fallback)
  noBlur?: boolean;
}

const VARIANT_STYLES: Record<
  CardVariant,
  {
    shadowOpacity: number;
    shadowRadius: number;
    elevation: number;
    borderOpacity: number;
  }
> = {
  default: {
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
    borderOpacity: 0.12,
  },
  elevated: {
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 8,
    borderOpacity: 0.18,
  },
  bordered: {
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    borderOpacity: 0.35,
  },
  flat: {
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
    borderOpacity: 0.08,
  },
  glow: {
    shadowOpacity: 0.22,
    shadowRadius: 28,
    elevation: 10,
    borderOpacity: 0.28,
  },
};

export const GlassmorphicCard: React.FC<
  GlassmorphicCardProps
> = ({
  children,
  style,
  contentStyle,
  intensity = 55,
  variant = 'default',
  accentColor,
  animateIn = false,
  shimmer = false,
  noBlur = false,
}) => {
  const { colors, theme } = useTheme() as any;
  const isDark =
    theme === 'dark' ||
    colors.background === '#0F172A' ||
    colors.background === '#1E293B' ||
    colors.background?.startsWith('#0') ||
    colors.background?.startsWith('#1');

  const meta = VARIANT_STYLES[variant];

  // Shadow color: accent if glow, else black
  const shadowColor =
    variant === 'glow' && accentColor
      ? accentColor
      : '#000000';

  // Border color: accent-tinted if provided, else default glass border
  const borderColor = accentColor
    ? accentColor +
      Math.round(meta.borderOpacity * 255)
        .toString(16)
        .padStart(2, '0')
    : colors.glassBorder ??
      (isDark
        ? `rgba(255,255,255,${meta.borderOpacity})`
        : `rgba(0,0,0,${meta.borderOpacity})`);

  // Glass background
  const glassBg =
    colors.glassBackground ??
    (isDark
      ? 'rgba(255,255,255,0.05)'
      : 'rgba(255,255,255,0.72)');

  // ── Animate in ─────────────────────────────
  const fadeAnim = useRef(new Animated.Value(animateIn ? 0 : 1)).current;
  const translateAnim = useRef(
    new Animated.Value(animateIn ? 14 : 0)
  ).current;

  useEffect(() => {
    if (!animateIn) return;
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(translateAnim, {
        toValue: 0,
        tension: 70,
        friction: 10,
        useNativeDriver: true,
      }),
    ]).start();
  }, [animateIn]);

  // ── Shimmer ────────────────────────────────
  const shimmerAnim = useRef(new Animated.Value(-1)).current;

  useEffect(() => {
    if (!shimmer) return;
    Animated.loop(
      Animated.timing(shimmerAnim, {
        toValue: 2,
        duration: 2800,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
        delay: 1200,
      })
    ).start();
  }, [shimmer]);

  // ── Inner content ──────────────────────────
  const inner = (
    <View
      style={[
        styles.content,
        {
          borderColor,
          borderWidth: variant === 'flat' ? 0 : 1,
          borderRadius: borderRadius.lg,
        },
        contentStyle,
      ]}
    >
      {/* Top shimmer line */}
      {shimmer && (
        <Animated.View
          style={[
            styles.shimmerLine,
            {
              backgroundColor: accentColor
                ? accentColor + '55'
                : isDark
                ? 'rgba(255,255,255,0.25)'
                : 'rgba(255,255,255,0.7)',
              transform: [
                {
                  translateX: shimmerAnim.interpolate({
                    inputRange: [-1, 2],
                    outputRange: [-200, 400],
                  }),
                },
              ],
            },
          ]}
          pointerEvents="none"
        />
      )}

      {children}
    </View>
  );

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          shadowColor,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: meta.shadowOpacity,
          shadowRadius: meta.shadowRadius,
          elevation: meta.elevation,
          // Glow border on Android via elevation tint
          ...(variant === 'glow' && accentColor
            ? { shadowColor: accentColor }
            : {}),
        },
        style,
        {
          opacity: fadeAnim,
          transform: [{ translateY: translateAnim }],
        },
      ]}
    >
      {/* Top accent line for glow/elevated */}
      {(variant === 'glow' || variant === 'elevated') &&
        accentColor && (
          <View
            style={[
              styles.topAccentLine,
              { backgroundColor: accentColor },
            ]}
          />
        )}

      {noBlur || Platform.OS === 'android' ? (
        // Android: BlurView has no effect, use surface color
        <View
          style={[
            styles.fallbackBg,
            {
              backgroundColor:
                colors.surface ??
                (isDark
                  ? 'rgba(30,41,59,0.95)'
                  : 'rgba(255,255,255,0.95)'),
              borderRadius: borderRadius.lg,
            },
          ]}
        >
          {inner}
        </View>
      ) : (
        <BlurView
          intensity={intensity}
          tint={isDark ? 'dark' : 'light'}
          style={[
            styles.blur,
            { backgroundColor: glassBg },
          ]}
        >
          {inner}
        </BlurView>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: borderRadius.lg,
    overflow: 'visible',
    position: 'relative',
  },
  topAccentLine: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 2,
    borderRadius: 2,
    zIndex: 10,
  },
  blur: {
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
  },
  fallbackBg: {
    overflow: 'hidden',
  },
  content: {
    padding: 16,
    overflow: 'hidden',
  },
  shimmerLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 80,
    height: '100%',
    opacity: 0.6,
    zIndex: 5,
    transform: [{ skewX: '-20deg' }],
  },
});
