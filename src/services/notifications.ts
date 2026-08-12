// src/services/notifications.ts
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  addDoc,
  serverTimestamp,
  orderBy,
  getDocs,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase/config';

// ═══════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════

export type NotificationType = 
  | 'welcome' 
  | 'appointment' 
  | 'appointment_confirmed' 
  | 'appointment_cancelled' 
  | 'appointment_reminder'
  | 'message'
  | 'system'
  | 'verification';

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  createdAt: Timestamp;
  data?: any;
}

export interface NotificationStats {
  total: number;
  unread: number;
  read: number;
}

// ═══════════════════════════════════════════════════════
// REAL-TIME LISTENER - Get notifications for current user
// ═══════════════════════════════════════════════════════

export const subscribeToNotifications = (
  userId: string,
  callback: (notifications: Notification[]) => void,
  onError?: (error: Error) => void
) => {
  const q = query(
    collection(db, 'notifications'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const notifications: Notification[] = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Notification[];
      callback(notifications);
    },
    (error) => {
      console.error('Notifications subscription error:', error);
      onError?.(error);
    }
  );
};

// ═══════════════════════════════════════════════════════
// GET UNREAD COUNT ONLY (for badges) - FIXED EXPORT
// ═══════════════════════════════════════════════════════

export function subscribeToUnreadCount(
  userId: string,
  callback: (count: number) => void,
  onError?: (error: Error) => void
) {
  const q = query(
    collection(db, 'notifications'),
    where('userId', '==', userId),
    where('read', '==', false)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.size);
    },
    (error) => {
      console.error('Unread count subscription error:', error);
      onError?.(error);
    }
  );
}

// ═══════════════════════════════════════════════════════
// MARK SINGLE NOTIFICATION AS READ
// ═══════════════════════════════════════════════════════

export const markNotificationAsRead = async (notificationId: string): Promise<void> => {
  try {
    const ref = doc(db, 'notifications', notificationId);
    await updateDoc(ref, {
      read: true,
      readAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    throw error;
  }
};

// ═══════════════════════════════════════════════════════
// MARK ALL NOTIFICATIONS AS READ
// ═══════════════════════════════════════════════════════

export const markAllNotificationsAsRead = async (userId: string): Promise<void> => {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', userId),
      where('read', '==', false)
    );

    const snapshot = await getDocs(q);
    
    if (snapshot.empty) return;

    const batch = writeBatch(db);
    snapshot.docs.forEach((doc) => {
      batch.update(doc.ref, {
        read: true,
        readAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    throw error;
  }
};

// ═══════════════════════════════════════════════════════
// DELETE SINGLE NOTIFICATION
// ═══════════════════════════════════════════════════════

export const deleteNotification = async (notificationId: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (error) {
    console.error('Error deleting notification:', error);
    throw error;
  }
};

// ═══════════════════════════════════════════════════════
// DELETE ALL NOTIFICATIONS FOR USER
// ═══════════════════════════════════════════════════════

export const deleteAllNotifications = async (userId: string): Promise<void> => {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', userId)
    );

    const snapshot = await getDocs(q);
    
    if (snapshot.empty) return;

    const batch = writeBatch(db);
    snapshot.docs.forEach((doc) => {
      batch.delete(doc.ref);
    });

    await batch.commit();
  } catch (error) {
    console.error('Error deleting all notifications:', error);
    throw error;
  }
};

// ═══════════════════════════════════════════════════════
// CREATE NOTIFICATION (for internal use - admin/system)
// ═══════════════════════════════════════════════════════

export const createNotification = async (
  userId: string,
  title: string,
  message: string,
  type: NotificationType,
  data?: any
): Promise<string> => {
  try {
    const docRef = await addDoc(collection(db, 'notifications'), {
      userId,
      title,
      message,
      type,
      read: false,
      createdAt: serverTimestamp(),
      data: data || null,
    });
    return docRef.id;
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
};

// ═══════════════════════════════════════════════════════
// GET NOTIFICATION STATS
// ═══════════════════════════════════════════════════════

export const getNotificationStats = async (userId: string): Promise<NotificationStats> => {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', userId)
    );

    const snapshot = await getDocs(q);
    const total = snapshot.size;
    const unread = snapshot.docs.filter((doc) => !doc.data().read).length;

    return {
      total,
      unread,
      read: total - unread,
    };
  } catch (error) {
    console.error('Error getting notification stats:', error);
    throw error;
  }
};

// ═══════════════════════════════════════════════════════
// GET NOTIFICATIONS BY TYPE
// ═══════════════════════════════════════════════════════

export const getNotificationsByType = async (
  userId: string,
  type: NotificationType
): Promise<Notification[]> => {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', userId),
      where('type', '==', type),
      orderBy('createdAt', 'desc')
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Notification[];
  } catch (error) {
    console.error('Error getting notifications by type:', error);
    throw error;
  }
};

// ═══════════════════════════════════════════════════════
// DEFAULT EXPORT (optional)
// ═══════════════════════════════════════════════════════

export default {
  subscribeToNotifications,
  subscribeToUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  deleteAllNotifications,
  createNotification,
  getNotificationStats,
  getNotificationsByType,
};