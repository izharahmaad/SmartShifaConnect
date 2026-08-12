// src/navigation/DoctorNavigator.tsx
import React, { useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Animated, Platform,
} from 'react-native';
import { createBottomTabNavigator }   from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons }                   from '@expo/vector-icons';
import { useTheme }                   from '../context/ThemeContext';
import { BlurView }                   from 'expo-blur';

// ── Screens ──────────────────────────────────────────────────────────
import { DoctorDashboardScreen }     from '../screens/doctor/DoctorDashboardScreen';
import { AppointmentRequestsScreen } from '../screens/doctor/AppointmentRequestsScreen';
import { ManageScheduleScreen }      from '../screens/doctor/ManageScheduleScreen';
import { PatientHistoryScreen }      from '../screens/doctor/PatientHistoryScreen';
import { EarningsScreen }            from '../screens/doctor/EarningsScreen';
import { DoctorSettingsScreen }      from '../screens/doctor/DoctorSettingsScreen';

// ══════════════════════════════════════════════════════════════════════
// NAVIGATOR INSTANCES
// ══════════════════════════════════════════════════════════════════════
const Tab        = createBottomTabNavigator();
const RootStack  = createNativeStackNavigator(); // ← THE FIX: wraps everything

// ══════════════════════════════════════════════════════════════════════
// TAB DEFINITIONS
// ══════════════════════════════════════════════════════════════════════
const TABS = [
  { name: 'Dashboard', label: 'Dashboard', icon: 'grid-outline',   iconFill: 'grid'   },
  { name: 'Schedule',  label: 'Schedule',  icon: 'time-outline',   iconFill: 'time'   },
  { name: 'Earnings',  label: 'Earnings',  icon: 'wallet-outline', iconFill: 'wallet' },
] as const;

type TabName = typeof TABS[number]['name'];

// ══════════════════════════════════════════════════════════════════════
// TAB ITEM — animated tab button (unchanged from your original)
// ══════════════════════════════════════════════════════════════════════
interface TabItemProps {
  label: string; icon: string; iconFill: string;
  active: boolean; onPress: () => void;
  color: string; colors: any; badge?: number;
}

const TabItem: React.FC<TabItemProps> = ({
  label, icon, iconFill, active, onPress, color, colors, badge,
}) => {
  const scaleA = useRef(new Animated.Value(active ? 1 : 0.85)).current;
  const fadeA  = useRef(new Animated.Value(active ? 1 : 0)).current;
  const slideA = useRef(new Animated.Value(active ? 0 : 6)).current;
  const dotA   = useRef(new Animated.Value(active ? 1 : 0)).current;
  const pressA = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleA, { toValue: active ? 1 : 0.85, tension: 70, friction: 10, useNativeDriver: true }),
      Animated.timing(fadeA,  { toValue: active ? 1 : 0, duration: 180, useNativeDriver: true }),
      Animated.spring(slideA, { toValue: active ? 0 : 6, tension: 70, friction: 10, useNativeDriver: true }),
      Animated.spring(dotA,   { toValue: active ? 1 : 0, tension: 70, friction: 10, useNativeDriver: true }),
    ]).start();
  }, [active]);

  return (
    <Animated.View style={[ti.root, { transform: [{ scale: pressA }] }]}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={() =>
          Animated.spring(pressA, { toValue: 0.88, useNativeDriver: true, speed: 50 }).start()
        }
        onPressOut={() =>
          Animated.spring(pressA, { toValue: 1, useNativeDriver: true, speed: 20 }).start()
        }
        activeOpacity={1}
        style={ti.btn}
      >
        <Animated.View style={[
          ti.pill,
          { backgroundColor: color + '18', opacity: fadeA, transform: [{ scale: scaleA }] },
        ]} />

        <Animated.View style={{ transform: [{ translateY: slideA }] }}>
          <View style={ti.iconWrap}>
            <Ionicons
              name={(active ? iconFill : icon) as any}
              size={22}
              color={active ? color : colors.textTertiary}
            />
            {badge != null && badge > 0 && (
              <View style={ti.badge}>
                <Text style={ti.badgeTxt}>{badge > 9 ? '9+' : badge}</Text>
              </View>
            )}
          </View>
        </Animated.View>

        <Animated.Text
          style={[
            ti.lbl,
            {
              color:      active ? color : colors.textTertiary,
              fontWeight: active ? '700' : '500',
              opacity:    active
                ? fadeA.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] })
                : 1,
            },
          ]}
          numberOfLines={1}
        >
          {label}
        </Animated.Text>

        <Animated.View style={[
          ti.dot,
          { backgroundColor: color, transform: [{ scale: dotA }], opacity: dotA },
        ]} />
      </TouchableOpacity>
    </Animated.View>
  );
};

