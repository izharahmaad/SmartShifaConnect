// src/components/SkeletonLoader.tsx
import React, { useEffect, useRef } from 'react';
import {
  View,
  Animated,
  StyleSheet,
  ViewStyle,
  Easing,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';
import { spacing, borderRadius } from '../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ── Base skeleton bone ─────────────────────────────
interface SkeletonBoneProps {
  width?: number | string;
  height?: number;
  style?: ViewStyle;
  circle?: boolean;
  radius?: number;
  shimmerColors?: string[];
}

export const SkeletonBone: React.FC<SkeletonBoneProps> = ({
  width = '100%',
  height = 16,
  style,
  circle = false,
  radius,
  shimmerColors,
}) => {
  const { colors } = useTheme();
  const shimmerAnim = useRef(new Animated.Value(-1)).current;

  const isDark =
    (colors.background as string)?.startsWith('#0') ||
    (colors.background as string)?.startsWith('#1');

  const baseBg = isDark
    ? 'rgba(255,255,255,0.07)'
    : 'rgba(0,0,0,0.07)';

  const finalShimmer = shimmerColors ?? (
    isDark
      ? [
          'rgba(255,255,255,0.00)',
          'rgba(255,255,255,0.09)',
          'rgba(255,255,255,0.00)',
        ]
      : [
          'rgba(255,255,255,0.00)',
          'rgba(255,255,255,0.72)',
          'rgba(255,255,255,0.00)',
        ]
  );

  const boneRadius = circle
    ? typeof width === 'number'
      ? width / 2
      : 50
    : radius ?? borderRadius.md;

  const boneHeight = circle
    ? typeof width === 'number'
      ? width
      : height
    : height;

  useEffect(() => {
    Animated.loop(
      Animated.timing(shimmerAnim, {
        toValue: 2,
        duration: 1400,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      })
    ).start();
  }, []);

  const translateX = shimmerAnim.interpolate({
    inputRange: [-1, 2],
    outputRange: [-SCREEN_WIDTH, SCREEN_WIDTH],
  });

  // ✅ FIX: cast boneStyle as ViewStyle to satisfy TS
  const boneStyle: ViewStyle = {
    width: width as ViewStyle['width'],
    height: boneHeight,
    borderRadius: boneRadius,
    backgroundColor: baseBg,
    overflow: 'hidden',
  };

  return (
    <View style={[boneStyle, style]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFillObject,
          { transform: [{ translateX }] },
        ]}
      >
        <LinearGradient
          colors={finalShimmer as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFillObject}
        />
      </Animated.View>
    </View>
  );
};

// ── Row helper ─────────────────────────────────────
const SkeletonRow: React.FC<{
  gap?: number;
  style?: ViewStyle;
  children: React.ReactNode;
}> = ({ gap = spacing.sm, style, children }) => (
  <View
    style={[
      { flexDirection: 'row', alignItems: 'center', gap },
      style,
    ]}
  >
    {children}
  </View>
);

// ── Doctor card skeleton ───────────────────────────
export const SkeletonDoctorCard: React.FC = () => {
  const { colors } = useTheme();
  return (
    <View style={[skStyles.card, { backgroundColor: colors.surface }]}>
      <SkeletonRow>
        <SkeletonBone width={60} height={60} circle />
        <View style={{ flex: 1, gap: 8 }}>
          <SkeletonBone width="65%" height={14} radius={8} />
          <SkeletonBone width="45%" height={11} radius={6} />
          <SkeletonRow gap={6}>
            <SkeletonBone width={52} height={11} radius={10} />
            <SkeletonBone width={72} height={11} radius={10} />
          </SkeletonRow>
        </View>
        <SkeletonBone width={56} height={36} radius={12} />
      </SkeletonRow>

      <SkeletonBone
        width="100%"
        height={1}
        style={{ marginVertical: spacing.sm }}
        radius={1}
      />

      <SkeletonRow style={{ justifyContent: 'space-between' }}>
        <SkeletonBone width={100} height={11} radius={6} />
        <SkeletonBone width={72} height={32} radius={10} />
      </SkeletonRow>
    </View>
  );
};

// ── Appointment card skeleton ──────────────────────
export const SkeletonAppointmentCard: React.FC = () => {
  const { colors } = useTheme();
  return (
    <View
      style={[
        skStyles.card,
        { backgroundColor: colors.surface, paddingLeft: 0 },
      ]}
    >
      {/* Top strip */}
      <SkeletonBone width="100%" height={4} radius={0} />

      <View style={{ padding: spacing.md, gap: spacing.md }}>
        {/* Header row */}
        <SkeletonRow>
          <SkeletonBone width={52} height={52} circle />
          <View style={{ flex: 1, gap: 7 }}>
            <SkeletonBone width="55%" height={14} radius={8} />
            <SkeletonBone width="40%" height={11} radius={6} />
          </View>
          <SkeletonBone width={72} height={26} radius={20} />
        </SkeletonRow>

        {/* Info chips */}
        <View
          style={[
            skStyles.chipsRow,
            { backgroundColor: colors.background + '44' },
          ]}
        >
          {[80, 60, 70].map((w, i) => (
            <React.Fragment key={i}>
              <View style={skStyles.chip}>
                <SkeletonBone width={26} height={26} radius={8} />
                <SkeletonBone width={w} height={11} radius={6} />
              </View>
              {i < 2 && (
                <SkeletonBone width={1} height={22} radius={1} />
              )}
            </React.Fragment>
          ))}
        </View>
      </View>
    </View>
  );
};

