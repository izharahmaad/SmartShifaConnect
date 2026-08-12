// src/components/SearchBar.tsx
import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  Text,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { typography, spacing, borderRadius } from '../theme';

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onClear?: () => void;
  // Focus/blur callbacks
  onFocus?: () => void;
  onBlur?: () => void;
  // Show cancel text button on focus
  showCancel?: boolean;
  onCancel?: () => void;
  // Left icon override
  icon?: string;
  // Accent color override
  accentColor?: string;
  // Filter chip row below bar
  filters?: Array<{ label: string; value: string }>;
  activeFilter?: string;
  onFilterChange?: (value: string) => void;
  // Loading state (debounced search)
  loading?: boolean;
  // Auto focus
  autoFocus?: boolean;
  // Container style
  style?: ViewStyle;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChangeText,
  placeholder = 'Search...',
  onClear,
  onFocus,
  onBlur,
  showCancel = false,
  onCancel,
  icon = 'search',
  accentColor,
  filters,
  activeFilter,
  onFilterChange,
  loading = false,
  autoFocus = false,
  style,
}) => {
  const { colors } = useTheme();
  const accent = accentColor ?? colors.primary;

  const inputRef = useRef<TextInput>(null);
  const [isFocused, setIsFocused] = useState(false);

  // Animations
  const borderAnim   = useRef(new Animated.Value(0)).current;
  const iconColorAnim = useRef(new Animated.Value(0)).current;
  const cancelAnim   = useRef(new Animated.Value(0)).current;
  const clearScale   = useRef(new Animated.Value(0)).current;
  const spinAnim     = useRef(new Animated.Value(0)).current;

  // Focus border + icon color
  useEffect(() => {
    Animated.parallel([
      Animated.timing(borderAnim, {
        toValue: isFocused ? 1 : 0,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
      Animated.timing(iconColorAnim, {
        toValue: isFocused ? 1 : 0,
        duration: 220,
        useNativeDriver: false,
      }),
    ]).start();

    // Cancel button slide
    if (showCancel) {
      Animated.timing(cancelAnim, {
        toValue: isFocused ? 1 : 0,
        duration: 240,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    }
  }, [isFocused]);

  // Clear button pop
  useEffect(() => {
    Animated.spring(clearScale, {
      toValue: value.length > 0 ? 1 : 0,
      tension: 80,
      friction: 6,
      useNativeDriver: true,
    }).start();
  }, [value]);

  // Loading spinner
  useEffect(() => {
    if (loading) {
      Animated.loop(
        Animated.timing(spinAnim, {
          toValue: 1,
          duration: 800,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ).start();
    } else {
      spinAnim.setValue(0);
    }
  }, [loading]);

  const handleFocus = () => {
    setIsFocused(true);
    onFocus?.();
  };

  const handleBlur = () => {
    setIsFocused(false);
    onBlur?.();
  };

  const handleClear = () => {
    onChangeText('');
    onClear?.();
    inputRef.current?.focus();
  };

  const handleCancel = () => {
    setIsFocused(false);
    onChangeText('');
    inputRef.current?.blur();
    onCancel?.();
  };

  // Interpolated border color
  const borderColor = borderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.border ?? '#E2E8F0', accent],
  });

  const borderWidth = borderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1.5, 2],
  });

  const bgColor = borderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [
      colors.surface ?? '#F8FAFC',
      accent + '08',
    ],
  });

  const spinRotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={[styles.wrapper, style]}>
      {/* Main bar row */}
      <View style={styles.barRow}>
        <Animated.View
          style={[
            styles.container,
            {
              backgroundColor: bgColor,
              borderColor,
              borderWidth,
            },
          ]}
        >
          {/* Left icon or spinner */}
          <View style={styles.leftSlot}>
            {loading ? (
              <Animated.View
                style={{
                  transform: [{ rotate: spinRotate }],
                }}
              >
                <Ionicons
                  name="reload-outline"
                  size={19}
                  color={accent}
                />
              </Animated.View>
            ) : (
              <Animated.View>
                <Ionicons
                  name={icon as any}
                  size={19}
                  color={
                    isFocused
                      ? accent
                      : colors.textTertiary
                  }
                />
              </Animated.View>
            )}
          </View>

          {/* Input */}
          <TextInput
            ref={inputRef}
            style={[
              styles.input,
              { color: colors.text },
            ]}
            placeholder={placeholder}
            placeholderTextColor={colors.textTertiary}
            value={value}
            onChangeText={onChangeText}
            onFocus={handleFocus}
            onBlur={handleBlur}
            autoFocus={autoFocus}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="never"
          />

          {/* Clear button */}
          <Animated.View
            style={{
              transform: [{ scale: clearScale }],
              opacity: clearScale,
            }}
          >
            <TouchableOpacity
              onPress={handleClear}
              activeOpacity={0.7}
              style={[
                styles.clearBtn,
                { backgroundColor: colors.textTertiary + '18' },
              ]}
            >
              <Ionicons
                name="close"
                size={13}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>

        {/* Cancel button */}
        {showCancel && (
          <Animated.View
            style={[
              styles.cancelSlot,
              {
                opacity: cancelAnim,
                transform: [
                  {
                    translateX: cancelAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [20, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <TouchableOpacity
              onPress={handleCancel}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.cancelTxt,
                  { color: accent },
                ]}
              >
                Cancel
              </Text>
            </TouchableOpacity>
          </Animated.View>
        )}
      </View>

      {/* Filter chips */}
      {filters && filters.length > 0 && (
        <Animated.View
          style={[
            styles.filtersRow,
            {
              opacity: borderAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 1],
              }),
            },
          ]}
        >
          {filters.map(f => {
            const isActive = activeFilter === f.value;
            return (
              <TouchableOpacity
                key={f.value}
                onPress={() => onFilterChange?.(f.value)}
                activeOpacity={0.8}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: isActive
                      ? accent
                      : colors.surface,
                    borderColor: isActive
                      ? accent
                      : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterTxt,
                    {
                      color: isActive
                        ? '#FFF'
                        : colors.textSecondary,
                      fontWeight: isActive
                        ? '700'
                        : '500',
                    },
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
  },

  // ── Bar row ────────────────────────────────
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  container: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    height: 50,
    gap: spacing.sm,
    overflow: 'hidden',
  },

  // ── Left icon ─────────────────────────────
  leftSlot: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Input ─────────────────────────────────
  input: {
    flex: 1,
    fontSize: typography.sizes.md,
    fontWeight: '500',
    paddingVertical: 0,
    height: '100%',
  },

  // ── Clear button ──────────────────────────
  clearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Cancel ────────────────────────────────
  cancelSlot: {
    paddingHorizontal: spacing.xs,
  },
  cancelTxt: {
    fontSize: typography.sizes.md,
    fontWeight: '600',
  },

  // ── Filter chips ──────────────────────────
  filtersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  filterTxt: {
    fontSize: typography.sizes.sm,
  },
});
