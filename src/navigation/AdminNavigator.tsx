// src/navigation/AdminNavigator.tsx
import React, { useState, useEffect } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

// Import notification service functions individually
import { 
  subscribeToUnreadCount,
  subscribeToNotifications,
} from '../services/notifications';

import { AdminDashboardScreen }     from '../screens/admin/AdminDashboardScreen';
import { ManageUsersScreen }        from '../screens/admin/ManageUsersScreen';
import { AllAppointmentsScreen }    from '../screens/admin/AllAppointmentsScreen';
import { AnalyticsScreen }          from '../screens/admin/AnalyticsScreen';
import { AdminSettingsScreen }      from '../screens/admin/AdminSettingsScreen';
import { ManageDoctorsScreen }      from '../screens/admin/ManageDoctorsScreen';
import { AdminNotificationsScreen } from '../screens/admin/AdminNotificationsScreen';

const Tab   = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// ─────────────────────────────────────────────────────────
// DASHBOARD STACK
// ─────────────────────────────────────────────────────────
const AdminStack: React.FC = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="AdminDashboardMain" component={AdminDashboardScreen} />
    <Stack.Screen name="ManageUsers"        component={ManageUsersScreen} />
    <Stack.Screen name="ManageDoctors"      component={ManageDoctorsScreen} />
    <Stack.Screen name="AllAppointments"    component={AllAppointmentsScreen} />
    <Stack.Screen name="Analytics"          component={AnalyticsScreen} />
    <Stack.Screen name="AdminSettings"      component={AdminSettingsScreen} />
    <Stack.Screen name="Notifications"      component={AdminNotificationsScreen} />
  </Stack.Navigator>
);

// ─────────────────────────────────────────────────────────
// USERS STACK
// ─────────────────────────────────────────────────────────
const UsersStack: React.FC = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="ManageUsersMain" component={ManageUsersScreen} />
    <Stack.Screen name="ManageDoctors"   component={ManageDoctorsScreen} />
    <Stack.Screen name="AdminSettings"   component={AdminSettingsScreen} />
    <Stack.Screen name="Notifications"   component={AdminNotificationsScreen} />
  </Stack.Navigator>
);

// ─────────────────────────────────────────────────────────
// APPOINTMENTS STACK
// ─────────────────────────────────────────────────────────
const AppointmentsStack: React.FC = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="AllAppointmentsMain" component={AllAppointmentsScreen} />
    <Stack.Screen name="AdminSettings"       component={AdminSettingsScreen} />
    <Stack.Screen name="Notifications"       component={AdminNotificationsScreen} />
  </Stack.Navigator>
);

// ─────────────────────────────────────────────────────────
// ANALYTICS STACK
// ─────────────────────────────────────────────────────────
const AnalyticsStack: React.FC = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="AnalyticsMain" component={AnalyticsScreen} />
    <Stack.Screen name="AdminSettings" component={AdminSettingsScreen} />
    <Stack.Screen name="Notifications" component={AdminNotificationsScreen} />
  </Stack.Navigator>
);

// ─────────────────────────────────────────────────────────
// SETTINGS STACK
// ─────────────────────────────────────────────────────────
const SettingsStack: React.FC = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="AdminSettingsMain" component={AdminSettingsScreen} />
    <Stack.Screen name="ManageUsers"       component={ManageUsersScreen} />
    <Stack.Screen name="ManageDoctors"     component={ManageDoctorsScreen} />
    <Stack.Screen name="AllAppointments"   component={AllAppointmentsScreen} />
    <Stack.Screen name="Analytics"         component={AnalyticsScreen} />
    <Stack.Screen name="Notifications"     component={AdminNotificationsScreen} />
  </Stack.Navigator>
);

// ─────────────────────────────────────────────────────────
// TAB ICON WITH BADGE
// ─────────────────────────────────────────────────────────
type IconMap = { [key: string]: { active: string; inactive: string } };

