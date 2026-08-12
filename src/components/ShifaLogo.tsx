// src/components/ShifaLogo.tsx
import React, { useRef, useEffect } from 'react';
import { View, Image, StyleSheet, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

type Props = {
  size?:         'sm' | 'md' | 'lg' | 'xl';
  ringVisible?:  boolean;
  primaryColor?: string;
  pulse?:        boolean;
};

const SIZES = {
  sm: { outer: 56,  ring: 48,  inner: 42,  img: 38  },
  md: { outer: 80,  ring: 68,  inner: 62,  img: 58  },
  lg: { outer: 110, ring: 96,  inner: 88,  img: 160 },
  xl: { outer: 140, ring: 124, inner: 116, img: 110 },
};

// ✅ Light warm peach-gold — unique, warm, matches gold Arabic text in logo
const LOGO_BG = '#ffffff';

export const ShifaLogo: React.FC<Props> = ({
  size         = 'lg',
  ringVisible  = true,
  primaryColor = '#6366F1',
  pulse        = false,
}) => {
  const s         = SIZES[size];
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!pulse) return;
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.06, duration: 2200, useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1, duration: 2200, useNativeDriver: true,
        }),
      ])
    ).start();
  }, [pulse]);

  return (
    <View style={{
      width: s.outer, height: s.outer,
      alignItems: 'center', justifyContent: 'center',
    }}>

      {/* ── Outer pulse ring ── */}
      {ringVisible && (
        <Animated.View style={[
          SL.pulseRing,
          {
            width:        s.outer,
            height:       s.outer,
            borderRadius: s.outer / 2,
            borderColor:  primaryColor + '30',
            transform:    [{ scale: pulseAnim }],
          },
        ]} />
      )}

      {/* ── Gradient border ring ── */}
      {ringVisible ? (
        <LinearGradient
          colors={[primaryColor + 'FF', primaryColor + '88', primaryColor + '33']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            width:          s.ring,
            height:         s.ring,
            borderRadius:   s.ring / 2,
            alignItems:     'center',
            justifyContent: 'center',
            padding:        4,
            shadowColor:    primaryColor,
            shadowOffset:   { width: 0, height: 12 },
            shadowOpacity:  0.5,
            shadowRadius:   20,
            elevation:      18,
          }}
        >
          {/* ✅ Light peach-gold inner circle */}
          <View
            style={{
              width:           s.inner,
              height:          s.inner,
              borderRadius:    s.inner / 2,
              backgroundColor: LOGO_BG,
              alignItems:      'center',
              justifyContent:  'center',
              overflow:        'hidden',
            }}
          >
            <Image
              source={require('../assets/images/logo.png')}
              style={{ width: s.img, height: s.img }}
              resizeMode="contain"
            />
          </View>
        </LinearGradient>
      ) : (
        <Image
          source={require('../assets/images/logo.png')}
          style={{ width: s.img, height: s.img }}
          resizeMode="contain"
        />
      )}
    </View>
  );
};

const SL = StyleSheet.create({
  pulseRing: {
    position:    'absolute',
    borderWidth: 1.5,
  },
});
