import React from 'react';
import { Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';

import { PatientHomeScreen } from '../screens/patient/PatientHomeScreen';
import { SearchDoctorScreen } from '../screens/patient/SearchDoctorScreen';
import { DoctorDetailScreen } from '../screens/patient/DoctorDetailScreen';
import { BookAppointmentScreen } from '../screens/patient/BookAppointmentScreen';
import { MyAppointmentsScreen } from '../screens/patient/MyAppointmentsScreen';
import { AppointmentDetailScreen } from '../screens/patient/AppointmentDetailScreen';
import { PatientProfileScreen } from '../screens/patient/PatientProfileScreen';
import { PatientSettingsScreen } from '../screens/patient/PatientSettingsScreen';

import { EditProfileScreen } from '../screens/patient/EditProfileScreen';
import { NotificationSettingsScreen } from '../screens/patient/NotificationSettingsScreen';
import { HelpSupportScreen } from '../screens/patient/HelpSupportScreen';
import { PrivacySettingsScreen } from '../screens/patient/PrivacySettingsScreen';
import { PaymentMethodsScreen } from '../screens/patient/PaymentMethodsScreen';
import { MedicalRecordsScreen } from '../screens/patient/MedicalRecordsScreen';
import { SavedDoctorsScreen } from '../screens/patient/SavedDoctorsScreen';
import { PrivacyPolicyScreen } from '../screens/patient/PrivacyPolicyScreen';
import { AboutScreen } from '../screens/patient/AboutScreen';
import TermsScreen from '../screens/patient/TermsScreen';

const IS_IOS = Platform.OS === 'ios';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const HomeStack: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="HomeMain" component={PatientHomeScreen} />
      <Stack.Screen name="SearchDoctor" component={SearchDoctorScreen} />
      <Stack.Screen name="DoctorDetail" component={DoctorDetailScreen} />
      <Stack.Screen name="BookAppointment" component={BookAppointmentScreen} />
      <Stack.Screen
        name="NotificationSettings"
        component={NotificationSettingsScreen}
      />
    </Stack.Navigator>
  );
};

const AppointmentsStack: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MyAppointments" component={MyAppointmentsScreen} />
      <Stack.Screen name="AppointmentDetail" component={AppointmentDetailScreen} />
      <Stack.Screen name="BookAppointment" component={BookAppointmentScreen} />
      <Stack.Screen name="SearchDoctor" component={SearchDoctorScreen} />
      <Stack.Screen name="DoctorDetail" component={DoctorDetailScreen} />
    </Stack.Navigator>
  );
};

const ProfileStack: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="PatientProfile" component={PatientProfileScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="MedicalRecords" component={MedicalRecordsScreen} />
      <Stack.Screen name="SavedDoctors" component={SavedDoctorsScreen} />
    </Stack.Navigator>
  );
};

const SettingsStack: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="PatientSettings" component={PatientSettingsScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen
        name="NotificationSettings"
        component={NotificationSettingsScreen}
      />
      <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
      <Stack.Screen name="PrivacySettings" component={PrivacySettingsScreen} />
      <Stack.Screen name="PaymentMethods" component={PaymentMethodsScreen} />
      <Stack.Screen name="MedicalRecords" component={MedicalRecordsScreen} />
      <Stack.Screen name="SavedDoctors" component={SavedDoctorsScreen} />
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
      <Stack.Screen name="Terms" component={TermsScreen} />
      <Stack.Screen name="About" component={AboutScreen} />
    </Stack.Navigator>
  );
};

export const PatientNavigator: React.FC = () => {
  const { colors } = useTheme() as any;
  const { t } = useLanguage();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          const icons: Record<string, [string, string]> = {
            Home: ['home', 'home-outline'],
            Appointments: ['calendar', 'calendar-outline'],
            Profile: ['person', 'person-outline'],
            Settings: ['settings', 'settings-outline'],
          };

          const [active, inactive] =
            icons[route.name] ?? ['ellipse', 'ellipse-outline'];

          return (
            <Ionicons
              name={(focused ? active : inactive) as any}
              size={size}
              color={color}
            />
          );
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: IS_IOS ? 84 : 62,
          paddingBottom: IS_IOS ? 24 : 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
        headerShown: false,
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeStack}
        options={{ title: t('patient.home') }}
      />
      <Tab.Screen
        name="Appointments"
        component={AppointmentsStack}
        options={{ title: t('patient.appointments') }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileStack}
        options={{ title: t('patient.profile') }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsStack}
        options={{ title: t('settings.title') }}
      />
    </Tab.Navigator>
  );
};

export default PatientNavigator;