// ── Single stat chip ───────────────────────────────
const SkeletonStatChip: React.FC = () => {
  const { colors } = useTheme();
  return (
    <View style={[skStyles.statChip, { backgroundColor: colors.surface }]}>
      <SkeletonBone width={38} height={38} radius={12} />
      <SkeletonBone
        width="70%"
        height={16}
        radius={8}
        style={{ marginTop: 6 }}
      />
      <SkeletonBone
        width="55%"
        height={10}
        radius={5}
        style={{ marginTop: 4 }}
      />
    </View>
  );
};

// ── 4-chip stat row ────────────────────────────────
export const SkeletonStatChips: React.FC = () => (
  <SkeletonRow gap={spacing.sm} style={{ marginBottom: spacing.xl }}>
    {[0, 1, 2, 3].map(i => (
      <SkeletonStatChip key={i} />
    ))}
  </SkeletonRow>
);

// ── Profile skeleton ───────────────────────────────
export const SkeletonProfile: React.FC = () => (
  <View style={{ gap: spacing.md, padding: spacing.lg }}>
    <SkeletonRow gap={spacing.md}>
      <SkeletonBone width={72} height={72} circle />
      <View style={{ flex: 1, gap: 8 }}>
        <SkeletonBone width="60%" height={18} radius={10} />
        <SkeletonBone width="45%" height={13} radius={7} />
        <SkeletonBone width={80} height={22} radius={20} />
      </View>
    </SkeletonRow>
    <SkeletonBone width="100%" height={1} radius={1} />
    {[
      ['40%', '60%'],
      ['55%', '35%'],
      ['70%', '45%'],
    ].map(([l, r], i) => (
      <SkeletonRow
        key={i}
        style={{ justifyContent: 'space-between' }}
      >
        <SkeletonBone width={l as any} height={14} radius={7} />
        <SkeletonBone width={r as any} height={14} radius={7} />
      </SkeletonRow>
    ))}
  </View>
);

// ── Text lines skeleton ────────────────────────────
export const SkeletonLines: React.FC<{
  lines?: number;
  style?: ViewStyle;
}> = ({ lines = 4, style }) => (
  <View style={[{ gap: spacing.sm }, style]}>
    {Array.from({ length: lines }).map((_, i) => {
      const widths = ['100%', '85%', '92%', '70%', '80%', '95%'];
      const w = widths[i % widths.length] ?? '80%';
      return (
        <SkeletonBone
          key={i}
          width={w as any}
          height={14}
          radius={7}
        />
      );
    })}
  </View>
);

// ── Chart skeleton ─────────────────────────────────
export const SkeletonChart: React.FC = () => {
  const { colors } = useTheme();
  const barHeights = [32, 56, 44, 72, 48, 60, 36];
  return (
    <View style={[skStyles.card, { backgroundColor: colors.surface }]}>
      <SkeletonRow
        style={{
          justifyContent: 'space-between',
          marginBottom: spacing.md,
        }}
      >
        <SkeletonBone width={120} height={16} radius={8} />
        <SkeletonBone width={80} height={13} radius={7} />
      </SkeletonRow>

      <View style={skStyles.chartBarsRow}>
        {barHeights.map((h, i) => (
          <View key={i} style={skStyles.barCol}>
            <SkeletonBone width={16} height={h} radius={4} />
            <SkeletonBone
              width={10}
              height={10}
              radius={5}
              style={{ marginTop: 4 }}
            />
          </View>
        ))}
      </View>
    </View>
  );
};

// ── Main export (backward-compatible) ─────────────
interface SkeletonLoaderProps {
  width?: number | string;
  height?: number;
  style?: ViewStyle;
  circle?: boolean;
  preset?:
    | 'bone'
    | 'doctorCard'
    | 'appointmentCard'
    | 'statChips'
    | 'profile'
    | 'lines'
    | 'chart';
  lines?: number;
  repeat?: number;
}

export const SkeletonLoader: React.FC<SkeletonLoaderProps> = ({
  width = '100%',
  height = 16,
  style,
  circle = false,
  preset = 'bone',
  lines,
  repeat = 1,
}) => {
  switch (preset) {
    case 'doctorCard':
      return (
        <>
          {Array.from({ length: repeat }).map((_, i) => (
            <SkeletonDoctorCard key={i} />
          ))}
        </>
      );
    case 'appointmentCard':
      return (
        <>
          {Array.from({ length: repeat }).map((_, i) => (
            <SkeletonAppointmentCard key={i} />
          ))}
        </>
      );
    case 'statChips':
      return <SkeletonStatChips />;
    case 'profile':
      return <SkeletonProfile />;
    case 'lines':
      return <SkeletonLines lines={lines} />;
    case 'chart':
      return <SkeletonChart />;
    default:
      return (
        <SkeletonBone
          width={width}
          height={height}
          circle={circle}
          style={style}
        />
      );
  }
};

// ── Shared stylesheet ──────────────────────────────
const skStyles = StyleSheet.create({
  card: {
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
    overflow: 'hidden',
    padding: spacing.md,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    gap: 4,
  },
  chip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statChip: {
    flex: 1,
    padding: spacing.sm,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  chartBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 90,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
});
