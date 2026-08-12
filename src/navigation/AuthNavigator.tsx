// src/navigation/AuthNavigator.tsx
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { LoginScreen }          from '../screens/auth/LoginScreen';
import { RoleSelectScreen }     from '../screens/auth/RoleSelectScreen';
import { RegisterScreen }       from '../screens/auth/RegisterScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';

const Stack = createNativeStackNavigator();

export const AuthNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',   // smooth slide between all auth screens
      }}
    >
      <Stack.Screen name="Login"          component={LoginScreen}          />
      <Stack.Screen name="RoleSelect"     component={RoleSelectScreen}     />
      <Stack.Screen name="Register"       component={RegisterScreen}       />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
    </Stack.Navigator>
  );
};