const ICONS: IconMap = {
  Dashboard:    { active: 'grid',      inactive: 'grid-outline'      },
  Users:        { active: 'people',    inactive: 'people-outline'    },
  Appointments: { active: 'calendar',  inactive: 'calendar-outline'  },
  Analytics:    { active: 'bar-chart', inactive: 'bar-chart-outline' },
  Settings:     { active: 'settings',  inactive: 'settings-outline'  },
};

interface TabIconProps {
  routeName: string;
  focused: boolean;
  color: string;
  size: number;
  unreadCount: number;
  primaryColor: string;
}

const TabIcon: React.FC<TabIconProps> = ({ 
  routeName, 
  focused, 
  color, 
  size, 
  unreadCount,
  primaryColor 
}) => {
  const map  = ICONS[routeName] ?? { active: 'person', inactive: 'person-outline' };
  const icon = focused ? map.active : map.inactive;
  
  // Show badge on Settings tab if there are unread notifications
  const showBadge = routeName === 'Settings' && unreadCount > 0;

  return (
    <View style={tabStyles.iconWrap}>
      <Ionicons name={icon as any} size={size} color={color} />
      {focused && (
        <View style={[tabStyles.dot, { backgroundColor: primaryColor }]} />
      )}
      {showBadge && (
        <View style={tabStyles.badge}>
          <Text style={tabStyles.badgeText}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </Text>
        </View>
      )}
    </View>
  );
};

// ─────────────────────────────────────────────────────────
// MAIN NAVIGATOR
// ─────────────────────────────────────────────────────────
export const AdminNavigator: React.FC = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  // Real-time unread notification count with error handling
  useEffect(() => {
    if (!user?.uid) {
      console.log('No user found, skipping notification subscription');
      return;
    }

    // Check if function exists before calling
    if (typeof subscribeToUnreadCount !== 'function') {
      console.error('subscribeToUnreadCount is not a function. Check notifications.ts exports');
      return;
    }

    let unsubscribe: (() => void) | undefined;

    try {
      unsubscribe = subscribeToUnreadCount(
        user.uid,
        (count) => {
          console.log('Unread count updated:', count);
          setUnreadCount(count);
        },
        (error) => {
          console.error('Unread count subscription error:', error);
        }
      );
    } catch (error) {
      console.error('Failed to subscribe to unread count:', error);
    }

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [user?.uid]);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused, color, size }) => (
          <TabIcon
            routeName={route.name}
            focused={focused}
            color={color}
            size={size}
            unreadCount={unreadCount}
            primaryColor={colors.primary}
          />
        ),
        tabBarActiveTintColor:   colors.primary,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor:  colors.border,
          borderTopWidth:  1,
          height:          Platform.OS === 'ios' ? 82 : 64,
          paddingBottom:   Platform.OS === 'ios' ? 24 : 10,
          paddingTop:      8,
          shadowColor:     '#000',
          shadowOffset:    { width: 0, height: -4 },
          shadowOpacity:   0.07,
          shadowRadius:    12,
          elevation:       10,
        },
        tabBarLabelStyle: {
          fontSize:   11,
          fontWeight: '700',
          marginTop:  2,
        },
      })}
    >
      <Tab.Screen name="Dashboard"    component={AdminStack}        />
      <Tab.Screen name="Users"        component={UsersStack}        />
      <Tab.Screen name="Appointments" component={AppointmentsStack} />
      <Tab.Screen name="Analytics"    component={AnalyticsStack}    />
      <Tab.Screen name="Settings"     component={SettingsStack}     />
    </Tab.Navigator>
  );
};

const tabStyles = StyleSheet.create({
  iconWrap: {
    alignItems:     'center',
    justifyContent: 'center',
    position:       'relative',
  },
  dot: {
    width:        4,
    height:       4,
    borderRadius: 2,
    marginTop:    3,
  },
  badge: {
    position:     'absolute',
    top:          -4,
    right:        -8,
    minWidth:     16,
    height:       16,
    borderRadius:   8,
    backgroundColor: '#EF4444',
    alignItems:   'center',
    justifyContent: 'center',
    borderWidth:  2,
    borderColor:  '#FFF',
    paddingHorizontal: 2,
  },
  badgeText: {
    color:      '#FFF',
    fontSize:   9,
    fontWeight: '800',
  },
});