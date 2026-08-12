// src/components/Header.tsx
import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  StatusBar,
  Platform,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useTheme } from '../context/ThemeContext';
import { typography, spacing, borderRadius } from '../theme';

type HeaderVariant =
  | 'solid'      // filled primary color
  | 'transparent'// fully transparent (over content)
  | 'blur'       // frosted glass blur
  | 'white'      // surface color
  | 'gradient';  // solid with bottom fade hint

interface HeaderBadge {
  count: number;
  color?: string;
}

interface HeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  // Convenience right icon buttons (up to 2)
  rightIcons?: Array<{
    icon: string;
    onPress: () => void;
    badge?: HeaderBadge;
    color?: string;
  }>;
  variant?: HeaderVariant;
  // Animate title in
  animateIn?: boolean;
  // Show bottom border/shadow divider
  divider?: boolean;
  // Custom background color override
  bgColor?: string;
  // Container style override
  style?: ViewStyle;
}

const STATUS_BAR_HEIGHT =
  Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 50;

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  onBack,
  rightAction,
  rightIcons,
  variant = 'solid',
  animateIn = false,
  divider = false,
  bgColor,
  style,
}) => {
  const { colors, theme } = useTheme() as any;
  const isDark =
    theme === 'dark' ||
    colors.background === '#0F172A' ||
    colors.background?.startsWith('#0') ||
    colors.background?.startsWith('#1');

  // ── Derived colors ─────────────────────────
  const isSolid   = variant === 'solid' || variant === 'gradient';
  const isBlur    = variant === 'blur';
  const isTrans   = variant === 'transparent';
  const isWhite   = variant === 'white';

  const iconColor  = isSolid  ? '#FFF'
                   : isTrans  ? colors.text
                   : colors.text;

  const titleColor = isSolid  ? '#FFF'
                   : colors.text;

  const subtitleColor = isSolid
    ? 'rgba(255,255,255,0.78)'
    : colors.textSecondary;

  const bg = bgColor
    ?? (isSolid   ? colors.primary
      : isWhite   ? colors.surface
      : 'transparent');

  const btnBg = isSolid
    ? 'rgba(255,255,255,0.18)'
    : isDark
    ? 'rgba(255,255,255,0.08)'
    : 'rgba(0,0,0,0.06)';

  const btnBorder = isSolid
    ? 'rgba(255,255,255,0.28)'
    : isDark
    ? 'rgba(255,255,255,0.12)'
    : 'rgba(0,0,0,0.08)';

  // ── Animations ─────────────────────────────
  const titleFade  = useRef(new Animated.Value(animateIn ? 0 : 1)).current;
  const titleSlide = useRef(new Animated.Value(animateIn ? 10 : 0)).current;
  const backScale  = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!animateIn) return;
    Animated.parallel([
      Animated.timing(titleFade, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(titleSlide, {
        toValue: 0,
        duration: 380,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }, [animateIn]);

  // Back button press scale
  const handleBackIn = () => {
    Animated.spring(backScale, {
      toValue: 0.9,
      useNativeDriver: true,
      speed: 50,
    }).start();
  };

  const handleBackOut = () => {
    Animated.spring(backScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 20,
    }).start();
  };

  // ── Shared inner content ───────────────────
  const renderContent = () => (
    <View
      style={[
        styles.content,
        {
          paddingTop: STATUS_BAR_HEIGHT,
          paddingBottom: spacing.md,
          paddingHorizontal: spacing.lg,
        },
      ]}
    >
      {/* Left: back button or spacer */}
      <View style={styles.leftSlot}>
        {onBack ? (
          <Animated.View
            style={{ transform: [{ scale: backScale }] }}
          >
            <TouchableOpacity
              onPress={onBack}
              onPressIn={handleBackIn}
              onPressOut={handleBackOut}
              activeOpacity={1}
              style={[
                styles.circleBtn,
                {
                  backgroundColor: btnBg,
                  borderColor: btnBorder,
                },
              ]}
            >
              <Ionicons
                name="arrow-back"
                size={20}
                color={iconColor}
              />
            </TouchableOpacity>
          </Animated.View>
        ) : (
          <View style={styles.circlePlaceholder} />
        )}
      </View>

      {/* Center: title + optional subtitle */}
      <Animated.View
        style={[
          styles.centerSlot,
          {
            opacity: titleFade,
            transform: [{ translateY: titleSlide }],
          },
        ]}
      >
        <Text
          style={[
            styles.title,
            { color: titleColor },
          ]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle && (
          <Text
            style={[
              styles.subtitle,
              { color: subtitleColor },
            ]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        )}
      </Animated.View>

      {/* Right: icon buttons or custom action */}
      <View style={styles.rightSlot}>
        {rightAction ? (
          <View>{rightAction}</View>
        ) : rightIcons && rightIcons.length > 0 ? (
          <View style={styles.rightIconsRow}>
            {rightIcons.slice(0, 2).map((item, idx) => (
              <TouchableOpacity
                key={idx}
                onPress={item.onPress}
                activeOpacity={0.8}
                style={[
                  styles.circleBtn,
                  {
                    backgroundColor: btnBg,
                    borderColor: btnBorder,
                    marginLeft: idx > 0 ? spacing.sm : 0,
                  },
                ]}
              >
                <Ionicons
                  name={item.icon as any}
                  size={20}
                  color={item.color ?? iconColor}
                />
                {item.badge && item.badge.count > 0 && (
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor:
                          item.badge.color ?? colors.error,
                      },
                    ]}
                  >
                    <Text style={styles.badgeTxt}>
                      {item.badge.count > 9
                        ? '9+'
                        : item.badge.count}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={styles.circlePlaceholder} />
        )}
      </View>
    </View>
  );

  // ── Bottom divider ─────────────────────────
  const renderDivider = () =>
    divider ? (
      <View
        style={[
          styles.divider,
          {
            backgroundColor: isSolid
              ? 'rgba(255,255,255,0.12)'
              : colors.border,
          },
        ]}
      />
    ) : null;

  // ── Variant rendering ──────────────────────
  if (isBlur) {
    return (
      <BlurView
        intensity={60}
        tint={isDark ? 'dark' : 'light'}
        style={[
          styles.blurWrapper,
          {
            backgroundColor: isDark
              ? 'rgba(15,23,42,0.75)'
              : 'rgba(255,255,255,0.75)',
          },
          style,
        ]}
      >
        {renderContent()}
        {renderDivider()}
      </BlurView>
    );
  }

  return (
    <View
      style={[
        styles.wrapper,
        { backgroundColor: bg },
        isSolid && {
          shadowColor: colors.primary,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.22,
          shadowRadius: 14,
          elevation: 8,
        },
        style,
      ]}
    >
      {/* Subtle radial glow for solid variant */}
      {isSolid && (
        <View
          style={[
            styles.glowCircle,
            { backgroundColor: 'rgba(255,255,255,0.07)' },
          ]}
          pointerEvents="none"
        />
      )}

      {renderContent()}
      {renderDivider()}

      {/* Gradient bottom hint for gradient variant */}
      {variant === 'gradient' && (
        <View
          style={[
            styles.gradientHint,
            { backgroundColor: bg },
          ]}
          pointerEvents="none"
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    overflow: 'hidden',
  },
  blurWrapper: {
    position: 'relative',
  },

  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  // ── Slots ─────────────────────────────────
  leftSlot: {
    width: 44,
    alignItems: 'flex-start',
  },
  centerSlot: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  rightSlot: {
    width: 44,
    alignItems: 'flex-end',
  },
  rightIconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  // ── Circle button ─────────────────────────
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  circlePlaceholder: {
    width: 40,
    height: 40,
  },

  // ── Badge ─────────────────────────────────
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFF',
    paddingHorizontal: 2,
  },
  badgeTxt: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '700',
  },

  // ── Text ─────────────────────────────────
  title: {
    fontSize: typography.sizes.lg,
    fontWeight: '700',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: typography.sizes.sm,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 2,
  },

  // ── Decorations ───────────────────────────
  divider: {
    height: 1,
  },
  glowCircle: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    top: -80,
    right: -40,
  },
  gradientHint: {
    position: 'absolute',
    bottom: -12,
    left: 0,
    right: 0,
    height: 12,
    opacity: 0.4,
  },
});
