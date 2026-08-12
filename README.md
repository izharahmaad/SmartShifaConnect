
<div align="center">

<img src="https://img.shields.io/badge/Smart%20ShifaConnect-v1.0.0-16a085?style=for-the-badge&logo=heart&logoColor=white" alt="Smart ShifaConnect" />

# 🏥 Smart ShifaConnect

### *Modern Digital Healthcare & Appointment Management Platform*

> A professional healthcare mobile application connecting patients, doctors, and administrators through doctor discovery, appointment management, scheduling, real-time data, and role-based administration — built with React Native, TypeScript, Expo, and Firebase.

<img src="https://img.shields.io/github/stars/izharahmaad/SmartShifaConnect?style=social" alt="GitHub Stars" />
&nbsp;
<img src="https://img.shields.io/github/forks/izharahmaad/SmartShifaConnect?style=social" alt="GitHub Forks" />
&nbsp;
<img src="https://img.shields.io/github/watchers/izharahmaad/SmartShifaConnect?style=social" alt="GitHub Watchers" />

</div>

***

## 📋 Table of Contents

- [Overview](#-overview)
- [Why Smart ShifaConnect?](#-why-smart-shifaconnect)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Project Architecture](#-project-architecture)
- [Firebase Collections](#-firebase-collections)
- [Navigation Structure](#-navigation-structure)
- [Getting Started](#-getting-started)
- [Firebase Setup](#-firebase-setup)
- [Running the App](#-running-the-app)
- [Building the App](#-building-the-app)
- [Localization](#-localization)
- [Security](#-security)
- [Roadmap](#-roadmap)
- [Contributing](#-contributing)
- [Author](#-author)
- [License](#-license)

***

## 🎯 Overview

**Smart ShifaConnect** is a mobile healthcare platform designed to simplify communication and appointment management between patients, doctors, and administrators.

Patients can discover doctors, view profiles, book appointments, manage appointment history, access medical information, and manage their personal settings.

Doctors have dedicated tools for managing appointment requests, schedules, patient history, earnings, and profile settings.

Administrators can manage users, doctors, appointments, notifications, and platform analytics through a dedicated administrative interface.

The application uses **Firebase Authentication** for secure user authentication and **Cloud Firestore** for real-time healthcare data management.

***

## 💡 Why Smart ShifaConnect?

| Healthcare Challenge | Smart ShifaConnect Solution |
|---|---|
| Finding suitable doctors can be difficult | Doctor discovery and search |
| Appointment booking can be fragmented | Centralized appointment booking |
| Patients need appointment visibility | Appointment history and status tracking |
| Doctors need schedule management | Dedicated doctor scheduling tools |
| Healthcare platforms need different access levels | Role-based patient, doctor, and admin flows |
| Administrators need platform visibility | Real-time statistics and analytics |
| Users may require multilingual support | English and Urdu localization |
| Users need a consistent experience | Centralized theme and reusable components |

Smart ShifaConnect brings these workflows together into a single mobile healthcare experience.

***

## ✨ Features

### 👤 Patient Module

- **Authentication** — Secure registration, login, and password recovery.
- **Doctor Discovery** — Search and explore available doctors.
- **Doctor Profiles** — View specialty, experience, ratings, fees, education, and languages.
- **Appointment Booking** — Book appointments based on doctor availability.
- **Appointment Management** — View appointment details, history, and status.
- **Saved Doctors** — Save frequently accessed doctors.
- **Medical Records** — Access personal medical information.
- **Profile Management** — Manage personal information and account settings.
- **Payment Methods** — Manage available payment options.
- **Notifications** — Control notification preferences.
- **Privacy Settings** — Manage privacy-related preferences.
- **Help & Support** — Access support and application information.

### 👨‍⚕️ Doctor Module

- **Doctor Dashboard** — Overview of professional activity.
- **Appointment Requests** — Review and manage incoming appointment requests.
- **Schedule Management** — Manage availability and working schedule.
- **Patient History** — Review relevant patient information.
- **Earnings** — View earnings-related information.
- **Doctor Settings** — Manage profile and application preferences.
- **Notifications** — Manage important appointment updates.

### 🛡️ Admin Module

- **Admin Dashboard** — Centralized platform overview.
- **User Management** — Manage registered users.
- **Doctor Management** — Add, update, and manage doctors.
- **Appointment Management** — Monitor platform appointments.
- **Analytics** — View platform-level statistics.
- **Notifications** — Manage administrative notifications.
- **Settings** — Configure administrative preferences.

### 🔔 Shared Features

- Role-based authentication
- Real-time Firestore synchronization
- Light and dark themes
- English and Urdu localization
- Network status monitoring
- Reusable UI components
- Loading and empty states
- Error handling
- Responsive mobile layouts
- Local application storage

***

## 🛠️ Tech Stack

### Frontend

| Technology | Purpose |
|---|---|
| **React Native** | Cross-platform mobile application |
| **TypeScript** | Type-safe application development |
| **Expo** | Development and native tooling |
| **React Navigation** | Role-based navigation |
| **Expo Notifications** | Notification functionality |
| **Expo Fonts** | Custom typography |
| **Poppins** | Application typography |

### Backend & Cloud

| Technology | Purpose |
|---|---|
| **Firebase Authentication** | User authentication and sessions |
| **Cloud Firestore** | Real-time cloud database |
| **Firebase Security Rules** | Data access protection |

### Development

| Technology | Purpose |
|---|---|
| **Git** | Version control |
| **GitHub** | Source code hosting |
| **EAS** | Application builds and deployment |

***

## 📁 Project Architecture

Smart ShifaConnect follows a modular architecture with clear separation between screens, reusable components, application state, services, navigation, themes, and utilities.

```text
SmartShifaConnect/
├── app.json
├── App.tsx
├── index.ts
├── eas.json
├── metro.config.js
├── package.json
├── package-lock.json
├── tsconfig.json
├── README.md
│
├── assets/
│   ├── favicon.png
│   ├── icon.png
│   └── splash-icon.png
│
└── src/
    ├── assets/
    │   ├── fonts/
    │   └── images/
    │
    ├── components/
    │   ├── AppointmentCard.tsx
    │   ├── DoctorCard.tsx
    │   ├── EmptyState.tsx
    │   ├── GlassmorphicCard.tsx
    │   ├── GradientButton.tsx
    │   ├── Header.tsx
    │   ├── NetworkStatus.tsx
    │   ├── SearchBar.tsx
    │   ├── ShifaLogo.tsx
    │   ├── SkeletonLoader.tsx
    │   ├── StatCard.tsx
    │   ├── StatusBadge.tsx
    │   └── Toast.tsx
    │
    ├── context/
    │   ├── AuthContext.tsx
    │   ├── LanguageContext.tsx
    │   └── ThemeContext.tsx
    │
    ├── firebase/
    │   └── config.ts
    │
    ├── hooks/
    │   ├── useAuth.ts
    │   ├── useLanguage.ts
    │   ├── useNetwork.ts
    │   └── useTheme.ts
    │
    ├── localization/
    │   ├── en.json
    │   ├── index.ts
    │   └── ur.json
    │
    ├── navigation/
    │   ├── AdminNavigator.tsx
    │   ├── AppNavigator.tsx
    │   ├── AuthNavigator.tsx
    │   ├── DoctorNavigator.tsx
    │   └── PatientNavigator.tsx
    │
    ├── screens/
    │   ├── admin/
    │   ├── auth/
    │   ├── doctor/
    │   ├── onboarding/
    │   ├── patient/
    │   └── SplashScreen.tsx
    │
    ├── services/
    │   ├── firebase.ts
    │   ├── notifications.ts
    │   └── storage.ts
    │
    ├── theme/
    │   ├── colors.ts
    │   ├── index.ts
    │   ├── spacing.ts
    │   └── typography.ts
    │
    ├── types/
    │   └── index.ts
    │
    └── utils/
        ├── constants.ts
        └── helpers.ts
````

---

## 🗄️ Firebase Collections

Smart ShifaConnect uses Cloud Firestore to manage application data.

| Collection     | Purpose                                      |
| -------------- | -------------------------------------------- |
| `users`        | Patient, doctor, and administrator profiles  |
| `doctors`      | Doctor profiles and professional information |
| `appointments` | Patient-doctor appointment records           |

### Users

```text
users/{uid}
├── uid
├── email
├── fullName
├── role
├── phone
├── photoURL
└── createdAt
```

### Doctors

```text
doctors/{doctorId}
├── name
├── specialty
├── experience
├── rating
├── reviews
├── fee
├── availability
├── about
├── education
└── languages
```

### Appointments

```text
appointments/{appointmentId}
├── patientId
├── patientName
├── doctorId
├── doctorName
├── date
├── time
├── status
├── type
├── symptoms
├── fee
└── createdAt
```

---

## 🧭 Navigation Structure

Smart ShifaConnect uses dedicated navigation flows based on the authenticated user's role.

```text
AppNavigator
│
├── AuthNavigator
│   ├── Splash
│   ├── Onboarding
│   ├── Role Selection
│   ├── Login
│   ├── Register
│   └── Forgot Password
│
├── PatientNavigator
│   ├── Patient Home
│   ├── Search Doctor
│   ├── Doctor Details
│   ├── Book Appointment
│   ├── My Appointments
│   ├── Medical Records
│   ├── Saved Doctors
│   ├── Profile
│   └── Settings
│
├── DoctorNavigator
│   ├── Doctor Dashboard
│   ├── Appointment Requests
│   ├── Manage Schedule
│   ├── Patient History
│   ├── Earnings
│   └── Settings
│
└── AdminNavigator
    ├── Admin Dashboard
    ├── Manage Users
    ├── Manage Doctors
    ├── All Appointments
    ├── Analytics
    ├── Notifications
    └── Settings
```

---

## 🚀 Getting Started

### Prerequisites

Make sure the following are installed:

* **Node.js**
* **npm**
* **Expo**
* **Android Studio** or a physical Android device
* **Xcode** for iOS development
* **Firebase project**

### Clone Repository

```bash
git clone https://github.com/izharahmaad/SmartShifaConnect.git
cd SmartShifaConnect
```

### Install Dependencies

```bash
npm install
```

---

## 🔥 Firebase Setup

Create your own Firebase project and configure Authentication and Firestore.

The local Firebase configuration is located at:

```text
src/firebase/config.ts
```

Use your own Firebase project configuration when running the application locally.

> ⚠️ Do not commit private service-account credentials, private keys, or other sensitive secrets to GitHub.

For production use, configure appropriate **Firebase Authentication settings and Firestore Security Rules**.

---

## ▶️ Running the App

Start the Expo development server:

```bash
npx expo start
```

### Android

```bash
npx expo start --android
```

### iOS

```bash
npx expo start --ios
```

### Web

```bash
npx expo start --web
```

---

## 📦 Building the App

Install EAS CLI:

```bash
npm install -g eas-cli
```

Login:

```bash
eas login
```

Configure EAS:

```bash
eas build:configure
```

### Android

```bash
eas build --platform android
```

### iOS

```bash
eas build --platform ios
```

---

## 🌍 Localization

Smart ShifaConnect supports:

* 🇬🇧 English
* 🇵🇰 Urdu

Localization files:

```text
src/localization/
├── en.json
├── ur.json
└── index.ts
```

The language context manages the selected language throughout the application.

---

## 🔐 Security

Sensitive information must never be committed to the public repository.

```text
❌ Private API keys
❌ Firebase service-account files
❌ Private certificates
❌ Admin credentials
❌ Production secrets
❌ Sensitive .env files
```

Use:

* Firebase Authentication
* Firestore Security Rules
* Role-based authorization
* Environment-specific configuration

The repository should only contain configuration that is safe to expose publicly.

---

## 🗺️ Roadmap

* [ ] Video consultations
* [ ] Online doctor consultations
* [ ] Digital prescriptions
* [ ] Payment gateway integration
* [ ] Cloud document storage
* [ ] Advanced healthcare analytics
* [ ] AI-assisted healthcare features
* [ ] Appointment calendar integration
* [ ] Enhanced doctor verification

---

## 🤝 Contributing

Contributions and improvements are welcome.

Create a feature branch:

```bash
git checkout -b feature/your-feature
```

Stage your changes:

```bash
git add .
```

Commit:

```bash
git commit -m "feat: add your feature"
```

Push:

```bash
git push origin feature/your-feature
```

Then open a Pull Request.

---

## 👨‍💻 Author

<div align="center">

### Izhar Ahmad

**App Developer · React Native Developer · AI/ML Engineer**

<a href="https://github.com/izharahmaad">
<img src="https://img.shields.io/badge/GitHub-izharahmaad-181717?style=for-the-badge&logo=github" alt="GitHub" />
</a>

<br />

*Building modern mobile applications with clean architecture, intuitive UI, and scalable technologies.*

</div>

---

## 📄 License

This project is developed for **academic, learning, and professional portfolio purposes**.

All rights reserved.

---

<div align="center">

### 🏥 Smart ShifaConnect

**Smarter Healthcare. Better Connections.**

Built with **React Native · TypeScript · Expo · Firebase**

⭐ If you find this project useful, consider starring the repository.

</div>

