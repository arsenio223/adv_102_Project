// app/(tabs)/kitchen.tsx
import { LinearGradient } from 'expo-linear-gradient';
import {
  collection,
  doc,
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
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { COLLECTIONS } from '../../constants/collections';
import { Colors, Theme } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebaseConfig';

export default function KitchenScreen() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const { userRole } = useAuth();

  useEffect(() => {
    if (userRole !== 'cashier') {
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, COLLECTIONS.ORDERS),
      where('status', 'in', ['pending', 'preparing']),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const ordersData = snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data() 
      }));
      setOrders(ordersData);
      setLoading(false);
    }, (error) => {
      console.error("Error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userRole]);

  const updateStatus = async (orderId: string, newStatus: string, orderNumber: string) => {
    setProcessingId(orderId);
    try {
      const orderRef = doc(db, COLLECTIONS.ORDERS, orderId);
      await updateDoc(orderRef, {
        status: newStatus,
        updatedAt: serverTimestamp()
      });
      Alert.alert('Success', `Order #${orderNumber} marked as ${newStatus}`);
    } catch (error) {
      Alert.alert('Error', 'Failed to update status');
    } finally {
      setProcessingId(null);
    }
  };

  const getStatusIcon = (status: string) => {
    return status === 'pending' ? '⏳' : '🍳';
  };

  const getStatusColor = (status: string) => {
    return status === 'pending' ? Colors.light.warning : '#3498db';
  };

  const renderOrder = ({ item }: { item: any }) => {
    const isProcessing = processingId === item.id;
    const isPending = item.status === 'pending';
    const isPreparing = item.status === 'preparing';
    
    return (
      <View style={styles.orderCard}>
        <View style={styles.orderHeader}>
          <Text style={styles.orderNumber}>#{item.orderNumber}</Text>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) + '20' }]}>
            <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>
              {getStatusIcon(item.status)} {item.status?.toUpperCase()}
            </Text>
          </View>
        </View>
        
        <Text style={styles.customerName}>Customer: {item.customerEmail?.split('@')[0] || 'Guest'}</Text>
        
        <View style={styles.divider} />
        
        <View style={styles.itemsContainer}>
          <Text style={styles.itemsTitle}>📝 Items:</Text>
          {item.items?.map((orderItem: any, idx: number) => (
            <View key={idx} style={styles.itemRow}>
              <Text style={styles.itemQuantity}>{orderItem.quantity}x</Text>
              <Text style={styles.itemName}>{orderItem.name}</Text>
            </View>
          ))}
        </View>
        
        <View style={styles.orderFooter}>
          <Text style={styles.orderType}>
            {item.orderType === 'takeout' ? '📦 Takeout' : 
             item.orderType === 'dine-in' ? '🍽️ Dine-in' : '🚚 Delivery'}
          </Text>
          <Text style={styles.totalAmount}>₱{item.totalAmount}</Text>
        </View>
        
        {isPending && (
          <TouchableOpacity 
            style={styles.prepareButton}
            onPress={() => updateStatus(item.id, 'preparing', item.orderNumber)}
            disabled={isProcessing}
          >
            <Text style={styles.buttonText}>
              {isProcessing ? 'Processing...' : '👨‍🍳 Start Preparing'}
            </Text>
          </TouchableOpacity>
        )}
        
        {isPreparing && (
          <TouchableOpacity 
            style={styles.readyButton}
            onPress={() => updateStatus(item.id, 'ready', item.orderNumber)}
            disabled={isProcessing}
          >
            <Text style={styles.buttonText}>
              {isProcessing ? 'Processing...' : '✅ Mark as Ready'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
      </View>
    );
  }

  if (userRole !== 'cashier') {
    return (
      <View style={styles.unauthorizedContainer}>
        <Text style={styles.unauthorizedText}>🔒 Access Denied</Text>
        <Text style={styles.unauthorizedSubtext}>Kitchen view is only for cashier/staff</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient colors={[Colors.light.primary, Colors.light.secondary]} style={styles.header}>
        <Text style={styles.headerTitle}>👨‍🍳 Kitchen</Text>
        <Text style={styles.headerSubtitle}>{orders.length} order{orders.length !== 1 ? 's' : ''} in progress</Text>
      </LinearGradient>
      
      {orders.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyEmoji}>✅</Text>
          <Text style={styles.emptyText}>No active orders</Text>
          <Text style={styles.emptySubtext}>Kitchen is clear!</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          renderItem={renderOrder}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { padding: 20, paddingTop: 60, borderBottomLeftRadius: Theme.borderRadius.xl, borderBottomRightRadius: Theme.borderRadius.xl },
  headerTitle: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  headerSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.9)', marginTop: 4 },
  list: { padding: 15 },
  orderCard: { backgroundColor: Colors.light.card, borderRadius: Theme.borderRadius.lg, padding: 15, marginBottom: 15, ...Theme.shadows.small },
  orderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  orderNumber: { fontSize: 18, fontWeight: 'bold', color: Colors.light.text },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Theme.borderRadius.sm },
  statusText: { fontSize: 12, fontWeight: 'bold' },
  customerName: { fontSize: 14, color: Colors.light.icon, marginBottom: 8 },
  divider: { height: 1, backgroundColor: Colors.light.border, marginVertical: 10 },
  itemsContainer: { marginBottom: 12 },
  itemsTitle: { fontSize: 14, fontWeight: 'bold', color: Colors.light.text, marginBottom: 8 },
  itemRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  itemQuantity: { width: 35, fontSize: 14, fontWeight: '600', color: Colors.light.primary },
  itemName: { flex: 1, fontSize: 14, color: Colors.light.text },
  orderFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: Colors.light.border },
  orderType: { fontSize: 12, color: Colors.light.icon },
  totalAmount: { fontSize: 16, fontWeight: 'bold', color: Colors.light.primary },
  prepareButton: { backgroundColor: '#3498db', padding: 14, borderRadius: Theme.borderRadius.md, alignItems: 'center', marginTop: 12 },
  readyButton: { backgroundColor: Colors.light.success, padding: 14, borderRadius: Theme.borderRadius.md, alignItems: 'center', marginTop: 12 },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  emptyEmoji: { fontSize: 60, marginBottom: 20 },
  emptyText: { fontSize: 20, fontWeight: 'bold', color: Colors.light.icon, marginBottom: 10 },
  emptySubtext: { fontSize: 14, color: Colors.light.icon, textAlign: 'center' },
  unauthorizedContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.light.background },
  unauthorizedText: { fontSize: 24, fontWeight: 'bold', color: Colors.light.error, marginBottom: 10 },
  unauthorizedSubtext: { fontSize: 16, color: Colors.light.icon },
});