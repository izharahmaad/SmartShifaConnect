
```
ShifaConnect
├─ app.json
├─ App.tsx
├─ assets
│  ├─ favicon.png
│  ├─ fonts
│  │  ├─ Poppins-Black.ttf
│  │  ├─ Poppins-BlackItalic.ttf
│  │  ├─ Poppins-Bold.ttf
│  │  ├─ Poppins-BoldItalic.ttf
│  │  ├─ Poppins-ExtraBold.ttf
│  │  ├─ Poppins-ExtraBoldItalic.ttf
│  │  ├─ Poppins-ExtraLight.ttf
│  │  ├─ Poppins-ExtraLightItalic.ttf
│  │  ├─ Poppins-Italic.ttf
│  │  ├─ Poppins-Light.ttf
│  │  ├─ Poppins-LightItalic.ttf
│  │  ├─ Poppins-Medium.ttf
│  │  ├─ Poppins-MediumItalic.ttf
│  │  ├─ Poppins-Regular.ttf
│  │  ├─ Poppins-SemiBold.ttf
│  │  ├─ Poppins-SemiBoldItalic.ttf
│  │  ├─ Poppins-Thin.ttf
│  │  └─ Poppins-ThinItalic.ttf
│  ├─ icon.png
│  └─ splash-icon.png
├─ index.ts
├─ metro.config.js
├─ package-lock.json
├─ package.json
├─ src
│  ├─ assets
│  │  ├─ fonts
│  │  │  ├─ Poppins-Black.ttf
│  │  │  ├─ Poppins-BlackItalic.ttf
│  │  │  ├─ Poppins-Bold.ttf
│  │  │  ├─ Poppins-BoldItalic.ttf
│  │  │  ├─ Poppins-ExtraBold.ttf
│  │  │  ├─ Poppins-ExtraBoldItalic.ttf
│  │  │  ├─ Poppins-ExtraLight.ttf
│  │  │  ├─ Poppins-ExtraLightItalic.ttf
│  │  │  ├─ Poppins-Italic.ttf
│  │  │  ├─ Poppins-Light.ttf
│  │  │  ├─ Poppins-LightItalic.ttf
│  │  │  ├─ Poppins-Medium.ttf
│  │  │  ├─ Poppins-MediumItalic.ttf
│  │  │  ├─ Poppins-Regular.ttf
│  │  │  ├─ Poppins-SemiBold.ttf
│  │  │  ├─ Poppins-SemiBoldItalic.ttf
│  │  │  ├─ Poppins-Thin.ttf
│  │  │  └─ Poppins-ThinItalic.ttf
│  │  └─ images
│  │     └─ logo.png
│  ├─ components
│  │  ├─ AppointmentCard.tsx
│  │  ├─ DoctorCard.tsx
│  │  ├─ EmptyState.tsx
│  │  ├─ GlassmorphicCard.tsx
│  │  ├─ GradientButton.tsx
│  │  ├─ Header.tsx
│  │  ├─ NetworkStatus.tsx
│  │  ├─ SearchBar.tsx
│  │  ├─ ShifaLogo.tsx
│  │  ├─ SkeletonLoader.tsx
│  │  ├─ StatCard.tsx
│  │  ├─ StatusBadge.tsx
│  │  └─ Toast.tsx
│  ├─ context
│  │  ├─ AuthContext.tsx
│  │  ├─ LanguageContext.tsx
│  │  └─ ThemeContext.tsx
│  ├─ firebase
│  │  └─ config.ts
│  ├─ hooks
│  │  ├─ useAuth.ts
│  │  ├─ useLanguage.ts
│  │  ├─ useNetwork.ts
│  │  └─ useTheme.ts
│  ├─ localization
│  │  ├─ en.json
│  │  ├─ index.ts
│  │  └─ ur.json
│  ├─ navigation
│  │  ├─ AdminNavigator.tsx
│  │  ├─ AppNavigator.tsx
│  │  ├─ AuthNavigator.tsx
│  │  ├─ DoctorNavigator.tsx
│  │  └─ PatientNavigator.tsx
│  ├─ screens
│  │  ├─ admin
│  │  │  ├─ AdminDashboardScreen.tsx
│  │  │  ├─ AdminNotificationsScreen.tsx
│  │  │  ├─ AdminSettingsScreen.tsx
│  │  │  ├─ AllAppointmentsScreen.tsx
│  │  │  ├─ AnalyticsScreen.tsx
│  │  │  ├─ ManageDoctorsScreen.tsx
│  │  │  └─ ManageUsersScreen.tsx
│  │  ├─ auth
│  │  │  ├─ ForgotPasswordScreen.tsx
│  │  │  ├─ LoginScreen.tsx
│  │  │  ├─ RegisterScreen.tsx
│  │  │  └─ RoleSelectScreen.tsx
│  │  ├─ doctor
│  │  │  ├─ AppointmentRequestsScreen.tsx
│  │  │  ├─ DoctorDashboardScreen.tsx
│  │  │  ├─ DoctorSettingsScreen.tsx
│  │  │  ├─ EarningsScreen.tsx
│  │  │  ├─ ManageScheduleScreen.tsx
│  │  │  └─ PatientHistoryScreen.tsx
│  │  ├─ onboarding
│  │  │  └─ OnboardingScreen.tsx
│  │  ├─ patient
│  │  │  ├─ AboutScreen.tsx
│  │  │  ├─ AppointmentDetailScreen.tsx
│  │  │  ├─ BookAppointmentScreen.tsx
│  │  │  ├─ DoctorDetailScreen.tsx
│  │  │  ├─ EditProfileScreen.tsx
│  │  │  ├─ HelpSupportScreen.tsx
│  │  │  ├─ MedicalRecordsScreen.tsx
│  │  │  ├─ MyAppointmentsScreen.tsx
│  │  │  ├─ NotificationSettingsScreen.tsx
│  │  │  ├─ PatientHomeScreen.tsx
│  │  │  ├─ PatientProfileScreen.tsx
│  │  │  ├─ PatientSettingsScreen.tsx
│  │  │  ├─ PaymentMethodsScreen.tsx
│  │  │  ├─ PrivacyPolicyScreen.tsx
│  │  │  ├─ PrivacySettingsScreen.tsx
│  │  │  ├─ SavedDoctorsScreen.tsx
│  │  │  └─ SearchDoctorScreen.tsx
│  │  └─ SplashScreen.tsx
│  ├─ services
│  │  ├─ firebase.ts
│  │  ├─ notifications.ts
│  │  └─ storage.ts
│  ├─ theme
│  │  ├─ colors.ts
│  │  ├─ index.ts
│  │  ├─ spacing.ts
│  │  └─ typography.ts
│  ├─ types
│  │  └─ index.ts
│  └─ utils
│     ├─ constants.ts
│     └─ helpers.ts
├─ structure.txt
└─ tsconfig.json

```
```
ShifaConnect
├─ app.json
├─ App.tsx
├─ assets
│  ├─ favicon.png
│  ├─ fonts
│  │  ├─ Poppins-Black.ttf
│  │  ├─ Poppins-BlackItalic.ttf
│  │  ├─ Poppins-Bold.ttf
│  │  ├─ Poppins-BoldItalic.ttf
│  │  ├─ Poppins-ExtraBold.ttf
│  │  ├─ Poppins-ExtraBoldItalic.ttf
│  │  ├─ Poppins-ExtraLight.ttf
│  │  ├─ Poppins-ExtraLightItalic.ttf
│  │  ├─ Poppins-Italic.ttf
│  │  ├─ Poppins-Light.ttf
│  │  ├─ Poppins-LightItalic.ttf
│  │  ├─ Poppins-Medium.ttf
│  │  ├─ Poppins-MediumItalic.ttf
│  │  ├─ Poppins-Regular.ttf
│  │  ├─ Poppins-SemiBold.ttf
│  │  ├─ Poppins-SemiBoldItalic.ttf
│  │  ├─ Poppins-Thin.ttf
│  │  └─ Poppins-ThinItalic.ttf
│  ├─ icon.png
│  └─ splash-icon.png
├─ index.ts
├─ metro.config.js
├─ package-lock.json
├─ package.json
├─ README.md
├─ src
│  ├─ assets
│  │  ├─ fonts
│  │  │  ├─ Poppins-Black.ttf
│  │  │  ├─ Poppins-BlackItalic.ttf
│  │  │  ├─ Poppins-Bold.ttf
│  │  │  ├─ Poppins-BoldItalic.ttf
│  │  │  ├─ Poppins-ExtraBold.ttf
│  │  │  ├─ Poppins-ExtraBoldItalic.ttf
│  │  │  ├─ Poppins-ExtraLight.ttf
│  │  │  ├─ Poppins-ExtraLightItalic.ttf
│  │  │  ├─ Poppins-Italic.ttf
│  │  │  ├─ Poppins-Light.ttf
│  │  │  ├─ Poppins-LightItalic.ttf
│  │  │  ├─ Poppins-Medium.ttf
│  │  │  ├─ Poppins-MediumItalic.ttf
│  │  │  ├─ Poppins-Regular.ttf
│  │  │  ├─ Poppins-SemiBold.ttf
│  │  │  ├─ Poppins-SemiBoldItalic.ttf
│  │  │  ├─ Poppins-Thin.ttf
│  │  │  └─ Poppins-ThinItalic.ttf
│  │  └─ images
│  │     └─ logo.png
│  ├─ components
│  │  ├─ AppointmentCard.tsx
│  │  ├─ DoctorCard.tsx
│  │  ├─ EmptyState.tsx
│  │  ├─ GlassmorphicCard.tsx
│  │  ├─ GradientButton.tsx
│  │  ├─ Header.tsx
│  │  ├─ NetworkStatus.tsx
│  │  ├─ SearchBar.tsx
│  │  ├─ ShifaLogo.tsx
│  │  ├─ SkeletonLoader.tsx
│  │  ├─ StatCard.tsx
│  │  ├─ StatusBadge.tsx
│  │  └─ Toast.tsx
│  ├─ context
│  │  ├─ AuthContext.tsx
│  │  ├─ LanguageContext.tsx
│  │  └─ ThemeContext.tsx
│  ├─ firebase
│  │  └─ config.ts
│  ├─ hooks
│  │  ├─ useAuth.ts
│  │  ├─ useLanguage.ts
│  │  ├─ useNetwork.ts
│  │  └─ useTheme.ts
│  ├─ localization
│  │  ├─ en.json
│  │  ├─ index.ts
│  │  └─ ur.json
│  ├─ navigation
│  │  ├─ AdminNavigator.tsx
│  │  ├─ AppNavigator.tsx
│  │  ├─ AuthNavigator.tsx
│  │  ├─ DoctorNavigator.tsx
│  │  └─ PatientNavigator.tsx
│  ├─ screens
│  │  ├─ admin
│  │  │  ├─ AdminDashboardScreen.tsx
│  │  │  ├─ AdminNotificationsScreen.tsx
│  │  │  ├─ AdminSettingsScreen.tsx
│  │  │  ├─ AllAppointmentsScreen.tsx
│  │  │  ├─ AnalyticsScreen.tsx
│  │  │  ├─ ManageDoctorsScreen.tsx
│  │  │  └─ ManageUsersScreen.tsx
│  │  ├─ auth
│  │  │  ├─ ForgotPasswordScreen.tsx
│  │  │  ├─ LoginScreen.tsx
│  │  │  ├─ RegisterScreen.tsx
│  │  │  └─ RoleSelectScreen.tsx
│  │  ├─ doctor
│  │  │  ├─ AppointmentRequestsScreen.tsx
│  │  │  ├─ DoctorDashboardScreen.tsx
│  │  │  ├─ DoctorSettingsScreen.tsx
│  │  │  ├─ EarningsScreen.tsx
│  │  │  ├─ ManageScheduleScreen.tsx
│  │  │  └─ PatientHistoryScreen.tsx
│  │  ├─ onboarding
│  │  │  └─ OnboardingScreen.tsx
│  │  ├─ patient
│  │  │  ├─ AboutScreen.tsx
│  │  │  ├─ AppointmentDetailScreen.tsx
│  │  │  ├─ BookAppointmentScreen.tsx
│  │  │  ├─ DoctorDetailScreen.tsx
│  │  │  ├─ EditProfileScreen.tsx
│  │  │  ├─ HelpSupportScreen.tsx
│  │  │  ├─ MedicalRecordsScreen.tsx
│  │  │  ├─ MyAppointmentsScreen.tsx
│  │  │  ├─ NotificationSettingsScreen.tsx
│  │  │  ├─ PatientHomeScreen.tsx
│  │  │  ├─ PatientProfileScreen.tsx
│  │  │  ├─ PatientSettingsScreen.tsx
│  │  │  ├─ PaymentMethodsScreen.tsx
│  │  │  ├─ PrivacyPolicyScreen.tsx
│  │  │  ├─ PrivacySettingsScreen.tsx
│  │  │  ├─ SavedDoctorsScreen.tsx
│  │  │  └─ SearchDoctorScreen.tsx
│  │  └─ SplashScreen.tsx
│  ├─ services
│  │  ├─ firebase.ts
│  │  ├─ notifications.ts
│  │  └─ storage.ts
│  ├─ theme
│  │  ├─ colors.ts
│  │  ├─ index.ts
│  │  ├─ spacing.ts
│  │  └─ typography.ts
│  ├─ types
│  │  └─ index.ts
│  └─ utils
│     ├─ constants.ts
│     └─ helpers.ts
├─ structure.txt
└─ tsconfig.json

```
```
ShifaConnect
├─ app.json
├─ App.tsx
├─ assets
│  ├─ favicon.png
│  ├─ icon.png
│  └─ splash-icon.png
├─ eas.json
├─ firebase-debug.log
├─ firebase.json
├─ functions
│  ├─ index.js
│  └─ package.json
├─ index.ts
├─ metro.config.js
├─ package-lock.json
├─ package.json
├─ README.md
├─ src
│  ├─ assets
│  │  ├─ fonts
│  │  │  ├─ Poppins-Black.ttf
│  │  │  ├─ Poppins-BlackItalic.ttf
│  │  │  ├─ Poppins-Bold.ttf
│  │  │  ├─ Poppins-BoldItalic.ttf
│  │  │  ├─ Poppins-ExtraBold.ttf
│  │  │  ├─ Poppins-ExtraBoldItalic.ttf
│  │  │  ├─ Poppins-ExtraLight.ttf
│  │  │  ├─ Poppins-ExtraLightItalic.ttf
│  │  │  ├─ Poppins-Italic.ttf
│  │  │  ├─ Poppins-Light.ttf
│  │  │  ├─ Poppins-LightItalic.ttf
│  │  │  ├─ Poppins-Medium.ttf
│  │  │  ├─ Poppins-MediumItalic.ttf
│  │  │  ├─ Poppins-Regular.ttf
│  │  │  ├─ Poppins-SemiBold.ttf
│  │  │  ├─ Poppins-SemiBoldItalic.ttf
│  │  │  ├─ Poppins-Thin.ttf
│  │  │  └─ Poppins-ThinItalic.ttf
│  │  └─ images
│  │     └─ logo.png
│  ├─ components
│  │  ├─ AppointmentCard.tsx
│  │  ├─ DoctorCard.tsx
│  │  ├─ EmptyState.tsx
│  │  ├─ GlassmorphicCard.tsx
│  │  ├─ GradientButton.tsx
│  │  ├─ Header.tsx
│  │  ├─ NetworkStatus.tsx
│  │  ├─ SearchBar.tsx
│  │  ├─ ShifaLogo.tsx
│  │  ├─ SkeletonLoader.tsx
│  │  ├─ StatCard.tsx
│  │  ├─ StatusBadge.tsx
│  │  └─ Toast.tsx
│  ├─ context
│  │  ├─ AuthContext.tsx
│  │  ├─ LanguageContext.tsx
│  │  └─ ThemeContext.tsx
│  ├─ firebase
│  │  └─ config.ts
│  ├─ hooks
│  │  ├─ useAuth.ts
│  │  ├─ useLanguage.ts
│  │  ├─ useNetwork.ts
│  │  └─ useTheme.ts
│  ├─ localization
│  │  ├─ en.json
│  │  ├─ index.ts
│  │  └─ ur.json
│  ├─ navigation
│  │  ├─ AdminNavigator.tsx
│  │  ├─ AppNavigator.tsx
│  │  ├─ AuthNavigator.tsx
│  │  ├─ DoctorNavigator.tsx
│  │  └─ PatientNavigator.tsx
│  ├─ screens
│  │  ├─ admin
│  │  │  ├─ AdminDashboardScreen.tsx
│  │  │  ├─ AdminNotificationsScreen.tsx
│  │  │  ├─ AdminSettingsScreen.tsx
│  │  │  ├─ AllAppointmentsScreen.tsx
│  │  │  ├─ AnalyticsScreen.tsx
│  │  │  ├─ ManageDoctorsScreen.tsx
│  │  │  └─ ManageUsersScreen.tsx
│  │  ├─ auth
│  │  │  ├─ ForgotPasswordScreen.tsx
│  │  │  ├─ LoginScreen.tsx
│  │  │  ├─ RegisterScreen.tsx
│  │  │  └─ RoleSelectScreen.tsx
│  │  ├─ doctor
│  │  │  ├─ AppointmentRequestsScreen.tsx
│  │  │  ├─ DoctorDashboardScreen.tsx
│  │  │  ├─ DoctorSettingsScreen.tsx
│  │  │  ├─ EarningsScreen.tsx
│  │  │  ├─ ManageScheduleScreen.tsx
│  │  │  └─ PatientHistoryScreen.tsx
│  │  ├─ onboarding
│  │  │  └─ OnboardingScreen.tsx
│  │  ├─ patient
│  │  │  ├─ AboutScreen.tsx
│  │  │  ├─ AppointmentDetailScreen.tsx
│  │  │  ├─ BookAppointmentScreen.tsx
│  │  │  ├─ DoctorDetailScreen.tsx
│  │  │  ├─ EditProfileScreen.tsx
│  │  │  ├─ HelpSupportScreen.tsx
│  │  │  ├─ MedicalRecordsScreen.tsx
│  │  │  ├─ MyAppointmentsScreen.tsx
│  │  │  ├─ NotificationSettingsScreen.tsx
│  │  │  ├─ PatientHomeScreen.tsx
│  │  │  ├─ PatientProfileScreen.tsx
│  │  │  ├─ PatientSettingsScreen.tsx
│  │  │  ├─ PaymentMethodsScreen.tsx
│  │  │  ├─ PrivacyPolicyScreen.tsx
│  │  │  ├─ PrivacySettingsScreen.tsx
│  │  │  ├─ SavedDoctorsScreen.tsx
│  │  │  ├─ SearchDoctorScreen.tsx
│  │  │  └─ TermsScreen.tsx
│  │  └─ SplashScreen.tsx
│  ├─ services
│  │  ├─ firebase.ts
│  │  ├─ notifications.ts
│  │  └─ storage.ts
│  ├─ theme
│  │  ├─ colors.ts
│  │  ├─ index.ts
│  │  ├─ spacing.ts
│  │  └─ typography.ts
│  ├─ types
│  │  └─ index.ts
│  └─ utils
│     ├─ constants.ts
│     └─ helpers.ts
├─ structure.txt
└─ tsconfig.json

```
```
ShifaConnect
├─ app.json
├─ App.tsx
├─ assets
│  ├─ favicon.png
│  ├─ icon.png
│  └─ splash-icon.png
├─ eas.json
├─ index.ts
├─ metro.config.js
├─ package-lock.json
├─ package.json
├─ README.md
├─ src
│  ├─ assets
│  │  ├─ fonts
│  │  │  ├─ Poppins-Black.ttf
│  │  │  ├─ Poppins-BlackItalic.ttf
│  │  │  ├─ Poppins-Bold.ttf
│  │  │  ├─ Poppins-BoldItalic.ttf
│  │  │  ├─ Poppins-ExtraBold.ttf
│  │  │  ├─ Poppins-ExtraBoldItalic.ttf
│  │  │  ├─ Poppins-ExtraLight.ttf
│  │  │  ├─ Poppins-ExtraLightItalic.ttf
│  │  │  ├─ Poppins-Italic.ttf
│  │  │  ├─ Poppins-Light.ttf
│  │  │  ├─ Poppins-LightItalic.ttf
│  │  │  ├─ Poppins-Medium.ttf
│  │  │  ├─ Poppins-MediumItalic.ttf
│  │  │  ├─ Poppins-Regular.ttf
│  │  │  ├─ Poppins-SemiBold.ttf
│  │  │  ├─ Poppins-SemiBoldItalic.ttf
│  │  │  ├─ Poppins-Thin.ttf
│  │  │  └─ Poppins-ThinItalic.ttf
│  │  └─ images
│  │     └─ logo.png
│  ├─ components
│  │  ├─ AppointmentCard.tsx
│  │  ├─ DoctorCard.tsx
│  │  ├─ EmptyState.tsx
│  │  ├─ GlassmorphicCard.tsx
│  │  ├─ GradientButton.tsx
│  │  ├─ Header.tsx
│  │  ├─ NetworkStatus.tsx
│  │  ├─ SearchBar.tsx
│  │  ├─ ShifaLogo.tsx
│  │  ├─ SkeletonLoader.tsx
│  │  ├─ StatCard.tsx
│  │  ├─ StatusBadge.tsx
│  │  └─ Toast.tsx
│  ├─ context
│  │  ├─ AuthContext.tsx
│  │  ├─ LanguageContext.tsx
│  │  └─ ThemeContext.tsx
│  ├─ firebase
│  │  └─ config.ts
│  ├─ hooks
│  │  ├─ useAuth.ts
│  │  ├─ useLanguage.ts
│  │  ├─ useNetwork.ts
│  │  └─ useTheme.ts
│  ├─ localization
│  │  ├─ en.json
│  │  ├─ index.ts
│  │  └─ ur.json
│  ├─ navigation
│  │  ├─ AdminNavigator.tsx
│  │  ├─ AppNavigator.tsx
│  │  ├─ AuthNavigator.tsx
│  │  ├─ DoctorNavigator.tsx
│  │  └─ PatientNavigator.tsx
│  ├─ screens
│  │  ├─ admin
│  │  │  ├─ AdminDashboardScreen.tsx
│  │  │  ├─ AdminNotificationsScreen.tsx
│  │  │  ├─ AdminSettingsScreen.tsx
│  │  │  ├─ AllAppointmentsScreen.tsx
│  │  │  ├─ AnalyticsScreen.tsx
│  │  │  ├─ ManageDoctorsScreen.tsx
│  │  │  └─ ManageUsersScreen.tsx
│  │  ├─ auth
│  │  │  ├─ ForgotPasswordScreen.tsx
│  │  │  ├─ LoginScreen.tsx
│  │  │  ├─ RegisterScreen.tsx
│  │  │  └─ RoleSelectScreen.tsx
│  │  ├─ doctor
│  │  │  ├─ AppointmentRequestsScreen.tsx
│  │  │  ├─ DoctorDashboardScreen.tsx
│  │  │  ├─ DoctorSettingsScreen.tsx
│  │  │  ├─ EarningsScreen.tsx
│  │  │  ├─ ManageScheduleScreen.tsx
│  │  │  └─ PatientHistoryScreen.tsx
│  │  ├─ onboarding
│  │  │  └─ OnboardingScreen.tsx
│  │  ├─ patient
│  │  │  ├─ AboutScreen.tsx
│  │  │  ├─ AppointmentDetailScreen.tsx
│  │  │  ├─ BookAppointmentScreen.tsx
│  │  │  ├─ DoctorDetailScreen.tsx
│  │  │  ├─ EditProfileScreen.tsx
│  │  │  ├─ HelpSupportScreen.tsx
│  │  │  ├─ MedicalRecordsScreen.tsx
│  │  │  ├─ MyAppointmentsScreen.tsx
│  │  │  ├─ NotificationSettingsScreen.tsx
│  │  │  ├─ PatientHomeScreen.tsx
│  │  │  ├─ PatientProfileScreen.tsx
│  │  │  ├─ PatientSettingsScreen.tsx
│  │  │  ├─ PaymentMethodsScreen.tsx
│  │  │  ├─ PrivacyPolicyScreen.tsx
│  │  │  ├─ PrivacySettingsScreen.tsx
│  │  │  ├─ SavedDoctorsScreen.tsx
│  │  │  ├─ SearchDoctorScreen.tsx
│  │  │  └─ TermsScreen.tsx
│  │  └─ SplashScreen.tsx
│  ├─ services
│  │  ├─ firebase.ts
│  │  ├─ notifications.ts
│  │  └─ storage.ts
│  ├─ theme
│  │  ├─ colors.ts
│  │  ├─ index.ts
│  │  ├─ spacing.ts
│  │  └─ typography.ts
│  ├─ types
│  │  └─ index.ts
│  └─ utils
│     ├─ constants.ts
│     └─ helpers.ts
├─ structure.txt
└─ tsconfig.json

```
```
ShifaConnect
├─ app.json
├─ App.tsx
├─ assets
│  ├─ favicon.png
│  ├─ icon.png
│  └─ splash-icon.png
├─ eas.json
├─ index.ts
├─ metro.config.js
├─ package-lock.json
├─ package.json
├─ README.md
├─ src
│  ├─ assets
│  │  ├─ fonts
│  │  │  ├─ Poppins-Black.ttf
│  │  │  ├─ Poppins-BlackItalic.ttf
│  │  │  ├─ Poppins-Bold.ttf
│  │  │  ├─ Poppins-BoldItalic.ttf
│  │  │  ├─ Poppins-ExtraBold.ttf
│  │  │  ├─ Poppins-ExtraBoldItalic.ttf
│  │  │  ├─ Poppins-ExtraLight.ttf
│  │  │  ├─ Poppins-ExtraLightItalic.ttf
│  │  │  ├─ Poppins-Italic.ttf
│  │  │  ├─ Poppins-Light.ttf
│  │  │  ├─ Poppins-LightItalic.ttf
│  │  │  ├─ Poppins-Medium.ttf
│  │  │  ├─ Poppins-MediumItalic.ttf
│  │  │  ├─ Poppins-Regular.ttf
│  │  │  ├─ Poppins-SemiBold.ttf
│  │  │  ├─ Poppins-SemiBoldItalic.ttf
│  │  │  ├─ Poppins-Thin.ttf
│  │  │  └─ Poppins-ThinItalic.ttf
│  │  └─ images
│  │     └─ logo.png
│  ├─ components
│  │  ├─ AppointmentCard.tsx
│  │  ├─ DoctorCard.tsx
│  │  ├─ EmptyState.tsx
│  │  ├─ GlassmorphicCard.tsx
│  │  ├─ GradientButton.tsx
│  │  ├─ Header.tsx
│  │  ├─ NetworkStatus.tsx
│  │  ├─ SearchBar.tsx
│  │  ├─ ShifaLogo.tsx
│  │  ├─ SkeletonLoader.tsx
│  │  ├─ StatCard.tsx
│  │  ├─ StatusBadge.tsx
│  │  └─ Toast.tsx
│  ├─ context
│  │  ├─ AuthContext.tsx
│  │  ├─ LanguageContext.tsx
│  │  └─ ThemeContext.tsx
│  ├─ firebase
│  │  └─ config.ts
│  ├─ hooks
│  │  ├─ useAuth.ts
│  │  ├─ useLanguage.ts
│  │  ├─ useNetwork.ts
│  │  └─ useTheme.ts
│  ├─ localization
│  │  ├─ en.json
│  │  ├─ index.ts
│  │  └─ ur.json
│  ├─ navigation
│  │  ├─ AdminNavigator.tsx
│  │  ├─ AppNavigator.tsx
│  │  ├─ AuthNavigator.tsx
│  │  ├─ DoctorNavigator.tsx
│  │  └─ PatientNavigator.tsx
│  ├─ screens
│  │  ├─ admin
│  │  │  ├─ AdminDashboardScreen.tsx
│  │  │  ├─ AdminNotificationsScreen.tsx
│  │  │  ├─ AdminSettingsScreen.tsx
│  │  │  ├─ AllAppointmentsScreen.tsx
│  │  │  ├─ AnalyticsScreen.tsx
│  │  │  ├─ ManageDoctorsScreen.tsx
│  │  │  └─ ManageUsersScreen.tsx
│  │  ├─ auth
│  │  │  ├─ ForgotPasswordScreen.tsx
│  │  │  ├─ LoginScreen.tsx
│  │  │  ├─ RegisterScreen.tsx
│  │  │  └─ RoleSelectScreen.tsx
│  │  ├─ doctor
│  │  │  ├─ AppointmentRequestsScreen.tsx
│  │  │  ├─ DoctorDashboardScreen.tsx
│  │  │  ├─ DoctorSettingsScreen.tsx
│  │  │  ├─ EarningsScreen.tsx
│  │  │  ├─ ManageScheduleScreen.tsx
│  │  │  └─ PatientHistoryScreen.tsx
│  │  ├─ onboarding
│  │  │  └─ OnboardingScreen.tsx
│  │  ├─ patient
│  │  │  ├─ AboutScreen.tsx
│  │  │  ├─ AppointmentDetailScreen.tsx
│  │  │  ├─ BookAppointmentScreen.tsx
│  │  │  ├─ DoctorDetailScreen.tsx
│  │  │  ├─ EditProfileScreen.tsx
│  │  │  ├─ HelpSupportScreen.tsx
│  │  │  ├─ MedicalRecordsScreen.tsx
│  │  │  ├─ MyAppointmentsScreen.tsx
│  │  │  ├─ NotificationSettingsScreen.tsx
│  │  │  ├─ PatientHomeScreen.tsx
│  │  │  ├─ PatientProfileScreen.tsx
│  │  │  ├─ PatientSettingsScreen.tsx
│  │  │  ├─ PaymentMethodsScreen.tsx
│  │  │  ├─ PrivacyPolicyScreen.tsx
│  │  │  ├─ PrivacySettingsScreen.tsx
│  │  │  ├─ SavedDoctorsScreen.tsx
│  │  │  ├─ SearchDoctorScreen.tsx
│  │  │  └─ TermsScreen.tsx
│  │  └─ SplashScreen.tsx
│  ├─ services
│  │  ├─ firebase.ts
│  │  ├─ notifications.ts
│  │  └─ storage.ts
│  ├─ theme
│  │  ├─ colors.ts
│  │  ├─ index.ts
│  │  ├─ spacing.ts
│  │  └─ typography.ts
│  ├─ types
│  │  └─ index.ts
│  └─ utils
│     ├─ constants.ts
│     └─ helpers.ts
├─ structure.txt
└─ tsconfig.json

```
```
ShifaConnect
├─ app.json
├─ App.tsx
├─ assets
│  ├─ favicon.png
│  ├─ icon.png
│  └─ splash-icon.png
├─ eas.json
├─ index.ts
├─ metro.config.js
├─ package-lock.json
├─ package.json
├─ README.md
├─ src
│  ├─ assets
│  │  ├─ fonts
│  │  │  ├─ Poppins-Black.ttf
│  │  │  ├─ Poppins-BlackItalic.ttf
│  │  │  ├─ Poppins-Bold.ttf
│  │  │  ├─ Poppins-BoldItalic.ttf
│  │  │  ├─ Poppins-ExtraBold.ttf
│  │  │  ├─ Poppins-ExtraBoldItalic.ttf
│  │  │  ├─ Poppins-ExtraLight.ttf
│  │  │  ├─ Poppins-ExtraLightItalic.ttf
│  │  │  ├─ Poppins-Italic.ttf
│  │  │  ├─ Poppins-Light.ttf
│  │  │  ├─ Poppins-LightItalic.ttf
│  │  │  ├─ Poppins-Medium.ttf
│  │  │  ├─ Poppins-MediumItalic.ttf
│  │  │  ├─ Poppins-Regular.ttf
│  │  │  ├─ Poppins-SemiBold.ttf
│  │  │  ├─ Poppins-SemiBoldItalic.ttf
│  │  │  ├─ Poppins-Thin.ttf
│  │  │  └─ Poppins-ThinItalic.ttf
│  │  └─ images
│  │     └─ logo.png
│  ├─ components
│  │  ├─ AppointmentCard.tsx
│  │  ├─ DoctorCard.tsx
│  │  ├─ EmptyState.tsx
│  │  ├─ GlassmorphicCard.tsx
│  │  ├─ GradientButton.tsx
│  │  ├─ Header.tsx
│  │  ├─ NetworkStatus.tsx
│  │  ├─ SearchBar.tsx
│  │  ├─ ShifaLogo.tsx
│  │  ├─ SkeletonLoader.tsx
│  │  ├─ StatCard.tsx
│  │  ├─ StatusBadge.tsx
│  │  └─ Toast.tsx
│  ├─ context
│  │  ├─ AuthContext.tsx
│  │  ├─ LanguageContext.tsx
│  │  └─ ThemeContext.tsx
│  ├─ firebase
│  │  └─ config.ts
│  ├─ hooks
│  │  ├─ useAuth.ts
│  │  ├─ useLanguage.ts
│  │  ├─ useNetwork.ts
│  │  └─ useTheme.ts
│  ├─ localization
│  │  ├─ en.json
│  │  ├─ index.ts
│  │  └─ ur.json
│  ├─ navigation
│  │  ├─ AdminNavigator.tsx
│  │  ├─ AppNavigator.tsx
│  │  ├─ AuthNavigator.tsx
│  │  ├─ DoctorNavigator.tsx
│  │  └─ PatientNavigator.tsx
│  ├─ screens
│  │  ├─ admin
│  │  │  ├─ AdminDashboardScreen.tsx
│  │  │  ├─ AdminNotificationsScreen.tsx
│  │  │  ├─ AdminSettingsScreen.tsx
│  │  │  ├─ AllAppointmentsScreen.tsx
│  │  │  ├─ AnalyticsScreen.tsx
│  │  │  ├─ ManageDoctorsScreen.tsx
│  │  │  └─ ManageUsersScreen.tsx
│  │  ├─ auth
│  │  │  ├─ ForgotPasswordScreen.tsx
│  │  │  ├─ LoginScreen.tsx
│  │  │  ├─ RegisterScreen.tsx
│  │  │  └─ RoleSelectScreen.tsx
│  │  ├─ doctor
│  │  │  ├─ AppointmentRequestsScreen.tsx
│  │  │  ├─ DoctorDashboardScreen.tsx
│  │  │  ├─ DoctorSettingsScreen.tsx
│  │  │  ├─ EarningsScreen.tsx
│  │  │  ├─ ManageScheduleScreen.tsx
│  │  │  └─ PatientHistoryScreen.tsx
│  │  ├─ onboarding
│  │  │  └─ OnboardingScreen.tsx
│  │  ├─ patient
│  │  │  ├─ AboutScreen.tsx
│  │  │  ├─ AppointmentDetailScreen.tsx
│  │  │  ├─ BookAppointmentScreen.tsx
│  │  │  ├─ DoctorDetailScreen.tsx
│  │  │  ├─ EditProfileScreen.tsx
│  │  │  ├─ HelpSupportScreen.tsx
│  │  │  ├─ MedicalRecordsScreen.tsx
│  │  │  ├─ MyAppointmentsScreen.tsx
│  │  │  ├─ NotificationSettingsScreen.tsx
│  │  │  ├─ PatientHomeScreen.tsx
│  │  │  ├─ PatientProfileScreen.tsx
│  │  │  ├─ PatientSettingsScreen.tsx
│  │  │  ├─ PaymentMethodsScreen.tsx
│  │  │  ├─ PrivacyPolicyScreen.tsx
│  │  │  ├─ PrivacySettingsScreen.tsx
│  │  │  ├─ SavedDoctorsScreen.tsx
│  │  │  ├─ SearchDoctorScreen.tsx
│  │  │  └─ TermsScreen.tsx
│  │  └─ SplashScreen.tsx
│  ├─ services
│  │  ├─ firebase.ts
│  │  ├─ notifications.ts
│  │  └─ storage.ts
│  ├─ theme
│  │  ├─ colors.ts
│  │  ├─ index.ts
│  │  ├─ spacing.ts
│  │  └─ typography.ts
│  ├─ types
│  │  └─ index.ts
│  └─ utils
│     ├─ constants.ts
│     └─ helpers.ts
├─ structure.txt
└─ tsconfig.json

```