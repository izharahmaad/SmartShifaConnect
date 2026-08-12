// src/components/NetworkStatus.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  Platform,
  StatusBar,
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { typography, spacing, borderRadius } from '../theme';

type ConnectionState =
  | 'connected'
  | 'disconnected'
  | 'reconnecting';

const STATUS_META: Record<
  ConnectionState,
  {
    icon: string;
    label: string;
    sublabel: string;
    bg: string;
    border: string;
    iconColor: string;
    textColor: string;
    dotColor: string;
  }
> = {
  connected: {
    icon: 'wifi',
    label: 'Back Online',
    sublabel: 'Connection restored',
    bg: '#D1FAE5',
    border: '#6EE7B7',
    iconColor: '#059669',
    textColor: '#065F46',
    dotColor: '#10B981',
  },
  disconnected: {
    icon: 'wifi-outline',
    label: 'No Internet',
    sublabel: 'Check your connection',
    bg: '#FEE2E2',
    border: '#FCA5A5',
    iconColor: '#DC2626',
    textColor: '#7F1D1D',
    dotColor: '#EF4444',
  },
  reconnecting: {
    icon: 'reload-outline',
    label: 'Reconnecting...',
    sublabel: 'Please wait',
    bg: '#FEF3C7',
    border: '#FCD34D',
    iconColor: '#D97706',
    textColor: '#78350F',
    dotColor: '#F59E0B',
  },
};

// Dark mode overrides
const STATUS_META_DARK: Record<
  ConnectionState,
  Partial<typeof STATUS_META[ConnectionState]>
> = {
  connected: {
    bg: '#064E3B',
    border: '#065F46',
    textColor: '#D1FAE5',
  },
  disconnected: {
    bg: '#450A0A',
    border: '#7F1D1D',
    textColor: '#FEE2E2',
  },
  reconnecting: {
    bg: '#451A03',
    border: '#78350F',
    textColor: '#FEF3C7',
  },
};

// Pulsing animated dot
const PulseDot: React.FC<{ color: string }> = ({ color }) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 2,
            duration: 900,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 0,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(opacityAnim, {
            toValue: 0,
            duration: 900,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(opacityAnim, {
            toValue: 1,
            duration: 0,
            useNativeDriver: true,
          }),
        ]),
      ])
    ).start();
  }, []);

  return (
    <View style={styles.dotWrap}>
      {/* Ripple */}
      <Animated.View
        style={[
          styles.dotRipple,
          {
            backgroundColor: color,
            transform: [{ scale: pulseAnim }],
            opacity: opacityAnim,
          },
        ]}
      />
      {/* Core */}
      <View
        style={[
          styles.dotCore,
          { backgroundColor: color },
        ]}
      />
    </View>
  );
};

// Spinning icon for reconnecting
const SpinIcon: React.FC<{
  name: string;
  size: number;
  color: string;
  spinning: boolean;
}> = ({ name, size, color, spinning }) => {
  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!spinning) {
      spinAnim.setValue(0);
      return;
    }
    Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 900,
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
      style={
        spinning ? { transform: [{ rotate }] } : undefined
      }
    >
      <Ionicons name={name as any} size={size} color={color} />
    </Animated.View>
  );
};

const STATUS_BAR_H =
  Platform.OS === 'android'
    ? StatusBar.currentHeight ?? 24
    : 0;

export const NetworkStatus: React.FC = () => {
  const { colors, theme } = useTheme() as any;
  const isDark =
    theme === 'dark' ||
    colors.background?.startsWith('#0') ||
    colors.background?.startsWith('#1');

  const [connState, setConnState] =
    useState<ConnectionState>('connected');
  const [visible, setVisible] = useState(false);

  // Animations
  const translateY = useRef(new Animated.Value(-100)).current;
  const opacity    = useRef(new Animated.Value(0)).current;
  const scale      = useRef(new Animated.Value(0.92)).current;

  // Auto-dismiss timer ref
  const dismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevConnected = useRef(true);

  const slideIn = () => {
    if (dismissTimer.current) {
      clearTimeout(dismissTimer.current);
      dismissTimer.current = null;
    }
    setVisible(true);
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        tension: 65,
        friction: 10,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        tension: 70,
        friction: 9,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const slideOut = (delay = 0) => {
    dismissTimer.current = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -100,
          duration: 320,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 280,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 0.92,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start(() => setVisible(false));
    }, delay);
  };

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      const nowConnected = state.isConnected ?? true;
      const wasConnected = prevConnected.current;

      if (!nowConnected && wasConnected) {
        // Just disconnected
        prevConnected.current = false;
        setConnState('disconnected');
        slideIn();
      } else if (nowConnected && !wasConnected) {
        // Just reconnected
        prevConnected.current = true;
        setConnState('reconnecting');
        slideIn();

        // After short delay show "connected"
        setTimeout(() => {
          setConnState('connected');
          slideOut(2500);
        }, 800);
      }
    });

    return () => {
      unsubscribe();
      if (dismissTimer.current) {
        clearTimeout(dismissTimer.current);
      }
    };
  }, []);

  if (!visible) return null;

  const base = STATUS_META[connState];
  const darkOverride = isDark
    ? STATUS_META_DARK[connState]
    : {};
  const meta = { ...base, ...darkOverride };

  const isReconnecting = connState === 'reconnecting';

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          top: STATUS_BAR_H + (Platform.OS === 'ios' ? 14 : 8),
          opacity,
          transform: [
            { translateY },
            { scale },
          ],
        },
      ]}
      pointerEvents="none"
    >
      <View
        style={[
          styles.card,
          {
            backgroundColor: meta.bg,
            borderColor: meta.border,
          },
        ]}
      >
        {/* Left: animated dot */}
        <PulseDot color={meta.dotColor} />

        {/* Center: icon + text */}
        <View style={styles.centerCol}>
          <View style={styles.labelRow}>
            <SpinIcon
              name={meta.icon}
              size={15}
              color={meta.iconColor}
              spinning={isReconnecting}
            />
            <Text
              style={[
                styles.label,
                { color: meta.textColor },
              ]}
            >
              {meta.label}
            </Text>
          </View>
          <Text
            style={[
              styles.sublabel,
              { color: meta.textColor + 'BB' },
            ]}
          >
            {meta.sublabel}
          </Text>
        </View>

        {/* Right: status icon */}
        <View
          style={[
            styles.statusIconWrap,
            { backgroundColor: meta.border + '55' },
          ]}
        >
          <Ionicons
            name={
              connState === 'connected'
                ? 'checkmark'
                : connState === 'reconnecting'
                ? 'hourglass-outline'
                : 'close'
            }
            size={14}
            color={meta.iconColor}
          />
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 9999,
    // Shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 12,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: 16,
    borderWidth: 1.5,
    gap: spacing.sm,
  },

  // ── Pulse dot ──────────────────────────────
  dotWrap: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotRipple: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  dotCore: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  // ── Center ────────────────────────────────
  centerCol: {
    flex: 1,
    gap: 1,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  label: {
    fontSize: typography.sizes.sm,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  sublabel: {
    fontSize: 11,
    fontWeight: '500',
  },

  // ── Right icon ─────────────────────────────
  statusIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
