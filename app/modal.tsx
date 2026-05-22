// app/modal.tsx
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { collection, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { useCart } from '../contexts/CartContext';
import { db } from '../firebaseConfig';
import { deductStock } from '../services/inventoryService';
import { createOrder } from '../services/orderService';

export default function CartModal() {
  const { cartItems, cartTotal, removeFromCart, updateQuantity, clearCart } = useCart();
  const [orderType, setOrderType] = useState<'dine-in' | 'takeout' | 'delivery'>('takeout');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [loading, setLoading] = useState(false);
  const [localTotal, setLocalTotal] = useState(0);
  
  // Payment related states
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'gcash'>('cash');
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentProof, setPaymentProof] = useState<string | null>(null);
  const [referenceNumber, setReferenceNumber] = useState('');
  const [showQRModal, setShowQRModal] = useState(false);

  useEffect(() => {
    setLocalTotal(cartTotal);
  }, [cartTotal]);

  const handleUpdateQuantity = (id: string, change: number) => {
    updateQuantity(id, change);
  };

  const handleRemoveItem = (id: string, name: string) => {
    Alert.alert(
      'Remove Item',
      `Remove "${name}" from your cart?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Remove', 
          style: 'destructive',
          onPress: () => {
            removeFromCart(id);
          }
        }
      ]
    );
  };

  const handleClearCart = () => {
    if (cartItems.length === 0) return;
    
    Alert.alert(
      'Clear Cart',
      'Remove all items from your cart?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Clear All', 
          style: 'destructive',
          onPress: () => {
            clearCart();
          }
        }
      ]
    );
  };

  // Convert image to base64
  const imageToBase64 = async (imageUri: string): Promise<string> => {
    console.log("Converting image to base64...");
    const response = await fetch(imageUri);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        console.log("Base64 conversion complete");
        resolve(reader.result as string);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  // Pick image for payment proof
  const pickPaymentProof = async () => {
    console.log("Pick payment proof pressed");
    
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Needed', 'Please grant permission to access your gallery');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.5,
    });

    console.log("Payment proof result:", result);

    if (!result.canceled) {
      setPaymentProof(result.assets[0].uri);
      Alert.alert('Success', 'Payment proof selected!');
    }
  };

  const handleCheckout = async () => {
    if (cartItems.length === 0) {
      Alert.alert('Error', 'Your cart is empty');
      return;
    }
    setShowPaymentModal(true);
  };

  // PROCESS ORDER - WITH STOCK DEDUCTION
  const processOrder = async () => {
    console.log("===== PROCESS ORDER STARTED =====");
    
    // Validate payment proof for GCash
    if (paymentMethod === 'gcash' && !paymentProof) {
      Alert.alert('Payment Required', 'Please upload your payment proof/screenshot');
      return;
    }

    if (paymentMethod === 'gcash' && !referenceNumber.trim()) {
      Alert.alert('Payment Required', 'Please enter your GCash reference number');
      return;
    }

    setLoading(true);
    setShowPaymentModal(false);
    
    try {
      console.log("Step 1: Preparing order items...");
      const orderItems = cartItems.map(item => ({
        productId: item.id,
        name: item.name,
        quantity: item.quantity,
        price: item.price
      }));

      const orderData = {
        items: orderItems,
        totalAmount: localTotal,
        orderType,
        specialInstructions,
        paymentMethod,
        paymentStatus: paymentMethod === 'cash' ? 'pending' : 'paid',
        referenceNumber: referenceNumber || null,
      };

      console.log("Step 2: Creating order...");
      const result = await createOrder(orderData);
      console.log("Order created:", result.orderId);
      
      // Save payment proof as BASE64 to Firestore
      if (paymentMethod === 'gcash' && paymentProof) {
        console.log("Step 3: Converting payment proof to base64...");
        const base64String = await imageToBase64(paymentProof);
        console.log("Base64 conversion done, length:", base64String.length);
        
        console.log("Step 4: Finding payment record...");
        const paymentsRef = collection(db, 'payments');
        const q = query(paymentsRef, where('orderId', '==', result.orderId));
        const snapshot = await getDocs(q);
        
        if (!snapshot.empty) {
          const paymentDoc = snapshot.docs[0];
          console.log("Step 5: Updating payment record with proof...");
          await updateDoc(doc(db, 'payments', paymentDoc.id), {
            proofBase64: base64String,
            paymentStatus: 'paid',
            status: 'paid',
            paidAt: new Date().toISOString()
          });
          console.log("✅ Payment proof saved to Firestore!");
        } else {
          console.log("Payment record not found!");
        }
      }
      
      // ============================================
      // NEW: DEDUCT STOCK FOR EACH ITEM ORDERED
      // ============================================
      console.log("Step 6: Deducting stock for ordered items...");
      for (const item of cartItems) {
        await deductStock(item.id, item.quantity);
        console.log(`✅ Stock deducted for ${item.name}: -${item.quantity}`);
      }
      
      console.log("Step 7: Clearing cart...");
      clearCart();
      setPaymentProof(null);
      setReferenceNumber('');
      
      Alert.alert(
        '🎉 Order Placed!',
        `Order #${result.orderNumber}\n\nPayment Method: ${paymentMethod.toUpperCase()}\nTotal: ₱${localTotal}\n\nTrack in "My Orders"`,
        [{ text: 'OK', onPress: () => router.back() }]
      );
      console.log("===== ORDER COMPLETED SUCCESSFULLY =====");
      
    } catch (error: any) {
      console.error("❌ Order error:", error);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  const renderCartItem = ({ item }: { item: any }) => {
    const itemTotal = item.price * item.quantity;
    
    return (
      <View style={styles.cartItem}>
        <View style={styles.itemInfo}>
          <Text style={styles.itemName}>{item.name}</Text>
          <Text style={styles.itemPrice}>₱{item.price} each</Text>
        </View>
        
        <View style={styles.quantityControls}>
          <TouchableOpacity 
            onPress={() => handleUpdateQuantity(item.id, -1)} 
            style={styles.qtyButton}
          >
            <Text style={styles.qtyButtonText}>−</Text>
          </TouchableOpacity>
          
          <Text style={styles.quantity}>{item.quantity}</Text>
          
          <TouchableOpacity 
            onPress={() => handleUpdateQuantity(item.id, 1)} 
            style={styles.qtyButton}
          >
            <Text style={styles.qtyButtonText}>+</Text>
          </TouchableOpacity>
          
          <Text style={styles.itemTotal}>₱{itemTotal}</Text>
          
          <TouchableOpacity 
            onPress={() => handleRemoveItem(item.id, item.name)} 
            style={styles.removeButton}
          >
            <Text style={styles.removeButtonText}>🗑️</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // QR Code Modal
  const QRModal = () => (
    <Modal
      animationType="slide"
      transparent={true}
      visible={showQRModal}
      onRequestClose={() => setShowQRModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.qrModalContainer}>
          <Text style={styles.modalTitle}>📱 GCash Payment</Text>
          <Text style={styles.qrSubtitle}>Scan this QR Code to pay</Text>
          
          <View style={styles.qrCodeContainer}>
            <Image 
              source={require('../assets/gcash-qr.png')} 
              style={styles.qrCode}
              defaultSource={require('../assets/gcash-qr.png')}
            />
            <Text style={styles.qrNote}>Transfer fees may apply</Text>
          </View>
          
          <View style={styles.gcashDetails}>
            <Text style={styles.gcashLabel}>GCash Account:</Text>
            <Text style={styles.gcashName}>MY**S G. 🚀</Text>
            <Text style={styles.gcashNumber}>Mobile No.: +63 985 438 ****</Text>
            <Text style={styles.gcashUserId}>User ID: ****4W83VA</Text>
          </View>
          
          <Text style={styles.instructionText}>
            Specify an amount upon scanning your QR code. Add amount equal to your total: ₱{localTotal}
          </Text>
          
          <TouchableOpacity
            style={styles.closeQRButton}
            onPress={() => setShowQRModal(false)}
          >
            <Text style={styles.closeQRButtonText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  // Payment Method Modal
  const PaymentMethodModal = () => (
    <Modal
      animationType="slide"
      transparent={true}
      visible={showPaymentModal}
      onRequestClose={() => setShowPaymentModal(false)}
    >
      <View style={styles.modalOverlay}>
        <ScrollView contentContainerStyle={styles.modalContainer}>
          <Text style={styles.modalTitle}>Select Payment Method</Text>
          <Text style={styles.modalSubtitle}>Total Amount: ₱{localTotal}</Text>

          <TouchableOpacity
            style={[styles.paymentOption, paymentMethod === 'cash' && styles.paymentOptionActive]}
            onPress={() => setPaymentMethod('cash')}
          >
            <Text style={styles.paymentOptionEmoji}>💵</Text>
            <View style={styles.paymentOptionTextContainer}>
              <Text style={styles.paymentOptionTitle}>Cash</Text>
              <Text style={styles.paymentOptionDesc}>Pay when you pickup/receive</Text>
            </View>
            {paymentMethod === 'cash' && <Text style={styles.checkMark}>✓</Text>}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.paymentOption, paymentMethod === 'gcash' && styles.paymentOptionActive]}
            onPress={() => setPaymentMethod('gcash')}
          >
            <Text style={styles.paymentOptionEmoji}>📱</Text>
            <View style={styles.paymentOptionTextContainer}>
              <Text style={styles.paymentOptionTitle}>GCash</Text>
              <Text style={styles.paymentOptionDesc}>Pay via GCash</Text>
            </View>
            {paymentMethod === 'gcash' && <Text style={styles.checkMark}>✓</Text>}
          </TouchableOpacity>

          {paymentMethod === 'gcash' && (
            <View style={styles.paymentDetailsContainer}>
              <TouchableOpacity style={styles.viewQRButton} onPress={() => setShowQRModal(true)}>
                <Text style={styles.viewQRButtonText}>📱 View GCash QR Code</Text>
              </TouchableOpacity>
              
              <Text style={styles.dividerText}>OR</Text>
              
              <Text style={styles.uploadLabel}>Upload Payment Screenshot:</Text>
              
              <TouchableOpacity style={styles.uploadButton} onPress={pickPaymentProof}>
                <Text style={styles.uploadButtonText}>
                  {paymentProof ? '✅ Payment Proof Selected' : '📷 Select Payment Proof'}
                </Text>
              </TouchableOpacity>

              <TextInput
                style={styles.referenceInput}
                placeholder="Enter GCash Reference Number"
                placeholderTextColor="#999"
                value={referenceNumber}
                onChangeText={setReferenceNumber}
              />
            </View>
          )}

          <View style={styles.modalButtons}>
            <TouchableOpacity
              style={[styles.modalButton, styles.cancelModalButton]}
              onPress={() => setShowPaymentModal(false)}
            >
              <Text style={styles.cancelModalButtonText}>Cancel</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.modalButton, styles.confirmModalButton]}
              onPress={processOrder}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.confirmModalButtonText}>Confirm Order</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );

  if (cartItems.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyEmoji}>🛒</Text>
        <Text style={styles.emptyText}>Your cart is empty</Text>
        <Text style={styles.emptySubtext}>Add some delicious food!</Text>
        <TouchableOpacity style={styles.shopButton} onPress={() => router.back()}>
          <Text style={styles.shopButtonText}>Browse Menu</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <PaymentMethodModal />
      <QRModal />
      
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🛒 Your Cart</Text>
        <View style={styles.headerButtons}>
          <TouchableOpacity onPress={handleClearCart} style={styles.clearAllButton}>
            <Text style={styles.clearAllText}>Clear All</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.back()} style={styles.closeButton}>
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={cartItems}
        renderItem={renderCartItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.cartList}
        showsVerticalScrollIndicator={false}
      />

      <View style={styles.orderTypeContainer}>
        <Text style={styles.sectionTitle}>Order Type</Text>
        <View style={styles.orderTypeButtons}>
          <TouchableOpacity
            style={[styles.orderTypeButton, orderType === 'takeout' && styles.orderTypeActive]}
            onPress={() => setOrderType('takeout')}
          >
            <Text style={[styles.orderTypeText, orderType === 'takeout' && styles.orderTypeTextActive]}>📦 Takeout</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.orderTypeButton, orderType === 'dine-in' && styles.orderTypeActive]}
            onPress={() => setOrderType('dine-in')}
          >
            <Text style={[styles.orderTypeText, orderType === 'dine-in' && styles.orderTypeTextActive]}>🍽️ Dine-in</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.orderTypeButton, orderType === 'delivery' && styles.orderTypeActive]}
            onPress={() => setOrderType('delivery')}
          >
            <Text style={[styles.orderTypeText, orderType === 'delivery' && styles.orderTypeTextActive]}>🚚 Delivery</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.instructionsContainer}>
        <Text style={styles.sectionTitle}>Special Instructions</Text>
        <TextInput
          style={styles.instructionsInput}
          placeholder="e.g., Extra gravy, less spicy..."
          placeholderTextColor="#999"
          value={specialInstructions}
          onChangeText={setSpecialInstructions}
          multiline
        />
      </View>

      <View style={styles.footer}>
        <View style={styles.totalContainer}>
          <Text style={styles.totalLabel}>Total Amount</Text>
          <Text style={styles.totalAmount}>₱{localTotal}</Text>
        </View>
        <TouchableOpacity
          style={styles.checkoutButton}
          onPress={handleCheckout}
          disabled={loading}
        >
          <Text style={styles.checkoutButtonText}>Proceed to Payment</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, backgroundColor: '#e67e22', paddingTop: 60 },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#fff' },
  headerButtons: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  clearAllButton: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  clearAllText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  closeButton: { padding: 5 },
  closeButtonText: { fontSize: 24, color: '#fff', fontWeight: 'bold' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  emptyEmoji: { fontSize: 80, marginBottom: 20 },
  emptyText: { fontSize: 22, fontWeight: 'bold', color: '#999', marginBottom: 10 },
  emptySubtext: { fontSize: 14, color: '#bbb', marginBottom: 30 },
  shopButton: { backgroundColor: '#e67e22', paddingHorizontal: 30, paddingVertical: 12, borderRadius: 25 },
  shopButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  cartList: { padding: 15 },
  cartItem: { backgroundColor: '#fff', borderRadius: 12, padding: 15, marginBottom: 10 },
  itemInfo: { marginBottom: 10 },
  itemName: { fontSize: 16, fontWeight: '600', color: '#333', marginBottom: 4 },
  itemPrice: { fontSize: 12, color: '#999' },
  quantityControls: { flexDirection: 'row', alignItems: 'center' },
  qtyButton: { width: 36, height: 36, backgroundColor: '#f0f0f0', borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  qtyButtonText: { fontSize: 20, fontWeight: 'bold', color: '#e67e22' },
  quantity: { fontSize: 16, fontWeight: 'bold', minWidth: 40, textAlign: 'center' },
  itemTotal: { fontSize: 16, fontWeight: 'bold', color: '#e67e22', marginLeft: 'auto', marginRight: 12 },
  removeButton: { width: 36, height: 36, backgroundColor: '#fee', borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  removeButtonText: { fontSize: 16 },
  orderTypeContainer: { padding: 15, backgroundColor: '#fff', marginTop: 10 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 10, color: '#333' },
  orderTypeButtons: { flexDirection: 'row', gap: 10 },
  orderTypeButton: { flex: 1, padding: 12, backgroundColor: '#f5f5f5', borderRadius: 8, alignItems: 'center', marginHorizontal: 4 },
  orderTypeActive: { backgroundColor: '#e67e22' },
  orderTypeText: { color: '#666', fontSize: 13 },
  orderTypeTextActive: { color: '#fff', fontWeight: 'bold' },
  instructionsContainer: { padding: 15, backgroundColor: '#fff', marginTop: 10 },
  instructionsInput: { backgroundColor: '#f5f5f5', borderRadius: 8, padding: 12, minHeight: 80, textAlignVertical: 'top', fontSize: 14 },
  footer: { padding: 20, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#eee' },
  totalContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  totalLabel: { fontSize: 14, color: '#666' },
  totalAmount: { fontSize: 28, fontWeight: 'bold', color: '#e67e22' },
  checkoutButton: { backgroundColor: '#e67e22', padding: 16, borderRadius: 12, alignItems: 'center' },
  checkoutButtonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  // Modal styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContainer: { backgroundColor: '#fff', borderRadius: 20, padding: 20, width: '90%' },
  modalTitle: { fontSize: 22, fontWeight: 'bold', textAlign: 'center', marginBottom: 10, color: '#333' },
  modalSubtitle: { fontSize: 18, textAlign: 'center', marginBottom: 20, color: '#e67e22', fontWeight: 'bold' },
  paymentOption: { flexDirection: 'row', alignItems: 'center', padding: 15, borderWidth: 1, borderColor: '#eee', borderRadius: 12, marginBottom: 10, backgroundColor: '#f9f9f9' },
  paymentOptionActive: { borderColor: '#e67e22', backgroundColor: '#fff8e7' },
  paymentOptionEmoji: { fontSize: 30, marginRight: 15 },
  paymentOptionTextContainer: { flex: 1 },
  paymentOptionTitle: { fontSize: 16, fontWeight: 'bold', color: '#333' },
  paymentOptionDesc: { fontSize: 12, color: '#666', marginTop: 2 },
  checkMark: { fontSize: 20, color: '#e67e22', fontWeight: 'bold' },
  paymentDetailsContainer: { backgroundColor: '#f5f5f5', borderRadius: 12, padding: 15, marginTop: 10, marginBottom: 15 },
  viewQRButton: { backgroundColor: '#e67e22', padding: 12, borderRadius: 8, alignItems: 'center', marginBottom: 10 },
  viewQRButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  dividerText: { textAlign: 'center', color: '#999', marginVertical: 10 },
  uploadLabel: { fontSize: 14, color: '#333', marginBottom: 8, fontWeight: '500' },
  uploadButton: { backgroundColor: '#3498db', padding: 12, borderRadius: 8, alignItems: 'center', marginBottom: 10 },
  uploadButtonText: { color: '#fff', fontWeight: 'bold' },
  referenceInput: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, fontSize: 14 },
  modalButtons: { flexDirection: 'row', gap: 10, marginTop: 15 },
  modalButton: { flex: 1, padding: 14, borderRadius: 10, alignItems: 'center' },
  cancelModalButton: { backgroundColor: '#f5f5f5', borderWidth: 1, borderColor: '#ddd' },
  cancelModalButtonText: { color: '#666', fontWeight: 'bold' },
  confirmModalButton: { backgroundColor: '#e67e22' },
  confirmModalButtonText: { color: '#fff', fontWeight: 'bold' },
  // QR Modal styles
  qrModalContainer: { backgroundColor: '#fff', borderRadius: 20, padding: 20, width: '90%', alignItems: 'center' },
  qrSubtitle: { fontSize: 14, color: '#666', marginBottom: 20 },
  qrCodeContainer: { alignItems: 'center', marginBottom: 20 },
  qrCode: { width: 200, height: 200, borderRadius: 10, marginBottom: 10 },
  qrNote: { fontSize: 12, color: '#999' },
  gcashDetails: { backgroundColor: '#f5f5f5', padding: 15, borderRadius: 10, width: '100%', marginBottom: 15 },
  gcashLabel: { fontSize: 14, fontWeight: 'bold', color: '#333', marginBottom: 5 },
  gcashName: { fontSize: 16, color: '#e67e22', fontWeight: 'bold', marginBottom: 3 },
  gcashNumber: { fontSize: 14, color: '#555', marginBottom: 3 },
  gcashUserId: { fontSize: 12, color: '#777' },
  instructionText: { fontSize: 12, color: '#666', textAlign: 'center', marginBottom: 20 },
  closeQRButton: { backgroundColor: '#e67e22', paddingHorizontal: 30, paddingVertical: 12, borderRadius: 25 },
  closeQRButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});