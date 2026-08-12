// src/types/index.ts

// ========== CORE APP TYPES ==========

export type UserRole = 'patient' | 'doctor' | 'admin';

export interface User {
  // Firestore document id (same as uid when you use uid as doc id)
  id?: string;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  phone?: string;
  photoURL?: string;
  // In the app we always work with JS Date
  createdAt: Date;
}

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  experience: number;
  rating: number;
  reviews: number;
  fee: number;
  availability?: string;
  about?: string;
  education?: string[];
  languages?: string[];
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  date: string;
  time: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  type: 'Video Consultation' | 'In-Person Visit';
  symptoms?: string;
  fee: number;
  createdAt: Date; // in app as Date, Firestore stores Timestamp
}

export interface TimeSlot {
  time: string;
  isAvailable: boolean;
}

export interface DaySchedule {
  day: string;
  slots: TimeSlot[];
}

export interface Transaction {
  id: string;
  patient: string;
  date: string;
  amount: number;
  status: 'completed' | 'pending';
}

export interface EarningsData {
  total: number;
  thisMonth: number;
  lastMonth: number;
  pending: number;
  transactions: Transaction[];
}

export type Theme = 'light' | 'dark';
export type Language = 'en' | 'ur';
