// services/orderService.ts
import {
  addDoc,
  collection,
  deleteDoc,
  doc, getDoc,
  getDocs, orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where
} from 'firebase/firestore';
import type { OrderStatus } from '../constants/collections';
import { COLLECTIONS, ORDER_STATUS } from '../constants/collections';
import { auth, db } from '../firebaseConfig';

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  price: number;
}

export interface CreateOrderData {
  items: OrderItem[];
  totalAmount: number;
  orderType: 'dine-in' | 'takeout' | 'delivery';
  specialInstructions?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  referenceNumber?: string | null;
}

// Create notification function
const createNotification = async (userId: string, orderId: string, title: string, body: string) => {
  try {
    await addDoc(collection(db, 'notifications'), {
      userid: userId,  // lowercase to match index
      orderId,
      title,
      body,
      read: false,
      createdAt: serverTimestamp()
    });
    console.log(`📢 NOTIFICATION CREATED: ${title} for user ${userId}`);
  } catch (error) {
    console.error("Error creating notification:", error);
  }
};

export const createOrder = async (orderData: CreateOrderData) => {
  const user = auth.currentUser;
  if (!user) throw new Error('Must be logged in');

  const order = {
    ...orderData,
    customerId: user.uid,
    customerEmail: user.email,
    status: ORDER_STATUS.PENDING,
    orderNumber: `CLI-${Date.now().toString().slice(-6)}`,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  const orderRef = await addDoc(collection(db, COLLECTIONS.ORDERS), order);
  
  await addDoc(collection(db, COLLECTIONS.PAYMENTS), {
    orderId: orderRef.id,
    amount: orderData.totalAmount,
    paymentMethod: orderData.paymentMethod || 'cash',
    paymentStatus: orderData.paymentStatus || 'pending',
    referenceNumber: orderData.referenceNumber || null,
    status: orderData.paymentStatus === 'paid' ? 'paid' : 'pending',
    createdAt: serverTimestamp()
  });

  await addDoc(collection(db, COLLECTIONS.LOGS), {
    action: 'order_created',
    userId: user.uid,
    userEmail: user.email,
    orderId: orderRef.id,
    timestamp: serverTimestamp()
  });

  return { orderId: orderRef.id, orderNumber: order.orderNumber };
};

export const updateOrderStatus = async (orderId: string, newStatus: OrderStatus) => {
  const user = auth.currentUser;
  if (!user) throw new Error('Unauthorized');

  console.log(`📢 updateOrderStatus called: ${orderId} -> ${newStatus}`);

  const orderRef = doc(db, COLLECTIONS.ORDERS, orderId);
  const orderSnap = await getDoc(orderRef);
  const oldStatus = orderSnap.data()?.status;
  const customerId = orderSnap.data()?.customerId;
  const orderNumber = orderSnap.data()?.orderNumber;

  console.log(`Order details - CustomerId: ${customerId}, OrderNumber: ${orderNumber}`);

  await updateDoc(orderRef, {
    status: newStatus,
    updatedAt: serverTimestamp()
  });

  await addDoc(collection(db, COLLECTIONS.LOGS), {
    action: 'status_changed',
    userId: user.uid,
    userEmail: user.email,
    orderId,
    oldStatus,
    newStatus,
    timestamp: serverTimestamp()
  });

  // ============================================
  // CREATE NOTIFICATION FOR CUSTOMER
  // ============================================
  if (customerId) {
    let notificationTitle = '';
    let notificationBody = '';
    
    switch (newStatus) {
      case 'preparing':
        notificationTitle = `🍳 Order #${orderNumber}`;
        notificationBody = `Your order is now being prepared!`;
        break;
      case 'ready':
        notificationTitle = `✅ Order #${orderNumber} Ready!`;
        notificationBody = `Your order is ready for pickup!`;
        break;
      case 'completed':
        notificationTitle = `🎉 Order #${orderNumber}`;
        notificationBody = `Thank you for ordering! Enjoy your meal!`;
        break;
      case 'cancelled':
        notificationTitle = `❌ Order #${orderNumber}`;
        notificationBody = `Your order has been cancelled.`;
        break;
      default:
        notificationTitle = `📦 Order #${orderNumber}`;
        notificationBody = `Your order status is now ${newStatus}.`;
    }
    
    console.log(`📢 Creating notification for customer: ${customerId}`);
    await createNotification(customerId, orderId, notificationTitle, notificationBody);
    console.log(`✅ Notification created successfully!`);
  } else {
    console.log(`❌ No customerId found for order ${orderId}`);
  }
};

export const deleteOrder = async (orderId: string) => {
  const user = auth.currentUser;
  if (!user) throw new Error('Must be logged in');

  const orderRef = doc(db, COLLECTIONS.ORDERS, orderId);
  const orderSnap = await getDoc(orderRef);
  const orderData = orderSnap.data();
  
  if (!orderData) throw new Error('Order not found');
  
  if (orderData.status !== ORDER_STATUS.CANCELLED && orderData.status !== ORDER_STATUS.COMPLETED) {
    throw new Error('Only cancelled or completed orders can be deleted');
  }
  
  if (orderData.customerId !== user.uid) {
    throw new Error('You can only delete your own orders');
  }

  await deleteDoc(orderRef);
  
  const paymentsRef = collection(db, COLLECTIONS.PAYMENTS);
  const q = query(paymentsRef, where('orderId', '==', orderId));
  const paymentSnapshot = await getDocs(q);
  paymentSnapshot.forEach(async (paymentDoc) => {
    await deleteDoc(paymentDoc.ref);
  });

  await addDoc(collection(db, COLLECTIONS.LOGS), {
    action: 'order_deleted',
    userId: user.uid,
    userEmail: user.email,
    orderId,
    timestamp: serverTimestamp()
  });
};

export const getUserOrders = async () => {
  const user = auth.currentUser;
  if (!user) return [];

  const q = query(
    collection(db, COLLECTIONS.ORDERS),
    where('customerId', '==', user.uid),
    orderBy('createdAt', 'desc')
  );
  
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

export const getAllOrders = async () => {
  const user = auth.currentUser;
  if (!user) return [];

  const q = query(
    collection(db, COLLECTIONS.ORDERS),
    orderBy('createdAt', 'desc')
  );
  
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

export const cancelOrder = async (orderId: string) => {
  await updateOrderStatus(orderId, ORDER_STATUS.CANCELLED);
};