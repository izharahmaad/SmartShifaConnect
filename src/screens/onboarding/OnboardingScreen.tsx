// src/screens/onboarding/OnboardingScreen.tsx
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, Dimensions,
  TouchableOpacity, Animated, StatusBar, Platform,
} from 'react-native';
import AsyncStorage       from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons }       from '@expo/vector-icons';
import { useTheme }       from '../../context/ThemeContext';

const { width: W, height: H } = Dimensions.get('window');
const IS_IOS = Platform.OS === 'ios';

type Slide = {
  id:          string;
  tag:         string;
  title:       string;
  highlight:   string;
  description: string;
  icon:        React.ComponentProps<typeof Ionicons>['name'];
  gradient:    [string, string];
  features:    string[];
};

const SLIDES: Slide[] = [
  {
    id: '1', tag: 'Welcome',
    title: 'Your Health,', highlight: 'Our Priority',
    description: 'ShifaConnect brings doctors and patients together on one powerful platform — anytime, anywhere.',
    icon: 'heart', gradient: ['#6366F1', '#8B5CF6'],
    features: ['Instant consultations', 'Health records', '24/7 support'],
  },
  {
    id: '2', tag: 'Appointments',
    title: 'Book Doctors', highlight: 'In Seconds',
    description: 'Browse verified specialists, check real-time availability, and book appointments without the wait.',
    icon: 'calendar', gradient: ['#0EA5E9', '#06B6D4'],
    features: ['Real-time slots', 'Verified doctors', 'Instant confirmation'],
  },
  {
    id: '3', tag: 'Records',
    title: 'Your Medical', highlight: 'History Safe',
    description: 'All your prescriptions, lab results, and visit notes stored securely and accessible whenever you need them.',
    icon: 'document-text', gradient: ['#10B981', '#059669'],
    features: ['Encrypted storage', 'Easy sharing', 'Full history'],
  },
  {
    id: '4', tag: 'Security',
    title: 'Privacy You', highlight: 'Can Trust',
    description: 'Bank-level encryption, role-based access, and PMDC-verified doctors — your data is always protected.',
    icon: 'shield-checkmark', gradient: ['#F59E0B', '#EF4444'],
    features: ['End-to-end encrypted', 'PMDC verified', 'HIPAA compliant'],
  },
];

const PILL_POSITIONS: Array<{
  top?: number; bottom?: number; left?: number; right?: number;
}> = [
  { top:    -14, right: -18 },
  { bottom:  10, right: -22 },
  { bottom: -14, left:  -14 },
];

