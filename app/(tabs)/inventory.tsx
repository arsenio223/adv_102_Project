// app/(tabs)/inventory.tsx
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Modal,
    RefreshControl,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { Colors, Theme } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import {
    getAllInventory,
    getLowStockItems,
    InventoryItem,
    restockProduct,
    syncInventoryWithProducts
} from '../../services/inventoryService';

export default function InventoryScreen() {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lowStockItems, setLowStockItems] = useState<InventoryItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<InventoryItem | null>(null);
  const [restockQuantity, setRestockQuantity] = useState('');
  const [showRestockModal, setShowRestockModal] = useState(false);
  const { userRole } = useAuth();

  useEffect(() => {
    if (userRole === 'cashier') {
      loadInventory();
    }
  }, [userRole]);

  const loadInventory = async () => {
    setLoading(true);
    // Sync inventory with products collection first
    await syncInventoryWithProducts();
    const data = await getAllInventory();
    const lowStock = await getLowStockItems();
    setInventory(data);
    setLowStockItems(lowStock);
    setLoading(false);
    setRefreshing(false);
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadInventory();
  };

  const handleRestock = async () => {
    const quantity = parseInt(restockQuantity);
    if (isNaN(quantity) || quantity <= 0) {
      Alert.alert('Invalid Quantity', 'Please enter a valid quantity');
      return;
    }

    if (selectedProduct) {
      const success = await restockProduct(selectedProduct.productId, quantity);
      if (success) {
        Alert.alert('Success', `Restocked ${quantity} ${selectedProduct.productName}`);
        setShowRestockModal(false);
        setRestockQuantity('');
        loadInventory();
      } else {
        Alert.alert('Error', 'Failed to restock');
      }
    }
  };

  const getStockColor = (quantity: number) => {
    if (quantity <= 0) return Colors.light.error;
    if (quantity < 10) return Colors.light.warning;
    return Colors.light.success;
  };

  const getStockStatus = (quantity: number) => {
    if (quantity <= 0) return 'OUT OF STOCK';
    if (quantity < 10) return 'LOW STOCK';
    return 'IN STOCK';
  };

  const renderInventoryItem = ({ item }: { item: InventoryItem }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.productName}>{item.productName}</Text>
        <View style={[styles.stockBadge, { backgroundColor: getStockColor(item.quantity) + '20' }]}>
          <Text style={[styles.stockText, { color: getStockColor(item.quantity) }]}>
            {item.quantity} left
          </Text>
        </View>
      </View>
      
      <View style={styles.statusRow}>
        <Text style={[styles.statusText, { color: getStockColor(item.quantity) }]}>
          {getStockStatus(item.quantity)}
        </Text>
      </View>
      
      {item.lowStockAlert && (
        <View style={styles.lowStockWarning}>
          <Text style={styles.lowStockText}>⚠️ Low Stock! Please restock.</Text>
        </View>
      )}
      
      <TouchableOpacity 
        style={styles.restockButton}
        onPress={() => {
          setSelectedProduct(item);
          setShowRestockModal(true);
        }}
      >
        <Text style={styles.restockButtonText}>📦 Restock</Text>
      </TouchableOpacity>
    </View>
  );

  if (userRole !== 'cashier') {
    return (
      <View style={styles.unauthorizedContainer}>
        <Text style={styles.unauthorizedText}>🔒 Access Denied</Text>
        <Text style={styles.unauthorizedSubtext}>Inventory view is only for cashier/staff</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient colors={[Colors.light.primary, Colors.light.secondary]} style={styles.header}>
        <Text style={styles.headerTitle}>📦 Inventory Management</Text>
        <Text style={styles.headerSubtitle}>
          {lowStockItems.length} low stock item{lowStockItems.length !== 1 ? 's' : ''}
        </Text>
      </LinearGradient>

      {inventory.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyEmoji}>📦</Text>
          <Text style={styles.emptyText}>No inventory items</Text>
          <Text style={styles.emptySubtext}>Add products to products collection first</Text>
        </View>
      ) : (
        <FlatList
          data={inventory}
          renderItem={renderInventoryItem}
          keyExtractor={(item) => item.id!}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.light.primary]} />
          }
        />
      )}

      {/* Restock Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={showRestockModal}
        onRequestClose={() => setShowRestockModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Restock Product</Text>
            <Text style={styles.modalProduct}>{selectedProduct?.productName}</Text>
            <Text style={styles.modalCurrentStock}>Current Stock: {selectedProduct?.quantity}</Text>
            
            <TextInput
              style={styles.modalInput}
              placeholder="Enter quantity to add"
              keyboardType="numeric"
              value={restockQuantity}
              onChangeText={setRestockQuantity}
            />
            
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => {
                  setShowRestockModal(false);
                  setRestockQuantity('');
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]}
                onPress={handleRestock}
              >
                <Text style={styles.confirmButtonText}>Restock</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { padding: 20, paddingTop: 60, borderBottomLeftRadius: Theme.borderRadius.xl, borderBottomRightRadius: Theme.borderRadius.xl },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#fff' },
  headerSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.9)', marginTop: 4 },
  list: { padding: 15 },
  card: { backgroundColor: Colors.light.card, borderRadius: Theme.borderRadius.lg, padding: 15, marginBottom: 12, ...Theme.shadows.small },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  productName: { fontSize: 16, fontWeight: 'bold', color: Colors.light.text, flex: 1 },
  stockBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Theme.borderRadius.sm },
  stockText: { fontSize: 12, fontWeight: '600' },
  statusRow: { marginBottom: 8 },
  statusText: { fontSize: 12, fontWeight: '500' },
  lowStockWarning: { backgroundColor: Colors.light.warning + '20', padding: 8, borderRadius: Theme.borderRadius.sm, marginBottom: 10 },
  lowStockText: { color: Colors.light.warning, fontSize: 12, fontWeight: '500' },
  restockButton: { backgroundColor: Colors.light.primary, padding: 10, borderRadius: Theme.borderRadius.md, alignItems: 'center' },
  restockButtonText: { color: '#fff', fontWeight: 'bold' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  emptyEmoji: { fontSize: 60, marginBottom: 20 },
  emptyText: { fontSize: 20, fontWeight: 'bold', color: Colors.light.icon, marginBottom: 10 },
  emptySubtext: { fontSize: 14, color: Colors.light.icon, textAlign: 'center' },
  unauthorizedContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.light.background },
  unauthorizedText: { fontSize: 24, fontWeight: 'bold', color: Colors.light.error, marginBottom: 10 },
  unauthorizedSubtext: { fontSize: 16, color: Colors.light.icon },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContainer: { backgroundColor: Colors.light.card, borderRadius: Theme.borderRadius.xl, padding: 20, width: '85%', ...Theme.shadows.large },
  modalTitle: { fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginBottom: 15, color: Colors.light.text },
  modalProduct: { fontSize: 18, fontWeight: '600', textAlign: 'center', color: Colors.light.primary, marginBottom: 5 },
  modalCurrentStock: { fontSize: 14, textAlign: 'center', color: Colors.light.icon, marginBottom: 20 },
  modalInput: { backgroundColor: Colors.light.background, borderRadius: Theme.borderRadius.md, padding: 12, fontSize: 16, marginBottom: 20, borderWidth: 1, borderColor: Colors.light.border },
  modalButtons: { flexDirection: 'row', gap: 10 },
  modalButton: { flex: 1, padding: 12, borderRadius: Theme.borderRadius.md, alignItems: 'center' },
  cancelButton: { backgroundColor: Colors.light.background, borderWidth: 1, borderColor: Colors.light.border },
  cancelButtonText: { color: Colors.light.icon, fontWeight: '500' },
  confirmButton: { backgroundColor: Colors.light.primary },
  confirmButtonText: { color: '#fff', fontWeight: 'bold' },
});