const ti = StyleSheet.create({
  root:    { flex: 1, alignItems: 'center' },
  btn:     { alignItems: 'center', justifyContent: 'center', paddingTop: 10, paddingBottom: 4, gap: 3, width: '100%' },
  pill:    { position: 'absolute', top: 4, width: 56, height: 42, borderRadius: 21 },
  iconWrap:{ position: 'relative' },
  badge:   { position: 'absolute', top: -5, right: -8, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFF', paddingHorizontal: 2 },
  badgeTxt:{ color: '#FFF', fontSize: 8, fontWeight: '700' },
  lbl:     { fontSize: 11 },
  dot:     { width: 4, height: 4, borderRadius: 2, marginTop: 1 },
});

// ══════════════════════════════════════════════════════════════════════
// CUSTOM TAB BAR (unchanged from your original)
// ══════════════════════════════════════════════════════════════════════
const CustomTabBar: React.FC<{ state: any; navigation: any; colors: any }> = ({
  state, navigation, colors,
}) => {
  const slideUp   = useRef(new Animated.Value(80)).current;
  const isAndroid = Platform.OS === 'android';
  const safeBot   = isAndroid ? 8 : 24;

  useEffect(() => {
    Animated.spring(slideUp, {
      toValue: 0, tension: 55, friction: 10, useNativeDriver: true,
    }).start();
  }, []);

  const TabRows = () => (
    <>
      <View style={[tb.topBorder, { backgroundColor: colors.border }]} />
      <View style={tb.row}>
        {TABS.map((tab, i) => {
          const active = state.index === i;
          return (
            <TabItem
              key={tab.name}
              label={tab.label}
              icon={tab.icon}
              iconFill={tab.iconFill}
              active={active}
              color={colors.primary}
              colors={colors}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: state.routes[i].key,
                  canPreventDefault: true,
                });
                if (!active && !event.defaultPrevented) {
                  navigation.navigate(state.routes[i].name);
                }
              }}
            />
          );
        })}
      </View>
    </>
  );

  return (
    <Animated.View style={[tb.container, { transform: [{ translateY: slideUp }] }]}>
      {!isAndroid ? (
        <BlurView
          intensity={85}
          tint={
            colors.background === '#FFFFFF' || colors.background?.startsWith('#F')
              ? 'light' : 'dark'
          }
          style={[tb.blur, { paddingBottom: safeBot }]}
        >
          <TabRows />
        </BlurView>
      ) : (
        <View style={[tb.androidBar, { backgroundColor: colors.surface, paddingBottom: safeBot }]}>
          <TabRows />
        </View>
      )}
    </Animated.View>
  );
};

const tb = StyleSheet.create({
  container:  { position: 'absolute', bottom: 0, left: 0, right: 0, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.10, shadowRadius: 16, elevation: 20 },
  blur:       { overflow: 'hidden' },
  androidBar: {},
  topBorder:  { height: StyleSheet.hairlineWidth },
  row:        { flexDirection: 'row', paddingTop: 4, paddingHorizontal: 8 },
});

// ══════════════════════════════════════════════════════════════════════
// DOCTOR TABS  (3 flat screens — NO sub-stacks needed)
// ══════════════════════════════════════════════════════════════════════
const DoctorTabs: React.FC = () => {
  const { colors } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false }}
      tabBar={props => <CustomTabBar {...props} colors={colors} />}
    >
      {/* ✅ Each tab is now a single screen — no nested stacks */}
      <Tab.Screen name="Dashboard" component={DoctorDashboardScreen} />
      <Tab.Screen name="Schedule"  component={ManageScheduleScreen}  />
      <Tab.Screen name="Earnings"  component={EarningsScreen}        />
    </Tab.Navigator>
  );
};

// ══════════════════════════════════════════════════════════════════════
// DOCTOR NAVIGATOR — ROOT STACK  ← THE FIX
//
// Shared screens (AppointmentRequests, PatientHistory, DoctorSettings)
// live HERE, above the tabs. Any screen in any tab can reach them with
// a plain navigation.navigate('AppointmentRequests') call.
//
// Navigation tree:
//   RootStack
//   ├── DoctorTabs  (Tab)
//   │    ├── Dashboard  → DoctorDashboardScreen
//   │    ├── Schedule   → ManageScheduleScreen
//   │    └── Earnings   → EarningsScreen
//   ├── AppointmentRequests  ✅ reachable from ANY tab
//   ├── PatientHistory       ✅ reachable from ANY tab
//   └── DoctorSettings       ✅ reachable from ANY tab
// ══════════════════════════════════════════════════════════════════════
export const DoctorNavigator: React.FC = () => (
  <RootStack.Navigator
    screenOptions={{
      headerShown: false,
      animation:   'slide_from_right',
    }}
  >
    {/* Tabs — initial screen, shows the tab bar */}
    <RootStack.Screen
      name="DoctorTabs"
      component={DoctorTabs}
      // Keep the animation clean when returning to tabs
      options={{ animation: 'fade' }}
    />

    {/* ✅ All shared screens — pushed over the tab bar (full screen) */}
    <RootStack.Screen
      name="AppointmentRequests"
      component={AppointmentRequestsScreen}
      options={{ animation: 'slide_from_right' }}
    />
    <RootStack.Screen
      name="PatientHistory"
      component={PatientHistoryScreen}
      options={{ animation: 'slide_from_right' }}
    />
    <RootStack.Screen
      name="DoctorSettings"
      component={DoctorSettingsScreen}
      options={{ animation: 'slide_from_right' }}
    />
  </RootStack.Navigator>
);
