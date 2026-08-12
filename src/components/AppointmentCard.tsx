// src/firebase/config.ts
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  // @ts-ignore — getReactNativePersistence is not exported in types but exists at runtime
  getReactNativePersistence,
  Auth,
} from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: 'AIzaSyCztopgkV1E9J1wdorvzBjVMfJnJKk0qm0',
  authDomain: 'shifaconnect-fyp.firebaseapp.com',
  projectId: 'shifaconnect-fyp',
  storageBucket: 'shifaconnect-fyp.firebasestorage.app',
  messagingSenderId: '375108233558',
  appId: '1:375108233558:web:a034c6df494bb6d4788ef7',
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

const auth: Auth = (() => {
  try {
    return initializeAuth(app, {
      // @ts-ignore — persistence option works at runtime
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    return getAuth(app);
  }
})();

const db: Firestore = getFirestore(app);
const storage: FirebaseStorage = getStorage(app);

export { app, auth, db, storage };
export default app;