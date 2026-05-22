// app/(tabs)/menu.tsx
import { router } from 'expo-router';
import { collection, onSnapshot } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { Colors, Theme } from '../../constants/theme';
import { useCart } from '../../contexts/CartContext';
import { db } from '../../firebaseConfig';
import { getProducts, loadProducts, Product } from '../../services/productService';

export default function MenuScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [stockData, setStockData] = useState<{[key: string]: number}>({});
  const { addToCart, cartCount, cartItems } = useCart();

  useEffect(() => {
    loadProductsFromFirebase();
  }, []);

  const loadProductsFromFirebase = async () => {
    setLoading(true);
    try {
      await loadProducts();
      const data = await getProducts();
      setProducts(data);
      
      // Set up real-time listener for inventory
      setupInventoryListener();
      
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // ============================================
  // REAL-TIME INVENTORY LISTENER
  // ============================================
  const setupInventoryListener = () => {
    try {
      const inventoryRef = collection(db, 'inventory');
      
      const unsubscribe = onSnapshot(inventoryRef, (snapshot) => {
        const newStockData: {[key: string]: number} = {};
        
        snapshot.docs.forEach(doc => {
          const data = doc.data();
          const productId = data.productId;
          const quantity = data.quantity || 0;
          if (productId) {
            newStockData[productId] = quantity;
          }
        });
        
        console.log("📦 Real-time inventory update:", newStockData);
        setStockData(newStockData);
      }, (error) => {
        console.error("Inventory listener error:", error);
      });
      
      return () => unsubscribe();
    } catch (error) {
      console.error("Error setting up inventory listener:", error);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadProductsFromFirebase();
  };

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getProductPrice = (product: Product): number => {
    if (typeof product.price === 'number') return product.price;
    if (typeof product.price === 'string') return parseFloat(product.price);
    return 0;
  };

  // Get current quantity in cart for a product
  const getCartQuantity = (productId: string): number => {
    const cartItem = cartItems.find(item => item.id === productId);
    return cartItem ? cartItem.quantity : 0;
  };

  // Calculate remaining available stock
  const getRemainingStock = (productId: string): number => {
    const totalStock = stockData[productId] || 0;
    const cartQty = getCartQuantity(productId);
    return totalStock - cartQty;
  };

  const handleAddToCart = (product: Product) => {
    const price = getProductPrice(product);
    const currentStock = stockData[product.id!] || 0;
    const cartQty = getCartQuantity(product.id!);
    const remainingStock = currentStock - cartQty;
    
    // Check if out of stock
    if (currentStock <= 0) {
      Alert.alert('Out of Stock', `${product.name} is currently out of stock.`);
      return;
    }
    
    // Check if trying to add more than available
    if (remainingStock <= 0) {
      Alert.alert('Insufficient Stock', `Only ${currentStock} available. You already have ${cartQty} in cart.`);
      return;
    }
    
    addToCart({
      id: product.id!,
      name: product.name,
      price: price,
      quantity: 1
    });
    
    Alert.alert('Added!', `${product.name} added to cart`, [
      { text: 'OK', style: 'cancel' },
      { text: 'View Cart', onPress: () => router.push('/modal') }
    ]);
  };

  const getStockStatus = (productId: string) => {
    const totalStock = stockData[productId] || 0;
    const cartQty = getCartQuantity(productId);
    const remainingStock = totalStock - cartQty;
    
    if (totalStock <= 0) {
      return { text: 'OUT OF STOCK', color: Colors.light.error, icon: '❌', disabled: true };
    }
    if (remainingStock <= 0) {
      return { text: `Max reached (${cartQty}/${totalStock})`, color: Colors.light.error, icon: '⚠️', disabled: true };
    }
    if (remainingStock < 10) {
      return { text: `Only ${remainingStock} left!`, color: Colors.light.warning, icon: '⚠️', disabled: false };
    }
    return { text: `${remainingStock} available`, color: Colors.light.success, icon: '📦', disabled: false };
  };

  const renderProduct = ({ item }: { item: Product }) => {
    const price = getProductPrice(item);
    const totalStock = stockData[item.id!] || 0;
    const cartQty = getCartQuantity(item.id!);
    const stockStatus = getStockStatus(item.id!);
    const isDisabled = stockStatus.disabled || totalStock <= 0;
    
    return (
      <View style={[styles.productCard, isDisabled && styles.outOfStockCard]}>
        <View style={styles.productInfo}>
          <Text style={styles.productName}>{item.name}</Text>
          <Text style={styles.productDescription}>{item.description}</Text>
          <View style={styles.priceRow}>
            <Text style={styles.productPrice}>₱{price}</Text>
            <Text style={styles.productPrep}>⏱️ {item.prepTime || 10} mins</Text>
          </View>
          <View style={styles.stockRow}>
            <Text style={[styles.stockText, { color: stockStatus.color }]}>
              {stockStatus.icon} {stockStatus.text}
            </Text>
          </View>
          {cartQty > 0 && (
            <View style={styles.cartIndicator}>
              <Text style={styles.cartIndicatorText}>🛒 In cart: {cartQty}</Text>
            </View>
          )}
        </View>
        <TouchableOpacity 
          style={[styles.addButton, isDisabled && styles.disabledButton]} 
          onPress={() => handleAddToCart(item)}
          disabled={isDisabled}
        >
          <Text style={styles.addButtonText}>{isDisabled ? 'OUT' : 'ADD'}</Text>
        </TouchableOpacity>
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

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🍗 Our Menu</Text>
        <TouchableOpacity style={styles.cartButton} onPress={() => router.push('/modal')}>
          <Text style={styles.cartText}>🛒 {cartCount}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="🔍 Search menu..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor={Colors.light.icon}
        />
      </View>

      <FlatList
        data={filteredProducts}
        renderItem={renderProduct}
        keyExtractor={(item) => item.id!}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.light.primary]} />}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16, backgroundColor: Colors.light.card, ...Theme.shadows.small },
  headerTitle: { fontSize: 28, fontWeight: 'bold', color: Colors.light.text },
  cartButton: { backgroundColor: Colors.light.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: Theme.borderRadius.circle, ...Theme.shadows.small },
  cartText: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  searchContainer: { padding: 16, backgroundColor: Colors.light.card, margin: 16, borderRadius: Theme.borderRadius.lg, ...Theme.shadows.small },
  searchInput: { fontSize: 16, padding: 12, color: Colors.light.text },
  list: { paddingHorizontal: 16, paddingBottom: 16 },
  productCard: { backgroundColor: Colors.light.card, borderRadius: Theme.borderRadius.lg, padding: 16, marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', ...Theme.shadows.small },
  outOfStockCard: { opacity: 0.7, backgroundColor: '#f5f5f5' },
  productInfo: { flex: 1 },
  productName: { fontSize: 16, fontWeight: 'bold', marginBottom: 4, color: Colors.light.text },
  productDescription: { fontSize: 12, color: Colors.light.icon, marginBottom: 8 },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  productPrice: { fontSize: 20, fontWeight: 'bold', color: Colors.light.primary },
  productPrep: { fontSize: 11, color: Colors.light.icon },
  stockRow: { marginTop: 4 },
  stockText: { fontSize: 11, fontWeight: '500' },
  cartIndicator: { marginTop: 4 },
  cartIndicatorText: { fontSize: 10, color: Colors.light.primary, fontWeight: '500' },
  addButton: { backgroundColor: Colors.light.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: Theme.borderRadius.md },
  disabledButton: { backgroundColor: Colors.light.icon },
  addButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
});