// src/services/firebase.ts
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  Appointment,
  Doctor,
  User,
  UserRole,
} from '../types';

// ========== HELPERS: TIMESTAMP <-> DATE ==========

const toDate = (value: any): Date => {
  // Firestore Timestamp has toDate()
  if (value && typeof value.toDate === 'function') {
    return value.toDate();
  }
  // If already Date or undefined, return as is or now
  return value instanceof Date ? value : new Date();
};

const mapUserDoc = (snap: any): User => {
  const data = snap.data() as any;
  return {
    id: snap.id,
    uid: data.uid ?? snap.id,
    email: data.email,
    fullName: data.fullName,
    role: data.role,
    phone: data.phone,
    photoURL: data.photoURL,
    createdAt: toDate(data.createdAt),
  };
};

const mapDoctorDoc = (snap: any): Doctor => {
  const data = snap.data() as any;
  return {
    id: snap.id,
    name: data.name,
    specialty: data.specialty,
    experience: data.experience,
    rating: data.rating,
    reviews: data.reviews,
    fee: data.fee,
    availability: data.availability,
    about: data.about,
    education: data.education,
    languages: data.languages,
  };
};

const mapAppointmentDoc = (snap: any): Appointment => {
  const data = snap.data() as any;
  return {
    id: snap.id,
    patientId: data.patientId,
    patientName: data.patientName,
    doctorId: data.doctorId,
    doctorName: data.doctorName,
    date: data.date,
    time: data.time,
    status: data.status,
    type: data.type,
    symptoms: data.symptoms,
    fee: data.fee,
    createdAt: toDate(data.createdAt),
  };
};

// ========== ADMIN ANALYTICS TYPES ==========

export interface AdminStats {
  totalUsers: number;
  totalDoctors: number;
  totalAppointments: number;
}

// ========== USERS ==========

/**
 * Create or update a user document.
 * Uses user.uid as document ID (recommended).
 */
export const createUser = async (userData: User): Promise<string> => {
  const uid = userData.uid;
  const ref = doc(db, 'users', uid);

  await setDoc(
    ref,
    {
      ...userData,
      // store as Firestore Timestamp
      createdAt: Timestamp.fromDate(
        userData.createdAt || new Date()
      ),
    },
    { merge: true }
  );

  return ref.id;
};

export const getUser = async (uid: string): Promise<User | null> => {
  const ref = doc(db, 'users', uid);
  const snap = await getDoc(ref);

  if (!snap.exists()) return null;
  return mapUserDoc(snap);
};

export const updateUser = async (
  uid: string,
  data: Partial<User>
): Promise<void> => {
  const ref = doc(db, 'users', uid);
  const payload: any = { ...data };
  if (data.createdAt) {
    payload.createdAt = Timestamp.fromDate(data.createdAt);
  }
  await updateDoc(ref, payload);
};

export const deleteUser = async (uid: string): Promise<void> => {
  await deleteDoc(doc(db, 'users', uid));
};

export const getAllUsers = async (): Promise<User[]> => {
  const snap = await getDocs(collection(db, 'users'));
  return snap.docs.map(mapUserDoc);
};

/**
 * Real-time list of all users (for Admin Manage Users).
 */
export const subscribeToUsers = (
  callback: (users: User[]) => void,
  onError?: (error: unknown) => void
) => {
  const qRef = query(
    collection(db, 'users'),
    orderBy('createdAt', 'desc')
  );

  const unsubscribe = onSnapshot(
    qRef,
    snapshot => {
      const list = snapshot.docs.map(mapUserDoc);
      callback(list);
    },
    err => {
      console.error('subscribeToUsers error:', err);
      onError?.(err);
    }
  );

  return unsubscribe;
};

// ========== DOCTORS ==========

export const getDoctors = async (): Promise<Doctor[]> => {
  const qRef = query(collection(db, 'doctors'), orderBy('name'));
  const snap = await getDocs(qRef);
  return snap.docs.map(mapDoctorDoc);
};

export const getDoctorById = async (
  id: string
): Promise<Doctor | null> => {
  const ref = doc(db, 'doctors', id);
  const snap = await getDoc(ref);

  if (!snap.exists()) return null;
  return mapDoctorDoc(snap);
};

export const createOrUpdateDoctor = async (
  id: string,
  data: Partial<Doctor>
): Promise<void> => {
  const ref = doc(db, 'doctors', id);
  await setDoc(ref, data, { merge: true });
};