const SlideItem: React.FC<{
  item: Slide; index: number; scrollX: Animated.Value; colors: any;
}> = ({ item, index, scrollX }) => {
  const inputRange = [(index - 1) * W, index * W, (index + 1) * W];
  const iconScale   = scrollX.interpolate({ inputRange, outputRange: [0.7, 1, 0.7], extrapolate: 'clamp' });
  const iconOpacity = scrollX.interpolate({ inputRange, outputRange: [0, 1, 0],     extrapolate: 'clamp' });
  const textY       = scrollX.interpolate({ inputRange, outputRange: [40, 0, -40],  extrapolate: 'clamp' });
  const textOpacity = scrollX.interpolate({ inputRange, outputRange: [0, 1, 0],     extrapolate: 'clamp' });

  return (
    <View style={SI.root}>
      <Animated.View style={[SI.iconWrap, { transform: [{ scale: iconScale }], opacity: iconOpacity }]}>
        <View style={[SI.outerRing, { borderColor: item.gradient[0] + '30' }]} />
        <View style={[SI.midRing,   { borderColor: item.gradient[0] + '50' }]} />
        <LinearGradient colors={item.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={SI.iconCircle}>
          <Ionicons name={item.icon} size={52} color="#FFF" />
        </LinearGradient>
        {item.features.map((feat, i) => (
          <View key={i} style={[SI.featurePill, PILL_POSITIONS[i]]}>
            <View style={[SI.pillDot, { backgroundColor: item.gradient[0] }]} />
            <Text style={SI.pillTxt}>{feat}</Text>
          </View>
        ))}
      </Animated.View>

      <Animated.View style={[SI.textBlock, { opacity: textOpacity, transform: [{ translateY: textY }] }]}>
        <View style={[SI.tagPill, { backgroundColor: item.gradient[0] + '22', borderColor: item.gradient[0] + '44' }]}>
          <Text style={[SI.tagTxt, { color: item.gradient[0] }]}>{item.tag}</Text>
        </View>
        <Text style={SI.title}>{item.title}</Text>
        <LinearGradient colors={item.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={SI.highlightWrap}>
          <Text style={SI.highlight}>{item.highlight}</Text>
        </LinearGradient>
        <Text style={SI.desc}>{item.description}</Text>
      </Animated.View>
    </View>
  );
};

const SI = StyleSheet.create({
  root:      { width: W, alignItems: 'center', paddingTop: IS_IOS ? H * 0.12 : H * 0.1, paddingHorizontal: 28 },
  iconWrap:  { width: 180, height: 180, alignItems: 'center', justifyContent: 'center', marginBottom: 44 },
  outerRing: { position: 'absolute', width: 180, height: 180, borderRadius: 90,  borderWidth: 1.5 },
  midRing:   { position: 'absolute', width: 148, height: 148, borderRadius: 74,  borderWidth: 1.5 },
  iconCircle: {
    width: 116, height: 116, borderRadius: 58,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.4, shadowRadius: 28, elevation: 20,
  },
  featurePill: {
    position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)', borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  pillDot:       { width: 6, height: 6, borderRadius: 3 },
  pillTxt:       { color: '#FFF', fontSize: 10, fontWeight: '700' },
  textBlock:     { alignItems: 'center', width: '100%' },
  tagPill:       { borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 5, marginBottom: 18 },
  tagTxt:        { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title:         { color: '#FFF', fontSize: 34, fontWeight: '800', letterSpacing: -0.8, textAlign: 'center', lineHeight: 40 },
  highlightWrap: { borderRadius: 6, paddingHorizontal: 4, marginBottom: 18 },
  highlight:     { color: '#FFF', fontSize: 34, fontWeight: '800', letterSpacing: -0.8, textAlign: 'center', lineHeight: 42 },
  desc:          { color: 'rgba(255,255,255,0.55)', fontSize: 15, fontWeight: '500', textAlign: 'center', lineHeight: 24, paddingHorizontal: 8 },
});

const ProgressDots: React.FC<{ count: number; scrollX: Animated.Value; slides: Slide[] }> = ({ count, scrollX, slides }) => (
  <View style={PD.row}>
    {Array.from({ length: count }).map((_, i) => {
      const inputRange = [(i - 1) * W, i * W, (i + 1) * W];
      const dotW    = scrollX.interpolate({ inputRange, outputRange: [8, 28, 8],    extrapolate: 'clamp' });
      const opacity = scrollX.interpolate({ inputRange, outputRange: [0.3, 1, 0.3], extrapolate: 'clamp' });
      return (
        <Animated.View key={i} style={[PD.dot, { width: dotW, opacity, backgroundColor: slides[i].gradient[0] }]} />
      );
    })}
  </View>
);

const PD = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { height: 8, borderRadius: 4 },
});

export const OnboardingScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors }    = useTheme() as any;
  const [idx, setIdx] = useState(0);
  const flatRef       = useRef<FlatList>(null);
  const scrollX       = useRef(new Animated.Value(0)).current;
  const btnScale      = useRef(new Animated.Value(1)).current;
  const headerFade    = useRef(new Animated.Value(0)).current;
  const headerY       = useRef(new Animated.Value(-16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(headerFade, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(headerY,    { toValue: 0, tension: 60, friction: 12, useNativeDriver: true }),
    ]).start();
  }, []);

  const handleNext = useCallback(async () => {
    if (idx < SLIDES.length - 1) {
      flatRef.current?.scrollToIndex({ index: idx + 1, animated: true });
    } else {
      await AsyncStorage.setItem('onboardingComplete', 'true');
      navigation.replace('Auth');
    }
  }, [idx, navigation]);

  const handleSkip = useCallback(async () => {
    await AsyncStorage.setItem('onboardingComplete', 'true');
    navigation.replace('Auth');
  }, [navigation]);

  const currentSlide = SLIDES[idx];

  return (
    <View style={S.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <LinearGradient
        colors={['#0D0D1A', '#1A1040', '#0D1F3C']}
        start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFillObject}
      />
      <Animated.View style={[S.bloom, { backgroundColor: currentSlide.gradient[0] + '44' }]} pointerEvents="none" />
      <View style={[S.bloomBL, { backgroundColor: '#06B6D430' }]} pointerEvents="none" />

      {/* ══ HEADER ══ */}
      <Animated.View style={[S.headerRow, { opacity: headerFade, transform: [{ translateY: headerY }] }]}>

        {/* ✅ ShifaConnect — 100% copy of Skip style, same colour, same blur, same everything */}
        <View style={S.pill}>
          <Text style={S.pillTxt}>ShifaConnect</Text>
        </View>

        {/* ✅ Skip — same S.pill, same S.pillTxt */}
        <TouchableOpacity onPress={handleSkip} style={S.pill}>
          <Text style={S.pillTxt}>Skip</Text>
          <Ionicons name="chevron-forward" size={13} color="rgba(255,255,255,0.55)" />
        </TouchableOpacity>

      </Animated.View>

      <FlatList
        ref={flatRef}
        data={SLIDES}
        keyExtractor={s => s.id}
        horizontal pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false },
        )}
        onMomentumScrollEnd={e => setIdx(Math.round(e.nativeEvent.contentOffset.x / W))}
        renderItem={({ item, index }) => (
          <SlideItem item={item} index={index} scrollX={scrollX} colors={colors} />
        )}
      />

      <View style={S.footer}>
        <View style={S.dotsRow}>
          <ProgressDots count={SLIDES.length} scrollX={scrollX} slides={SLIDES} />
          <Text style={S.counter}>
            <Text style={{ color: currentSlide.gradient[0], fontWeight: '800' }}>{idx + 1}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.3)' }}>/{SLIDES.length}</Text>
          </Text>
        </View>

        <Animated.View style={[S.btnWrap, { shadowColor: currentSlide.gradient[0], transform: [{ scale: btnScale }] }]}>
          <TouchableOpacity
            onPress={handleNext} activeOpacity={0.88}
            onPressIn={() =>  Animated.spring(btnScale, { toValue: 0.97, useNativeDriver: true, speed: 60 }).start()}
            onPressOut={() => Animated.spring(btnScale, { toValue: 1,    useNativeDriver: true, speed: 22 }).start()}
          >
            <LinearGradient colors={currentSlide.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.btn}>
              <View style={S.btnRow}>
                <Text style={S.btnTxt}>{idx === SLIDES.length - 1 ? 'Get Started' : 'Next'}</Text>
                <View style={S.btnArrow}>
                  <Ionicons name={idx === SLIDES.length - 1 ? 'checkmark' : 'arrow-forward'} size={15} color="#FFF" />
                </View>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>

        <View style={S.signinRow}>
          <Text style={S.signinTxt}>Already have an account?</Text>
          <TouchableOpacity onPress={() => navigation.replace('Auth')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={[S.signinLink, { color: currentSlide.gradient[0] }]}>{' '}Sign In →</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const S = StyleSheet.create({
  root: { flex: 1 },

  bloom:   { position: 'absolute', width: 420, height: 420, borderRadius: 210, top: -160, right: -140, opacity: 0.5 },
  bloomBL: { position: 'absolute', width: 300, height: 300, borderRadius: 150, bottom: H * 0.15, left: -110, opacity: 0.3 },

  headerRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: IS_IOS ? 58 : 40,
    marginBottom: 4,
  },

  // ✅ ONE pill style — ShifaConnect & Skip share EXACT same style
  pill: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             3,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth:     1,
    borderColor:     'rgba(255,255,255,0.15)',
    borderRadius:    20,
    paddingHorizontal: 14,
    paddingVertical:    7,
  },

  // ✅ ONE text style — ShifaConnect & Skip share EXACT same style
  pillTxt: {
    color:      'rgba(255,255,255,0.55)', // ✅ same faded white as Skip
    fontSize:   13,
    fontWeight: '600',
  },

  footer:  { paddingHorizontal: 24, paddingBottom: IS_IOS ? 44 : 28, gap: 16 },
  dotsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  counter: { fontSize: 13 },

  btnWrap: { borderRadius: 28, shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.45, shadowRadius: 22, elevation: 12 },
  btn:     { height: 58, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  btnRow:  { flexDirection: 'row', alignItems: 'center', gap: 12 },
  btnTxt:  { color: '#FFF', fontSize: 17, fontWeight: '800', letterSpacing: 0.2 },
  btnArrow: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center', justifyContent: 'center',
  },

  signinRow:  { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  signinTxt:  { color: 'rgba(255,255,255,0.4)', fontSize: 13 },
  signinLink: { fontSize: 13, fontWeight: '800' },
});
