import React, { useEffect, useRef } from 'react';
import {
  View, Image, Text, StyleSheet,
  Animated, Dimensions, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme }       from '../context/ThemeContext';

const { height: SH } = Dimensions.get('window');
const IS_IOS = Platform.OS === 'ios';

export const SplashScreen: React.FC = () => {
  const { colors } = useTheme() as any;

  const scaleAnim   = useRef(new Animated.Value(0.7)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const taglineAnim = useRef(new Animated.Value(0)).current;
  const taglineY    = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.sequence([
      // Step 1 — logo pops in
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1, tension: 60, friction: 10, useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1, duration: 500, useNativeDriver: true,
        }),
      ]),
      // Step 2 — tagline fades up
      Animated.parallel([
        Animated.timing(taglineAnim, {
          toValue: 1, duration: 500, delay: 200, useNativeDriver: true,
        }),
        Animated.spring(taglineY, {
          toValue: 0, tension: 60, friction: 12, useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, []);

  return (
    <LinearGradient
      colors={['#0D0D1A', '#1A1040', '#0D1F3C']}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      style={S.container}
    >

      {/* ── Ambient orbs — same as login ── */}
      <View style={[S.bloom,   { backgroundColor: colors.primary + '44' }]} pointerEvents="none" />
      <View style={[S.bloomBL, { backgroundColor: '#06B6D430'            }]} pointerEvents="none" />

      {/* ── Logo ── */}
      <Animated.View style={[S.logoWrap, {
        opacity:   opacityAnim,
        transform: [{ scale: scaleAnim }],
      }]}>
        <Image
          source={require('../assets/images/logo.png')}
          style={S.logo}
          resizeMode="contain"
        />
      </Animated.View>

      {/* ── Tagline ── */}
      <Animated.View style={[S.taglineWrap, {
        opacity:   taglineAnim,
        transform: [{ translateY: taglineY }],
      }]}>
        <Text style={S.tagline}>Smart Healing, Connected Care</Text>
      </Animated.View>

    </LinearGradient>
  );
};

const S = StyleSheet.create({
  container: {
    flex: 1,
    alignItems:     'center',
    justifyContent: 'center',
  },

  // ── Ambient orbs ──────────────────────────────────────────────
  bloom: {
    position: 'absolute',
    width: 380, height: 380, borderRadius: 190,
    top: -140, right: -120, opacity: 0.5,
  },
  bloomBL: {
    position: 'absolute',
    width: 280, height: 280, borderRadius: 140,
    bottom: SH * 0.12, left: -100, opacity: 0.3,
  },

  // ── Logo — large, centered, original form ─────────────────────
  logoWrap: {
    alignItems:     'center',
    justifyContent: 'center',
    marginBottom:   0,
  },
  logo: {
    width:  260,  // ✅ large & clearly visible
    height: 260,  // ✅ square so logo proportions stay perfect
  },

  // ── Tagline ───────────────────────────────────────────────────
  taglineWrap: {
    position: 'absolute',
    bottom:   IS_IOS ? 90 : 70,
    alignItems: 'center',
  },
  tagline: {
    color:         'rgba(255,255,255,0.5)',
    fontSize:      14,
    fontWeight:    '500',
    letterSpacing: 0.5,
  },
});