export const deleteDoctor = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, 'doctors', id));
};

/**
 * Real-time list of doctors (for admin doctor panel, analytics, etc.).
 */
export const subscribeToDoctors = (
  callback: (doctors: Doctor[]) => void,
  onError?: (error: unknown) => void
) => {
  const qRef = query(collection(db, 'doctors'), orderBy('name'));

  const unsubscribe = onSnapshot(
    qRef,
    snapshot => {
      const list = snapshot.docs.map(mapDoctorDoc);
      callback(list);
    },
    err => {
      console.error('subscribeToDoctors error:', err);
      onError?.(err);
    }
  );

  return unsubscribe;
};

// ========== APPOINTMENTS ==========

/**
 * Create appointment.
 * Accepts Appointment without id & createdAt.
 */
export const createAppointment = async (
  appointment: Omit<Appointment, 'id' | 'createdAt'>
): Promise<string> => {
  const ref = await addDoc(collection(db, 'appointments'), {
    ...appointment,
    createdAt: Timestamp.now(),
  });
  return ref.id;
};

/**
 * Get appointments for a user or admin (one-time fetch).
 */
export const getAppointments = async (
  userId: string,
  role: UserRole
): Promise<Appointment[]> => {
  if (role === 'admin') {
    const qRef = query(
      collection(db, 'appointments'),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(qRef);
    return snap.docs.map(mapAppointmentDoc);
  }

  const field = role === 'patient' ? 'patientId' : 'doctorId';

  const qRef = query(
    collection(db, 'appointments'),
    where(field, '==', userId),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(qRef);

  return snap.docs.map(mapAppointmentDoc);
};

export const updateAppointment = async (
  id: string,
  data: Partial<Appointment>
): Promise<void> => {
  const ref = doc(db, 'appointments', id);
  const payload: any = { ...data };
  if (data.createdAt) {
    payload.createdAt = Timestamp.fromDate(data.createdAt);
  }
  await updateDoc(ref, payload);
};

export const deleteAppointment = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, 'appointments', id));
};

/**
 * Real-time appointments list:
 * - patient: own appointments
 * - doctor: theirs
 * - admin: all
 */
export const subscribeToAppointments = (
  userId: string,
  role: UserRole,
  callback: (appointments: Appointment[]) => void,
  onError?: (error: unknown) => void
) => {
  let qRef;

  if (role === 'admin') {
    qRef = query(
      collection(db, 'appointments'),
      orderBy('createdAt', 'desc')
    );
  } else {
    const field = role === 'patient' ? 'patientId' : 'doctorId';
    qRef = query(
      collection(db, 'appointments'),
      where(field, '==', userId),
      orderBy('createdAt', 'desc')
    );
  }

  const unsubscribe = onSnapshot(
    qRef,
    snapshot => {
      const list = snapshot.docs.map(mapAppointmentDoc);
      callback(list);
    },
    err => {
      console.error('subscribeToAppointments error:', err);
      onError?.(err);
    }
  );

  return unsubscribe;
};

export const getAllAppointments = async (): Promise<Appointment[]> => {
  const qRef = query(
    collection(db, 'appointments'),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(qRef);
  return snap.docs.map(mapAppointmentDoc);
};

// ========== ADMIN ANALYTICS (REAL-TIME COUNTS) ==========

export const subscribeToAdminStats = (
  callback: (stats: AdminStats) => void,
  onError?: (error: unknown) => void
) => {
  const stats: AdminStats = {
    totalUsers: 0,
    totalDoctors: 0,
    totalAppointments: 0,
  };

  const usersUnsub = onSnapshot(
    collection(db, 'users'),
    snap => {
      stats.totalUsers = snap.size;
      callback({ ...stats });
    },
    err => {
      console.error('AdminStats users error:', err);
      onError?.(err);
    }
  );

  const doctorsUnsub = onSnapshot(
    collection(db, 'doctors'),
    snap => {
      stats.totalDoctors = snap.size;
      callback({ ...stats });
    },
    err => {
      console.error('AdminStats doctors error:', err);
      onError?.(err);
    }
  );

  const appointmentsUnsub = onSnapshot(
    collection(db, 'appointments'),
    snap => {
      stats.totalAppointments = snap.size;
      callback({ ...stats });
    },
    err => {
      console.error('AdminStats appointments error:', err);
      onError?.(err);
    }
  );

  return () => {
    usersUnsub();
    doctorsUnsub();
    appointmentsUnsub();
  };
};
