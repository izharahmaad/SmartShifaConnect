// src/components/Toast.tsx
import React, {
  createContext,
  useContext,
  useRef,
  useState,
  useCallback,
  useEffect,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  TouchableOpacity,
  Platform,
  StatusBar,
  Dimensions,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { typography, spacing } from '../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ── Types ──────────────────────────────────────────
type ToastType =
  | 'success'
  | 'error'
  | 'warning'
  | 'info'
  | 'loading'
  | 'custom';

type ToastPosition = 'top' | 'bottom';

interface ToastConfig {
  id?: string;
  type?: ToastType;
  title: string;
  subtitle?: string;
  duration?: number;       // ms — 0 = sticky
  position?: ToastPosition;
  icon?: string;           // custom icon override
  action?: {
    label: string;
    onPress: () => void;
  };
  onDismiss?: () => void;
}

interface ToastItem extends ToastConfig {
  id: string;
}

interface ToastContextValue {
  show: (config: ToastConfig) => string;
  hide: (id: string) => void;
  hideAll: () => void;
  // Convenience shortcuts
  success: (title: string, subtitle?: string) => string;
  error:   (title: string, subtitle?: string) => string;
  warning: (title: string, subtitle?: string) => string;
  info:    (title: string, subtitle?: string) => string;
  loading: (title: string, subtitle?: string) => string;
}

// ── Status meta ────────────────────────────────────
const TOAST_META: Record<
  ToastType,
  { color: string; bg: string; border: string; icon: string }
> = {
  success: {
    color: '#059669',
    bg: '#ECFDF5',
    border: '#6EE7B7',
    icon: 'checkmark-circle',
  },
  error: {
    color: '#DC2626',
    bg: '#FEF2F2',
    border: '#FCA5A5',
    icon: 'close-circle',
  },
  warning: {
    color: '#D97706',
    bg: '#FFFBEB',
    border: '#FCD34D',
    icon: 'warning',
  },
  info: {
    color: '#2563EB',
    bg: '#EFF6FF',
    border: '#93C5FD',
    icon: 'information-circle',
  },
  loading: {
    color: '#7C3AED',
    bg: '#F5F3FF',
    border: '#C4B5FD',
    icon: 'reload-outline',
  },
  custom: {
    color: '#6366F1',
    bg: '#EEF2FF',
    border: '#A5B4FC',
    icon: 'notifications-outline',
  },
};

// Dark mode overrides
const TOAST_META_DARK: Record<
  ToastType,
  { bg: string; border: string }
> = {
  success: { bg: '#022C22', border: '#065F46' },
  error:   { bg: '#450A0A', border: '#7F1D1D' },
  warning: { bg: '#451A03', border: '#78350F' },
  info:    { bg: '#0C1A3A', border: '#1E3A8A' },
  loading: { bg: '#2E1065', border: '#4C1D95' },
  custom:  { bg: '#1E1B4B', border: '#3730A3' },
};

const STATUS_BAR_H =
  Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 50;

// ── Progress bar ───────────────────────────────────
const ToastProgress: React.FC<{
  duration: number;
  color: string;
  onComplete: () => void;
}> = ({ duration, color, onComplete }) => {
  const widthAnim = useRef(new Animated.Value(100)).current;

  useEffect(() => {
    Animated.timing(widthAnim, {
      toValue: 0,
      duration,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) onComplete();
    });
  }, []);

  return (
    <View style={progressStyles.bg}>
      <Animated.View
        style={[
          progressStyles.fill,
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

const progressStyles = StyleSheet.create({
  bg: {
    height: 3,
    backgroundColor: 'rgba(0,0,0,0.06)',
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  fill: {
    height: 3,
    borderRadius: 2,
  },
});

// ── Spinning icon ──────────────────────────────────
const SpinningIcon: React.FC<{
  name: string;
  size: number;
  color: string;
  spinning: boolean;
}> = ({ name, size, color, spinning }) => {
  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!spinning) return;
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
      style={spinning ? { transform: [{ rotate }] } : undefined}
    >
      <Ionicons name={name as any} size={size} color={color} />
    </Animated.View>
  );
};

// ── Single toast item ──────────────────────────────
const ToastItem: React.FC<{
  item: ToastItem;
  onHide: (id: string) => void;
  index: number;
  isDark: boolean;
}> = ({ item, onHide, index, isDark }) => {
  const type = item.type ?? 'info';
  const base = TOAST_META[type];
  const dark = TOAST_META_DARK[type];

  const bg     = isDark ? dark.bg     : base.bg;
  const border = isDark ? dark.border : base.border;
  const icon   = item.icon ?? base.icon;

  // Animations
  const translateY = useRef(
    new Animated.Value(item.position === 'bottom' ? 80 : -80)
  ).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale   = useRef(new Animated.Value(0.88)).current;

  useEffect(() => {
    // Slide in
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        tension: 65,
        friction: 10,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 260,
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
  }, []);

  const dismiss = useCallback(() => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: item.position === 'bottom' ? 100 : -100,
        duration: 280,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 0.9,
        duration: 260,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onHide(item.id);
      item.onDismiss?.();
    });
  }, [item.id]);

  return (
    <Animated.View
      style={[
        styles.toastWrapper,
        {
          opacity,
          transform: [{ translateY }, { scale }],
          marginBottom: index > 0 ? spacing.sm : 0,
        },
      ]}
    >
      <View
        style={[
          styles.toast,
          {
            backgroundColor: bg,
            borderColor: border,
          },
        ]}
      >
        {/* Left accent strip */}
        <View
          style={[
            styles.accentStrip,
            { backgroundColor: base.color },
          ]}
        />

        {/* Icon */}
        <View
          style={[
            styles.iconWrap,
            { backgroundColor: base.color + '18' },
          ]}
        >
          <SpinningIcon
            name={icon}
            size={20}
            color={base.color}
            spinning={type === 'loading'}
          />
        </View>

        {/* Text */}
        <View style={styles.textCol}>
          <Text
            style={[
              styles.title,
              { color: isDark ? '#F1F5F9' : '#0F172A' },
            ]}
            numberOfLines={2}
          >
            {item.title}
          </Text>
          {item.subtitle && (
            <Text
              style={[
                styles.subtitle,
                {
                  color: isDark
                    ? 'rgba(241,245,249,0.65)'
                    : '#64748B',
                },
              ]}
              numberOfLines={2}
            >
              {item.subtitle}
            </Text>
          )}

          {/* Action button */}
          {item.action && (
            <TouchableOpacity
              onPress={() => {
                item.action!.onPress();
                dismiss();
              }}
              activeOpacity={0.7}
              style={[
                styles.actionBtn,
                { borderColor: base.color + '55' },
              ]}
            >
              <Text
                style={[
                  styles.actionTxt,
                  { color: base.color },
                ]}
              >
                {item.action.label}
              </Text>
            </TouchableOpacity>
          )}

          {/* Progress bar */}
          {(item.duration ?? 3500) > 0 && type !== 'loading' && (
            <ToastProgress
              duration={item.duration ?? 3500}
              color={base.color}
              onComplete={dismiss}
            />
          )}
        </View>

        {/* Close button */}
        <TouchableOpacity
          onPress={dismiss}
          activeOpacity={0.7}
          style={styles.closeBtn}
        >
          <Ionicons
            name="close"
            size={15}
            color={isDark ? 'rgba(241,245,249,0.5)' : '#94A3B8'}
          />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

// ── Context ────────────────────────────────────────
const ToastContext = createContext<ToastContextValue | null>(null);

// ── Provider ───────────────────────────────────────
export const ToastProvider: React.FC<{
  children: React.ReactNode;
  maxToasts?: number;
}> = ({ children, maxToasts = 3 }) => {
  const { colors, theme } = useTheme() as any;
  const isDark =
    theme === 'dark' ||
    (colors.background as string)?.startsWith('#0') ||
    (colors.background as string)?.startsWith('#1');

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const hide = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const hideAll = useCallback(() => setToasts([]), []);

  const show = useCallback(
    (config: ToastConfig): string => {
      const id =
        config.id ??
        `toast_${Date.now()}_${++counter.current}`;
      const item: ToastItem = {
        type: 'info',
        position: 'top',
        duration: 3500,
        ...config,
        id,
      };
      setToasts(prev => {
        const next = [item, ...prev];
        return next.slice(0, maxToasts);
      });
      return id;
    },
    [maxToasts]
  );

  // Convenience shortcuts
  const success = (title: string, subtitle?: string) =>
    show({ type: 'success', title, subtitle });
  const error = (title: string, subtitle?: string) =>
    show({ type: 'error', title, subtitle });
  const warning = (title: string, subtitle?: string) =>
    show({ type: 'warning', title, subtitle });
  const info = (title: string, subtitle?: string) =>
    show({ type: 'info', title, subtitle });
  const loading = (title: string, subtitle?: string) =>
    show({ type: 'loading', title, subtitle, duration: 0 });

  const topToasts    = toasts.filter(t => t.position !== 'bottom');
  const bottomToasts = toasts.filter(t => t.position === 'bottom');

  return (
    <ToastContext.Provider
      value={{ show, hide, hideAll, success, error, warning, info, loading }}
    >
      {children}

      {/* Top toasts */}
      {topToasts.length > 0 && (
        <View
          style={[
            styles.container,
            { top: STATUS_BAR_H + (Platform.OS === 'ios' ? 4 : 8) },
          ]}
          pointerEvents="box-none"
        >
          {topToasts.map((t, i) => (
            <ToastItem
              key={t.id}
              item={t}
              onHide={hide}
              index={i}
              isDark={isDark}
            />
          ))}
        </View>
      )}

      {/* Bottom toasts */}
      {bottomToasts.length > 0 && (
        <View
          style={[styles.container, { bottom: 32 }]}
          pointerEvents="box-none"
        >
          {bottomToasts.map((t, i) => (
            <ToastItem
              key={t.id}
              item={t}
              onHide={hide}
              index={i}
              isDark={isDark}
            />
          ))}
        </View>
      )}
    </ToastContext.Provider>
  );
};

// ── Hook ───────────────────────────────────────────
export const useToast = (): ToastContextValue => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
};

// ── Styles ─────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    zIndex: 99999,
  },
  toastWrapper: {
    width: '100%',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 16,
    borderWidth: 1.5,
    overflow: 'hidden',
    // Shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 12,
    paddingVertical: spacing.sm,
    paddingRight: spacing.sm,
    gap: spacing.sm,
  },

  // ── Accent strip ─────────────────────────
  accentStrip: {
    width: 4,
    alignSelf: 'stretch',
    borderRadius: 2,
    marginVertical: 4,
    marginLeft: 4,
  },

  // ── Icon ─────────────────────────────────
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },

  // ── Text ─────────────────────────────────
  textCol: {
    flex: 1,
    paddingTop: 2,
    gap: 2,
  },
  title: {
    fontSize: typography.sizes.sm,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  subtitle: {
    fontSize: typography.sizes.xs ?? 11,
    fontWeight: '500',
    lineHeight: 16,
  },

  // ── Action ───────────────────────────────
  actionBtn: {
    alignSelf: 'flex-start',
    marginTop: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  actionTxt: {
    fontSize: 11,
    fontWeight: '700',
  },

  // ── Close ────────────────────────────────
  closeBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    backgroundColor: 'rgba(0,0,0,0.05)',
    flexShrink: 0,
  },
});
