// src/components/StatCard.tsx
import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { GlassmorphicCard } from './GlassmorphicCard';
import { typography, spacing, borderRadius } from '../theme';

type ChangeType = 'positive' | 'negative' | 'neutral';
type CardSize   = 'compact' | 'default' | 'wide';
type CardVariant = 'default' | 'filled' | 'outlined' | 'glow';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: string;
  color?: string;
  change?: string;
  changeType?: ChangeType;
  changePeriod?: string;
  trend?: number[];
  progress?: number;
  size?: CardSize;
  cardVariant?: CardVariant;
  animated?: boolean;
  subLabel?: string;
  style?: ViewStyle;
}

// ── Animated counter ───────────────────────────────
function useCounter(target: number, enabled: boolean) {
  const [display, setDisplay] = React.useState(
    enabled ? 0 : target
  );
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!enabled) { setDisplay(target); return; }
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: target,
      duration: 1000,
      easing: Easing.out(Easing.exp),
      useNativeDriver: false,
    }).start();
    const id = anim.addListener(({ value }) =>
      setDisplay(Math.round(value))
    );
    return () => anim.removeListener(id);
  }, [target, enabled]);

  return display;
}

// ── Mini sparkline ─────────────────────────────────
const Sparkline: React.FC<{
  data: number[];
  color: string;
  width?: number;
  height?: number;
}> = ({ data, color, width = 64, height = 24 }) => {
  if (data.length < 2) return null;
  const max = Math.max(...data, 0.001);
  return (
    <View
      style={{
        width,
        height,
        flexDirection: 'row',
        alignItems: 'flex-end',
      }}
    >
      {data.map((v, i) => {
        const barH = Math.max(2, (v / max) * height);
        const isLast = i === data.length - 1;
        return (
          <View
            key={i}
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'flex-end',
              height,
            }}
          >
            <View
              style={{
                width: isLast ? 5 : 3,
                height: barH,
                borderRadius: 2,
                backgroundColor: isLast
                  ? color
                  : color + '55',
              }}
            />
          </View>
        );
      })}
    </View>
  );
};

// ── Change row ─────────────────────────────────────
const ChangeRow: React.FC<{
  change: string;
  changeType: ChangeType;
  changePeriod?: string;
  textTertiary: string;
}> = ({ change, changeType, changePeriod, textTertiary }) => {
  const meta: Record<
    ChangeType,
    { icon: string; color: string; bg: string }
  > = {
    positive: { icon: 'trending-up',    color: '#10B981', bg: '#10B98115' },
    negative: { icon: 'trending-down',  color: '#EF4444', bg: '#EF444415' },
    neutral:  { icon: 'remove-outline', color: textTertiary, bg: textTertiary + '15' },
  };
  const m = meta[changeType];

  return (
    <View style={styles.changeRow}>
      <View style={[styles.changePill, { backgroundColor: m.bg }]}>
        <Ionicons name={m.icon as any} size={11} color={m.color} />
        <Text style={[styles.changeTxt, { color: m.color }]}>
          {change}
        </Text>
      </View>
      {changePeriod && (
        <Text
          style={[styles.changePeriod, { color: textTertiary }]}
          numberOfLines={1}
        >
          {changePeriod}
        </Text>
      )}
    </View>
  );
};

