// app/(tabs)/orders.tsx
import { LinearGradient } from 'expo-linear-gradient';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where
} from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { Colors, Theme } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { auth, db } from '../../firebaseConfig';

export default function OrdersScreen() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { userRole } = useAuth();
  const userId = auth.currentUser?.uid;
  
  const [proofModalVisible, setProofModalVisible] = useState(false);
  const [selectedProof, setSelectedProof] = useState<string | null>(null);

  useEffect(() => {
    if (!userId && userRole !== 'cashier') {
      setLoading(false);
      return;
    }

    let q;
    if (userRole === 'cashier') {
      q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    } else {
      q = query(collection(db, 'orders'), where('customerId', '==', userId), orderBy('createdAt', 'desc'));
    }
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const ordersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setOrders(ordersData);
      setLoading(false);
    }, (error) => {
      console.error("Error:", error);
      setLoading(false);
    });
    
    return () => unsubscribe();
  }, [userRole, userId]);

  // DELETE ORDER
  const deleteOrder = async (orderId: string, orderNumber: string) => {
    console.log("===== DELETE BUTTON CLICKED =====");
    console.log("Order ID:", orderId);
    
    try {
      await deleteDoc(doc(db, 'orders', orderId));
      console.log("✅ Order deleted");
      
      const paymentsRef = collection(db, 'payments');
      const q = query(paymentsRef, where('orderId', '==', orderId));
      const paymentSnapshot = await getDocs(q);
      paymentSnapshot.forEach(async (paymentDoc) => {
        await deleteDoc(paymentDoc.ref);
      });
      
      Alert.alert('Success', `Order #${orderNumber} deleted`);
    } catch (error: any) {
      console.error("Delete error:", error);
      Alert.alert('Error', error.message);
    }
    
  };

  // RECEIVE ORDER
  const receiveOrder = async (orderId: string, orderNumber: string) => {
    console.log("===== RECEIVE ORDER CALLED =====");
    console.log("Order ID:", orderId);
    
    try {
      const orderRef = doc(db, 'orders', orderId);
      await updateDoc(orderRef, {
        status: 'completed',
        updatedAt: serverTimestamp()
      });
      console.log("✅ UPDATE SUCCESSFUL!");
      Alert.alert('Thank You!', 'Enjoy your meal! 🍗');
    } catch (error: any) {
      console.error("❌ ERROR:", error);
      Alert.alert('Error', error.message);
    }
  };

  // UPDATE STATUS
  const updateStatus = async (orderId: string, newStatus: string, orderNumber: string) => {
    try {
      const orderRef = doc(db, 'orders', orderId);
      const orderSnap = await getDoc(orderRef);
      const customerId = orderSnap.data()?.customerId;
      
      await updateDoc(orderRef, {
        status: newStatus,
        updatedAt: serverTimestamp()
      });
      
      if (customerId) {
        await addDoc(collection(db, 'notifications'), {
          userId: customerId,
          orderId: orderId,
          title: `🍳 Order #${orderNumber} Update`,
          body: `Your order is now ${newStatus}!`,
          read: false,
          createdAt: serverTimestamp()
        });
      }
      
      Alert.alert('Success', `Order #${orderNumber} is now ${newStatus}`);
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  // ============================================
  // CANCEL ORDER - DIRECT FIREBASE UPDATE
  // ============================================
  const cancelOrderNow = async (orderId: string, orderNumber: string) => {
    console.log("===== CANCEL ORDER DIRECT =====");
    console.log("Order ID:", orderId);
    console.log("Order Number:", orderNumber);
    
    try {
      // Direct update without any confirmation
      const orderRef = doc(db, 'orders', orderId);
      await updateDoc(orderRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp()
      });
      console.log("✅ Order cancelled successfully!");
      
      // Send notification
      const orderDoc = await getDoc(orderRef);
      const customerId = orderDoc.data()?.customerId;
      if (customerId) {
        await addDoc(collection(db, 'notifications'), {
          userId: customerId,
          orderId: orderId,
          title: `❌ Order #${orderNumber} Cancelled`,
          body: `Your order has been cancelled.`,
          read: false,
          createdAt: serverTimestamp()
        });
      }
      
      Alert.alert('Success', `Order #${orderNumber} cancelled`);
    } catch (error: any) {
      console.error("Cancel error:", error);
      Alert.alert('Error', error.message);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return Colors.light.warning;
      case 'preparing': return '#3498db';
      case 'ready': return Colors.light.success;
      case 'completed': return Colors.light.success;
      case 'cancelled': return Colors.light.error;
      default: return Colors.light.icon;
    }
  };

  const getPaymentInfo = (paymentMethod: string, paymentStatus: string) => {
    if (paymentMethod === 'gcash') {
      return { 
        icon: '📱', 
        text: 'GCash', 
        color: '#006B3F',
        status: paymentStatus === 'paid' ? '✅ Paid' : '⏳ Pending'
      };
    } else {
      return { 
        icon: '💵', 
        text: 'Cash', 
        color: '#27ae60',
        status: '💰 Pay on Pickup'
      };
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'Just now';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleString();
  };

  const getPaymentProof = async (orderId: string) => {
    try {
      const paymentsRef = collection(db, 'payments');
      const q = query(paymentsRef, where('orderId', '==', orderId));
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        const proofBase64 = snapshot.docs[0].data().proofBase64;
        if (proofBase64) {
          setSelectedProof(proofBase64);
          setProofModalVisible(true);
        } else {
          Alert.alert('No Proof', 'No payment proof uploaded for this order.');
        }
      }
    } catch (error) {
      Alert.alert('Error', 'Could not load payment proof');
    }
  };

  const renderOrder = ({ item }: { item: any }) => {
    const isCashier = userRole === 'cashier';
    const status = item.status || 'pending';
    const paymentInfo = getPaymentInfo(item.paymentMethod, item.paymentStatus);
    
    return (
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.number}>#{item.orderNumber}</Text>
          {isCashier && (
            <View style={styles.customerBadge}>
              <Text style={styles.customer}>{item.customerEmail?.split('@')[0]}</Text>
            </View>
          )}
          <View style={[styles.badge, { backgroundColor: getStatusColor(status) }]}>
            <Text style={styles.badgeText}>{status.toUpperCase()}</Text>
          </View>
        </View>
        
        <Text style={styles.date}>{formatDate(item.createdAt)}</Text>
        
        {item.items?.map((i: any, idx: number) => (
          <Text key={idx} style={styles.item}>• {i.quantity}x {i.name} - ₱{i.price * i.quantity}</Text>
        ))}
        
        <View style={styles.paymentRow}>
          <View style={styles.paymentBadge}>
            <Text style={[styles.paymentText, { color: paymentInfo.color }]}>
              {paymentInfo.icon} {paymentInfo.text}
            </Text>
          </View>
          <Text style={styles.paymentStatusText}>{paymentInfo.status}</Text>
        </View>
        
        <Text style={styles.total}>Total: ₱{item.totalAmount}</Text>
        
        {isCashier && item.paymentMethod === 'gcash' && (
          <TouchableOpacity style={styles.viewProofButton} onPress={() => getPaymentProof(item.id)}>
            <Text style={styles.viewProofButtonText}>📸 View Payment Proof</Text>
          </TouchableOpacity>
        )}
        
        {isCashier && status === 'pending' && (
          <TouchableOpacity style={styles.btnOrange} onPress={() => updateStatus(item.id, 'preparing', item.orderNumber)}>
            <Text style={styles.btnText}>👨‍🍳 Start Preparing</Text>
          </TouchableOpacity>
        )}
        
        {isCashier && status === 'preparing' && (
          <TouchableOpacity style={styles.btnGreen} onPress={() => updateStatus(item.id, 'ready', item.orderNumber)}>
            <Text style={styles.btnText}>✅ Mark as Ready</Text>
          </TouchableOpacity>
        )}
        
        {isCashier && (
          <TouchableOpacity style={styles.btnRed} onPress={() => deleteOrder(item.id, item.orderNumber)}>
            <Text style={styles.btnText}>🗑️ Delete Order</Text>
          </TouchableOpacity>
        )}
        
        {!isCashier && status === 'ready' && (
          <TouchableOpacity style={styles.btnReceive} onPress={() => receiveOrder(item.id, item.orderNumber)}>
            <Text style={styles.btnText}>📦 RECEIVE ORDER</Text>
          </TouchableOpacity>
        )}
        
        {!isCashier && (status === 'completed' || status === 'cancelled') && (
          <TouchableOpacity style={styles.btnRed} onPress={() => deleteOrder(item.id, item.orderNumber)}>
            <Text style={styles.btnText}>🗑️ Delete Order</Text>
          </TouchableOpacity>
        )}
        
        {/* CANCEL BUTTON - USING NEW DIRECT FUNCTION */}
        {isCashier && status === 'pending' && (
          <TouchableOpacity 
            style={styles.btnCancel}
            onPress={() => cancelOrderNow(item.id, item.orderNumber)}
          >
            <Text style={styles.btnText}>❌ Cancel Order</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Modal
        animationType="slide"
        transparent={true}
        visible={proofModalVisible}
        onRequestClose={() => setProofModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>📸 Payment Proof</Text>
            {selectedProof ? (
              <Image source={{ uri: selectedProof }} style={styles.proofImage} />
            ) : (
              <Text style={styles.modalMessage}>No image available</Text>
            )}
            <TouchableOpacity style={styles.closeModalButton} onPress={() => setProofModalVisible(false)}>
              <Text style={styles.closeModalButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <LinearGradient colors={[Colors.light.primary, Colors.light.secondary]} style={styles.header}>
        <Text style={styles.headerTitle}>{userRole === 'cashier' ? 'All Orders' : 'My Orders'}</Text>
        <Text style={styles.headerSub}>{orders.length} orders</Text>
      </LinearGradient>
      <FlatList
        data={orders}
        renderItem={renderOrder}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 15 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { padding: 20, paddingTop: 60, borderBottomLeftRadius: Theme.borderRadius.xl, borderBottomRightRadius: Theme.borderRadius.xl },
  headerTitle: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  headerSub: { fontSize: 14, color: 'rgba(255,255,255,0.9)', marginTop: 4 },
  card: { backgroundColor: Colors.light.card, borderRadius: Theme.borderRadius.lg, padding: 15, marginBottom: 12, ...Theme.shadows.small },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 },
  number: { fontSize: 16, fontWeight: 'bold', color: Colors.light.text },
  customerBadge: { backgroundColor: Colors.light.background, paddingHorizontal: 8, paddingVertical: 2, borderRadius: Theme.borderRadius.sm },
  customer: { fontSize: 12, color: Colors.light.primary, fontWeight: '500' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Theme.borderRadius.sm },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  date: { fontSize: 12, color: Colors.light.icon, marginBottom: 10 },
  item: { fontSize: 14, color: Colors.light.text, marginBottom: 4 },
  paymentRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 4 },
  paymentBadge: { backgroundColor: Colors.light.background, paddingHorizontal: 8, paddingVertical: 4, borderRadius: Theme.borderRadius.sm },
  paymentText: { fontSize: 12, fontWeight: '600' },
  paymentStatusText: { fontSize: 11, color: Colors.light.icon },
  total: { fontSize: 16, fontWeight: 'bold', color: Colors.light.primary, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: Colors.light.border },
  btnOrange: { backgroundColor: Colors.light.warning, padding: 12, borderRadius: Theme.borderRadius.md, alignItems: 'center', marginTop: 10 },
  btnGreen: { backgroundColor: Colors.light.success, padding: 12, borderRadius: Theme.borderRadius.md, alignItems: 'center', marginTop: 10 },
  btnRed: { backgroundColor: Colors.light.error, padding: 12, borderRadius: Theme.borderRadius.md, alignItems: 'center', marginTop: 10 },
  btnReceive: { backgroundColor: Colors.light.success, padding: 12, borderRadius: Theme.borderRadius.md, alignItems: 'center', marginTop: 10 },
  btnCancel: { backgroundColor: '#8B0000', padding: 12, borderRadius: Theme.borderRadius.md, alignItems: 'center', marginTop: 10 },
  btnText: { color: '#fff', fontWeight: 'bold' },
  viewProofButton: { backgroundColor: '#8B5CF6', padding: 12, borderRadius: Theme.borderRadius.md, alignItems: 'center', marginTop: 10 },
  viewProofButtonText: { color: '#fff', fontWeight: 'bold' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContainer: { backgroundColor: Colors.light.card, borderRadius: Theme.borderRadius.xl, padding: 20, width: '90%', alignItems: 'center', ...Theme.shadows.large },
  modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 15, color: Colors.light.text },
  proofImage: { width: '100%', height: 400, borderRadius: Theme.borderRadius.lg, resizeMode: 'contain', marginBottom: 15 },
  modalMessage: { fontSize: 16, textAlign: 'center', marginBottom: 20, color: Colors.light.icon },
  closeModalButton: { backgroundColor: Colors.light.primary, paddingHorizontal: 30, paddingVertical: 12, borderRadius: Theme.borderRadius.md, minWidth: 100, alignItems: 'center' },
  closeModalButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
});