// src/components/StatusBadge.tsx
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
import { typography, spacing } from '../theme';

// ── All known statuses ─────────────────────────────
type KnownStatus =
  | 'confirmed'
  | 'pending'
  | 'completed'
  | 'cancelled'
  | 'active'
  | 'inactive'
  | 'online'
  | 'offline'
  | 'processing'
  | 'failed'
  | 'scheduled'
  | 'expired';

type BadgeSize    = 'xs' | 'sm' | 'md' | 'lg';
type BadgeVariant = 'pill' | 'rounded' | 'dot-only' | 'outlined';

interface StatusBadgeProps {
  status: string;
  size?: BadgeSize;
  variant?: BadgeVariant;
  // Pulse animation on dot (useful for live/active states)
  pulse?: boolean;
  // Override label text
  label?: string;
  // Custom color override
  color?: string;
  style?: ViewStyle;
}

// ── Status meta map ────────────────────────────────
const STATUS_META: Record<
  KnownStatus,
  { color: string; icon: string; label: string }
> = {
  confirmed:  { color: '#10B981', icon: 'checkmark-circle', label: 'Confirmed'  },
  pending:    { color: '#F59E0B', icon: 'time',             label: 'Pending'    },
  completed:  { color: '#6366F1', icon: 'checkmark-done-circle', label: 'Completed' },
  cancelled:  { color: '#EF4444', icon: 'close-circle',    label: 'Cancelled'  },
  active:     { color: '#10B981', icon: 'radio-button-on', label: 'Active'     },
  inactive:   { color: '#94A3B8', icon: 'radio-button-off',label: 'Inactive'   },
  online:     { color: '#10B981', icon: 'wifi',            label: 'Online'     },
  offline:    { color: '#EF4444', icon: 'wifi-outline',    label: 'Offline'    },
  processing: { color: '#0EA5E9', icon: 'reload-outline',  label: 'Processing' },
  failed:     { color: '#EF4444', icon: 'alert-circle',    label: 'Failed'     },
  scheduled:  { color: '#8B5CF6', icon: 'calendar',        label: 'Scheduled'  },
  expired:    { color: '#94A3B8', icon: 'timer-outline',   label: 'Expired'    },
};

// Fallback for unknown statuses
function getStatusMeta(
  status: string,
  colorOverride?: string
): { color: string; icon: string; label: string } {
  const key = status.toLowerCase() as KnownStatus;
  const base = STATUS_META[key] ?? {
    color: '#94A3B8',
    icon: 'help-circle-outline',
    label: status.charAt(0).toUpperCase() + status.slice(1),
  };
  return colorOverride
    ? { ...base, color: colorOverride }
    : base;
}

// ── Size configs ───────────────────────────────────
const SIZE_CONFIG: Record<
  BadgeSize,
  {
    px: number; py: number;
    fontSize: number;
    iconSize: number;
    dotSize: number;
    borderRadius: number;
    gap: number;
  }
> = {
  xs: { px: 5,  py: 2,  fontSize: 9,  iconSize: 9,  dotSize: 5,  borderRadius: 6,  gap: 3 },
  sm: { px: 7,  py: 3,  fontSize: 11, iconSize: 11, dotSize: 6,  borderRadius: 8,  gap: 4 },
  md: { px: 9,  py: 4,  fontSize: 12, iconSize: 13, dotSize: 7,  borderRadius: 10, gap: 4 },
  lg: { px: 12, py: 6,  fontSize: 14, iconSize: 15, dotSize: 9,  borderRadius: 14, gap: 5 },
};

// ── Pulsing dot ────────────────────────────────────
const PulseDot: React.FC<{
  color: string;
  size: number;
  pulse: boolean;
}> = ({ color, size, pulse }) => {
  const ripple  = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    if (!pulse) return;
    Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(ripple, {
            toValue: 2.2,
            duration: 900,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(ripple, {
            toValue: 1,
            duration: 0,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: 0,
            duration: 900,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0.8,
            duration: 0,
            useNativeDriver: true,
          }),
        ]),
      ])
    ).start();
  }, [pulse]);

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {pulse && (
        <Animated.View
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
            transform: [{ scale: ripple }],
            opacity,
          }}
        />
      )}
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
};

// ── Spinning icon for processing ───────────────────
const StatusIcon: React.FC<{
  name: string;
  size: number;
  color: string;
  spinning?: boolean;
}> = ({ name, size, color, spinning = false }) => {
  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!spinning) return;
    Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 1000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, [spinning]);

  const rotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Animated.View
      style={spinning ? { transform: [{ rotate }] } : undefined}
    >
      <Ionicons name={name as any} size={size} color={color} />
    </Animated.View>
  );
};

// ── Main component ─────────────────────────────────
export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  size = 'sm',
  variant = 'pill',
  pulse = false,
  label,
  color,
  style,
}) => {
  const { colors } = useTheme();
  const meta = getStatusMeta(status, color);
  const sc   = SIZE_CONFIG[size];

  const displayLabel = label ?? meta.label;
  const isProcessing = status.toLowerCase() === 'processing';

  // Entry pop
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const fadeAnim  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 80,
        friction: 7,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  }, [status]);

  // ── Dot-only variant ─────────────────────────────
  if (variant === 'dot-only') {
    return (
      <PulseDot
        color={meta.color}
        size={sc.dotSize + 2}
        pulse={pulse}
      />
    );
  }

  // ── Outlined variant ─────────────────────────────
  const isOutlined = variant === 'outlined';
  const bg = isOutlined
    ? 'transparent'
    : meta.color + '16';
  const borderColor = isOutlined ? meta.color + '70' : 'transparent';
  const borderWidth = isOutlined ? 1.5 : 0;
  const br = variant === 'pill' ? 999 : sc.borderRadius;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          transform: [{ scale: scaleAnim }],
          opacity: fadeAnim,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.badge,
          {
            backgroundColor: bg,
            borderColor,
            borderWidth,
            borderRadius: br,
            paddingHorizontal: sc.px,
            paddingVertical: sc.py,
            gap: sc.gap,
          },
        ]}
      >
        {/* Dot */}
        <PulseDot
          color={meta.color}
          size={sc.dotSize}
          pulse={pulse}
        />

        {/* Label */}
        <Text
          style={[
            styles.label,
            {
              color: meta.color,
              fontSize: sc.fontSize,
            },
          ]}
        >
          {displayLabel}
        </Text>

        {/* Icon (right side) */}
        <StatusIcon
          name={meta.icon}
          size={sc.iconSize}
          color={meta.color}
          spinning={isProcessing}
        />
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignSelf: 'flex-start',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