// ── Progress bar ───────────────────────────────────
const ProgressBar: React.FC<{
  progress: number;
  color: string;
}> = ({ progress, color }) => {
  const widthAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(widthAnim, {
      toValue: Math.min(100, Math.max(0, progress)),
      duration: 900,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [progress]);

  return (
    <View style={styles.progressBg}>
      <Animated.View
        style={[
          styles.progressFill,
          {
            backgroundColor: color,
            width: widthAnim.interpolate({
              inputRange: [0, 100],
              outputRange: ['0%', '100%'],
            }),
          },
        ]}
      />
    </View>
  );
};

// ── Main component ─────────────────────────────────
export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon,
  color,
  change,
  changeType = 'positive',
  changePeriod,
  trend,
  progress,
  size = 'default',
  cardVariant = 'default',
  animated = false,
  subLabel,
  style,
}) => {
  const { colors } = useTheme();
  const accent = color ?? colors.primary;

  const entryAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.94)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(entryAnim, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 70,
        friction: 9,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const numericTarget =
    typeof value === 'number'
      ? value
      : parseFloat(String(value)) || 0;
  const isNumeric = typeof value === 'number';
  const displayCount = useCounter(
    numericTarget,
    animated && isNumeric
  );
  const displayValue =
    animated && isNumeric ? displayCount : value;

  const isCompact  = size === 'compact';
  const isWide     = size === 'wide';
  const isFilled   = cardVariant === 'filled';
  const isGlow     = cardVariant === 'glow';
  const isOutlined = cardVariant === 'outlined';

  const textColor = isFilled ? '#FFF' : colors.text;
  const subColor  = isFilled
    ? 'rgba(255,255,255,0.78)'
    : colors.textSecondary;
  const iconBg    = isFilled
    ? 'rgba(255,255,255,0.22)'
    : accent + '15';
  const iconTint  = isFilled ? '#FFF' : accent;
  const tertiary  = isFilled
    ? 'rgba(255,255,255,0.65)'
    : colors.textTertiary;

  // ✅ FIX: flatten the style array into a single ViewStyle
  const cardFlatStyle: ViewStyle = StyleSheet.flatten([
    styles.card,
    isCompact  && styles.cardCompact,
    isWide     && styles.cardWide,
    isFilled   && ({ backgroundColor: accent } as ViewStyle),
    isOutlined && ({
      borderWidth: 1.5,
      borderColor: accent + '55',
    } as ViewStyle),
    isGlow && ({
      shadowColor: accent,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.28,
      shadowRadius: 16,
      elevation: 10,
    } as ViewStyle),
  ]);

  return (
    <Animated.View
      style={[
        {
          opacity: entryAnim,
          transform: [{ scale: scaleAnim }],
        },
        style,
      ]}
    >
      <GlassmorphicCard style={cardFlatStyle}>

        {/* Top row: icon + sparkline */}
        <View style={styles.topRow}>
          <View
            style={[styles.iconWrap, { backgroundColor: iconBg }]}
          >
            <Ionicons
              name={icon as any}
              size={isCompact ? 18 : 22}
              color={iconTint}
            />
          </View>

          {trend && trend.length >= 2 && (
            <Sparkline
              data={trend}
              color={
                isFilled ? 'rgba(255,255,255,0.7)' : accent
              }
              width={isWide ? 80 : 56}
              height={22}
            />
          )}
        </View>

        {/* Value */}
        <Text
          style={[
            styles.value,
            isCompact && styles.valueCompact,
            isWide    && styles.valueWide,
            { color: textColor },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {displayValue}
        </Text>

        {/* Sub label */}
        {subLabel && (
          <Text
            style={[styles.subLabel, { color: subColor }]}
            numberOfLines={1}
          >
            {subLabel}
          </Text>
        )}

        {/* Title */}
        <Text
          style={[styles.title, { color: subColor }]}
          numberOfLines={1}
        >
          {title}
        </Text>

        {/* Progress bar */}
        {progress !== undefined && (
          <View style={{ marginTop: spacing.sm }}>
            <ProgressBar
              progress={progress}
              color={
                isFilled ? 'rgba(255,255,255,0.85)' : accent
              }
            />
            <Text
              style={[
                styles.progressLabel,
                { color: tertiary },
              ]}
            >
              {Math.round(progress)}% complete
            </Text>
          </View>
        )}

        {/* Change indicator */}
        {change && (
          <ChangeRow
            change={change}
            changeType={changeType}
            changePeriod={changePeriod}
            textTertiary={tertiary}
          />
        )}
      </GlassmorphicCard>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    minWidth: 150,
  },
  cardCompact: {
    padding: spacing.sm,
    minWidth: 120,
  },
  cardWide: {
    padding: spacing.lg,
  },

  // ── Top row ───────────────────────────────
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Value ─────────────────────────────────
  value: {
    fontSize: typography.sizes.xxl,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  valueCompact: {
    fontSize: typography.sizes.xl,
  },
  valueWide: {
    fontSize: 32,
  },

  // ── Labels ────────────────────────────────
  subLabel: {
    fontSize: typography.sizes.sm,
    fontWeight: '600',
    marginTop: 2,
  },
  title: {
    fontSize: typography.sizes.sm,
    marginTop: spacing.xs,
    fontWeight: '500',
  },

  // ── Change ────────────────────────────────
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
    flexWrap: 'wrap',
  },
  changePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 20,
  },
  changeTxt: {
    fontSize: 11,
    fontWeight: '700',
  },
  changePeriod: {
    fontSize: 11,
    fontWeight: '500',
    flex: 1,
  },

  // ── Progress ──────────────────────────────
  progressBg: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.08)',
    overflow: 'hidden',
    marginTop: spacing.xs,
  },
  progressFill: {
    height: 5,
    borderRadius: 3,
  },
  progressLabel: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 3,
  },
});
