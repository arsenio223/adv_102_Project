// services/notificationService.ts
import { addDoc, collection, deleteDoc, getDocs, query, serverTimestamp, where } from 'firebase/firestore';
import { db } from '../firebaseConfig';

// Create notification
export const createNotification = async (userId: string, orderId: string, title: string, body: string) => {
  try {
    await addDoc(collection(db, 'notifications'), {
      userId: userId,
      orderId: orderId,
      title: title,
      body: body,
      read: false,
      createdAt: serverTimestamp()
    });
    console.log(`📢 Notification created: ${title}`);
  } catch (error) {
    console.error("Error creating notification:", error);
  }
};

// Delete all notifications for a specific order
export const deleteNotificationsByOrderId = async (orderId: string) => {
  try {
    const q = query(collection(db, 'notifications'), where('orderId', '==', orderId));
    const snapshot = await getDocs(q);
    
    for (const doc of snapshot.docs) {
      await deleteDoc(doc.ref);
      console.log(`🗑️ Deleted notification for order ${orderId}`);
    }
  } catch (error) {
    console.error("Error deleting notifications:", error);
  }
};

// Get notifications for a user
export const getNotificationsForUser = async (userId: string) => {
  try {
    const q = query(collection(db, 'notifications'), where('userId', '==', userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error getting notifications:", error);
    return [];
  }
};