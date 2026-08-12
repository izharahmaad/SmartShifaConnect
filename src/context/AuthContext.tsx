// src/context/AuthContext.tsx
import React, {
  createContext, useContext, useState,
  useEffect, useRef, useCallback,
} from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  User   as FirebaseUser,
} from 'firebase/auth';
import {
  doc, setDoc, updateDoc,
  onSnapshot, Timestamp,
} from 'firebase/firestore';
import { auth, db } from '../firebase/config';

// ═══════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════
type UserRole   = 'patient' | 'doctor' | 'admin';
type UserStatus = 'active' | 'inactive' | 'suspended' | 'deleted';

export interface User {
  uid:           string;
  email:         string;
  fullName:      string;
  name:          string;
  role:          UserRole;
  status:        UserStatus;
  phone?:        string;
  photoURL?:     string;
  createdAt:     Date;
  forceSignOut?: boolean;
  deletedAt?:    Date;
}

export interface AuthContextType {
  user:              User | null;
  firebaseUser:      FirebaseUser | null;
  loading:           boolean;
  login:             (email: string, password: string) => Promise<void>;
  register:          (email: string, password: string, userData: Partial<User>) => Promise<void>;
  logout:            () => Promise<void>;
  updateUserProfile: (data: Partial<User>) => Promise<void>;
  // ✅ NEW — lets screens register their own listener teardown
  registerScreenCleanup: (fn: (() => void) | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ── Normalise raw Firestore doc → typed User ──────────────────────────
const normaliseUser = (data: Record<string, any>, uid: string): User => ({
  uid,
  email:        data.email        ?? '',
  fullName:     data.fullName     ?? data.name      ?? '',
  name:         data.name         ?? data.fullName   ?? '',
  role:        (data.role         ?? 'patient')       as UserRole,
  status:      (data.status       ?? 'active')        as UserStatus,
  phone:        data.phone        ?? data.phoneNumber ?? '',
  photoURL:     data.photoURL     ?? '',
  forceSignOut: data.forceSignOut ?? false,
  createdAt:    data.createdAt?.toDate?.()  ?? new Date(),
  deletedAt:    data.deletedAt?.toDate?.()  ?? undefined,
});

// ═══════════════════════════════════════════════════════════════════════
// PROVIDER
// ═══════════════════════════════════════════════════════════════════════
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user,         setUser]         = useState<User | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading,      setLoading]      = useState(true);

  // ✅ Ref for AuthContext's own Firestore listener (users/{uid})
  const unsubDocRef = useRef<(() => void) | null>(null);

  // ✅ Ref for screen-level listeners (Dashboard, etc.)
  //    Screens call registerScreenCleanup(fn) on mount to register teardown
  const screenCleanupRef = useRef<(() => void) | null>(null);

  // ── Kill AuthContext's own listener ───────────────────────────────
  const cleanupListener = useCallback(() => {
    unsubDocRef.current?.();
    unsubDocRef.current = null;
  }, []);

  // ── Kill all screen listeners (called before logout) ─────────────
  const cleanupScreenListeners = useCallback(() => {
    screenCleanupRef.current?.();
    screenCleanupRef.current = null;
  }, []);

  // ── Public API for screens to register their cleanup ─────────────
  const registerScreenCleanup = useCallback((fn: (() => void) | null) => {
    screenCleanupRef.current = fn;
  }, []);

  // ── Force sign-out (admin-triggered) ─────────────────────────────
  const forceLogout = useCallback(async () => {
    cleanupScreenListeners(); // ✅ Kill screen listeners first
    cleanupListener();
    setUser(null);
    setFirebaseUser(null);
    try {
      await fbSignOut(auth);
    } catch (e: any) {
      console.warn('[AuthContext] forceLogout (safe):', e?.code);
    }
  }, [cleanupListener, cleanupScreenListeners]);

  // ── Real-time Firestore user doc listener ─────────────────────────
  const subscribeToUserDoc = useCallback((uid: string) => {
    cleanupListener();

    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) {
          forceLogout();
          return;
        }
        const data = snap.data() as Record<string, any>;

        if (data?.forceSignOut === true) {
          forceLogout();
          return;
        }
        if (data?.status === 'suspended' || data?.status === 'deleted') {
          forceLogout();
          return;
        }

        setUser(normaliseUser(data, uid));
        setLoading(false);
      },
      (err) => {
        // ✅ Silently ignore — this fires during logout (auth cleared before listener dies)
        if (err.code === 'permission-denied' || err.code === 'not-found') {
          setLoading(false);
          return;
        }
        console.error('[AuthContext] onSnapshot error:', err.code);
        setLoading(false);
      },
    );

    unsubDocRef.current = unsub;
  }, [cleanupListener, forceLogout]);

  // ── Firebase Auth state listener ──────────────────────────────────
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        subscribeToUserDoc(fbUser.uid);
      } else {
        cleanupListener();
        setUser(null);
        setLoading(false);
      }
    });
    return () => {
      unsubAuth();
      cleanupListener();
    };
  }, [subscribeToUserDoc, cleanupListener]);

  // ── login ─────────────────────────────────────────────────────────
  const login = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    subscribeToUserDoc(cred.user.uid);
  }, [subscribeToUserDoc]);

  // ── register ──────────────────────────────────────────────────────
  const register = useCallback(async (
    email: string, password: string, userData: Partial<User>,
  ) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const uid  = cred.user.uid;
    const displayName = userData.fullName || userData.name || '';

    const newDoc = {
      uid,
      email,
      name:         displayName,
      fullName:     displayName,
      role:         userData.role  || 'patient',
      status:       'active'       as UserStatus,
      phone:        userData.phone || '',
      photoURL:     userData.photoURL || '',
      forceSignOut: false,
      createdAt:    Timestamp.now(),
    };

    await setDoc(doc(db, 'users', uid), newDoc);
    setUser(normaliseUser(newDoc as any, uid));
    subscribeToUserDoc(uid);
  }, [subscribeToUserDoc]);

  // ── logout ────────────────────────────────────────────────────────
  // ✅ THE FIX: kill ALL listeners BEFORE signing out
  // Order matters: screen → authContext → fbSignOut
  // This prevents the permission-denied error on every logout
  const logout = useCallback(async () => {
    cleanupScreenListeners(); // 1️⃣ kill Dashboard/screen listeners
    cleanupListener();        // 2️⃣ kill users/{uid} listener
    setUser(null);            // 3️⃣ clear state immediately
    setFirebaseUser(null);
    await fbSignOut(auth);    // 4️⃣ THEN sign out from Firebase
  }, [cleanupListener, cleanupScreenListeners]);

  // ── updateUserProfile ─────────────────────────────────────────────
  const updateUserProfile = useCallback(async (data: Partial<User>) => {
    if (!user) return;

    const {
      role, status, forceSignOut,
      deletedAt, uid: _uid, ...safeData
    } = data as any;

    if (safeData.name     && !safeData.fullName) safeData.fullName = safeData.name;
    if (safeData.fullName && !safeData.name)     safeData.name     = safeData.fullName;

    await updateDoc(doc(db, 'users', user.uid), {
      ...safeData,
      updatedAt: Timestamp.now(),
    });

    setUser(prev => prev ? { ...prev, ...safeData } : prev);
  }, [user]);

  const value: AuthContextType = {
    user, firebaseUser, loading,
    login, register, logout,
    updateUserProfile, registerScreenCleanup,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
