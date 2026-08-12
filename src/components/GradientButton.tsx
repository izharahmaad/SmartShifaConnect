// src/components/GradientButton.tsx
import React, { useRef, useEffect } from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Easing,
  View,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { typography, borderRadius, spacing } from '../theme';

type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'success'
  | 'danger'
  | 'warning'
  | 'ghost'
  | 'outline';

type ButtonSize = 'xs' | 'small' | 'medium' | 'large' | 'xl';

interface GradientButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  // Left or right icon
  iconLeft?: string;
  iconRight?: string;
  // Full width
  fullWidth?: boolean;
  // Rounded pill shape
  pill?: boolean;
  // Custom gradient colors override
  gradientColors?: string[];
  // Subtle press haptic-style scale
  scaleOnPress?: boolean;
}

// Variant gradient definitions
const VARIANT_GRADIENTS: Record<
  ButtonVariant,
  { colors: string[]; textColor: string; borderColor?: string }
> = {
  primary:   { colors: ['#6366F1', '#4F46E5'],    textColor: '#FFF' },
  secondary: { colors: ['#0EA5E9', '#0284C7'],    textColor: '#FFF' },
  accent:    { colors: ['#F59E0B', '#D97706'],    textColor: '#FFF' },
  success:   { colors: ['#10B981', '#059669'],    textColor: '#FFF' },
  danger:    { colors: ['#EF4444', '#DC2626'],    textColor: '#FFF' },
  warning:   { colors: ['#F97316', '#EA580C'],    textColor: '#FFF' },
  ghost: {
    colors: ['transparent', 'transparent'],
    textColor: '#6366F1',
    borderColor: 'transparent',
  },
  outline: {
    colors: ['transparent', 'transparent'],
    textColor: '#6366F1',
    borderColor: '#6366F1',
  },
};

const SIZE_STYLES: Record<
  ButtonSize,
  {
    paddingVertical: number;
    paddingHorizontal: number;
    fontSize: number;
    iconSize: number;
    borderRadius: number;
    minHeight: number;
  }
> = {
  xs: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    fontSize: 11,
    iconSize: 13,
    borderRadius: 8,
    minHeight: 30,
  },
  small: {
    paddingVertical: 9,
    paddingHorizontal: 18,
    fontSize: 13,
    iconSize: 15,
    borderRadius: 10,
    minHeight: 38,
  },
  medium: {
    paddingVertical: 13,
    paddingHorizontal: 24,
    fontSize: 15,
    iconSize: 18,
    borderRadius: borderRadius.lg,
    minHeight: 48,
  },
  large: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    fontSize: 17,
    iconSize: 20,
    borderRadius: 16,
    minHeight: 56,
  },
  xl: {
    paddingVertical: 20,
    paddingHorizontal: 40,
    fontSize: 18,
    iconSize: 22,
    borderRadius: 18,
    minHeight: 64,
  },
};

export const GradientButton: React.FC<GradientButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  loading = false,
  style,
  textStyle,
  iconLeft,
  iconRight,
  fullWidth = false,
  pill = false,
  gradientColors,
  scaleOnPress = true,
}) => {
  const { colors } = useTheme();

  const variantMeta = VARIANT_GRADIENTS[variant];
  const sizeMeta = SIZE_STYLES[size];

  const finalGradient =
    gradientColors ??
    (variant === 'primary'
      ? [colors.primary ?? '#6366F1', colors.primaryDark ?? '#4F46E5']
      : variantMeta.colors);

  const isGhost = variant === 'ghost' || variant === 'outline';
  const textColor = isGhost
    ? colors.primary ?? variantMeta.textColor
    : variantMeta.textColor;
  const borderColor = isGhost
    ? variant === 'outline'
      ? colors.primary ?? '#6366F1'
      : 'transparent'
    : 'transparent';

  const finalBorderRadius = pill
    ? 999
    : sizeMeta.borderRadius;

  // ── Animations ────────────────────────────────
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const shimmerAnim = useRef(new Animated.Value(-1)).current;
  const loadingRotate = useRef(new Animated.Value(0)).current;

  // Shimmer sweep on mount
  useEffect(() => {
    if (isGhost || disabled) return;
    Animated.loop(
      Animated.sequence([
        Animated.delay(2000),
        Animated.timing(shimmerAnim, {
          toValue: 2,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: -1,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [isGhost, disabled]);

  const handlePressIn = () => {
    if (!scaleOnPress || disabled || loading) return;
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  };

  const handlePressOut = () => {
    if (!scaleOnPress) return;
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 20,
      bounciness: 6,
    }).start();
  };

  return (
    <Animated.View
      style={[
        styles.wrapper,
        fullWidth && styles.fullWidth,
        { transform: [{ scale: scaleAnim }] },
        style,
      ]}
    >
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled || loading}
        activeOpacity={1}
        style={[
          styles.touchable,
          fullWidth && styles.fullWidth,
          { borderRadius: finalBorderRadius },
        ]}
      >
        <LinearGradient
          colors={
            isGhost
              ? (['transparent', 'transparent'] as any)
              : (finalGradient as any)
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0.8 }}
          style={[
            styles.gradient,
            {
              paddingVertical: sizeMeta.paddingVertical,
              paddingHorizontal: sizeMeta.paddingHorizontal,
              borderRadius: finalBorderRadius,
              minHeight: sizeMeta.minHeight,
              borderWidth: variant === 'outline' ? 1.5 : 0,
              borderColor,
              backgroundColor: isGhost
                ? 'transparent'
                : undefined,
              opacity: disabled ? 0.5 : 1,
            },
          ]}
        >
          {/* Shimmer overlay */}
          {!isGhost && !disabled && !loading && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.shimmer,
                {
                  borderRadius: finalBorderRadius,
                  transform: [
                    {
                      translateX: shimmerAnim.interpolate({
                        inputRange: [-1, 2],
                        outputRange: [-120, 280],
                      }),
                    },
                    { skewX: '-20deg' },
                  ],
                },
              ]}
            />
          )}

          {/* Button content */}
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator
                color={textColor}
                size={sizeMeta.iconSize}
              />
              <Text
                style={[
                  styles.loadingTxt,
                  { color: textColor, fontSize: sizeMeta.fontSize },
                  textStyle,
                ]}
              >
                Loading...
              </Text>
            </View>
          ) : (
            <View style={styles.contentRow}>
              {iconLeft && (
                <Ionicons
                  name={iconLeft as any}
                  size={sizeMeta.iconSize}
                  color={textColor}
                  style={styles.iconLeft}
                />
              )}
              <Text
                style={[
                  styles.label,
                  {
                    color: textColor,
                    fontSize: sizeMeta.fontSize,
                  },
                  textStyle,
                ]}
              >
                {title}
              </Text>
              {iconRight && (
                <Ionicons
                  name={iconRight as any}
                  size={sizeMeta.iconSize}
                  color={textColor}
                  style={styles.iconRight}
                />
              )}
            </View>
          )}
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignSelf: 'flex-start',
    // Shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 5,
  },
  fullWidth: {
    alignSelf: 'stretch',
    width: '100%',
  },
  touchable: {
    overflow: 'hidden',
  },
  gradient: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 60,
    height: '200%',
    backgroundColor: 'rgba(255,255,255,0.18)',
    zIndex: 2,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    zIndex: 3,
  },
  label: {
    fontWeight: '700',
    letterSpacing: 0.3,
    zIndex: 3,
  },
  loadingTxt: {
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  iconLeft: {
    marginRight: spacing.sm,
  },
  iconRight: {
    marginLeft: spacing.sm,
  },
});
