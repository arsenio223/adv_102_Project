// services/inventoryService.ts
import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';
import { COLLECTIONS } from '../constants/collections';
import { db } from '../firebaseConfig';

export interface InventoryItem {
  id?: string;
  productId: string;
  productName: string;
  quantity: number;
  lowStockAlert: boolean;
  lastRestocked?: any;
  updatedAt?: any;
}

// Get all products from products collection
const getAllProducts = async (): Promise<any[]> => {
  const productsRef = collection(db, COLLECTIONS.PRODUCTS);
  const snapshot = await getDocs(productsRef);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

// Initialize inventory for all products (sync with products collection)
export const syncInventoryWithProducts = async (): Promise<void> => {
  try {
    const products = await getAllProducts();
    const inventory = await getAllInventory();
    
    for (const product of products) {
      const existingInventory = inventory.find(item => item.productId === product.id);
      
      if (!existingInventory) {
        await setDoc(doc(db, COLLECTIONS.INVENTORY, product.id), {
          productId: product.id,
          productName: product.name,
          quantity: 50,
          lowStockAlert: false,
          lastRestocked: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        console.log(`Created inventory for: ${product.name}`);
      } else if (existingInventory.productName !== product.name) {
        await updateDoc(doc(db, COLLECTIONS.INVENTORY, existingInventory.id!), {
          productName: product.name,
          updatedAt: serverTimestamp()
        });
      }
    }
    console.log("Inventory synced with products");
  } catch (error) {
    console.error("Error syncing inventory:", error);
  }
};

// Get all inventory items
export const getAllInventory = async (): Promise<InventoryItem[]> => {
  try {
    const q = query(
      collection(db, COLLECTIONS.INVENTORY),
      orderBy('productName')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InventoryItem));
  } catch (error) {
    console.error("Error getting inventory:", error);
    return [];
  }
};

// Get single inventory item by product ID
export const getInventoryByProductId = async (productId: string): Promise<InventoryItem | null> => {
  try {
    const q = query(
      collection(db, COLLECTIONS.INVENTORY),
      where('productId', '==', productId)
    );
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as InventoryItem;
    }
    return null;
  } catch (error) {
    console.error("Error getting inventory:", error);
    return null;
  }
};

// Get low stock items (for cashier alert)
export const getLowStockItems = async (): Promise<InventoryItem[]> => {
  try {
    const q = query(
      collection(db, COLLECTIONS.INVENTORY),
      where('lowStockAlert', '==', true)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InventoryItem));
  } catch (error) {
    console.error("Error getting low stock items:", error);
    return [];
  }
};

// Get stock quantity for a product (for menu display)
export const getStockQuantity = async (productId: string): Promise<number> => {
  try {
    const inventory = await getInventoryByProductId(productId);
    return inventory?.quantity || 0;
  } catch (error) {
    console.error("Error getting stock quantity:", error);
    return 0;
  }
};

// Update stock when order is placed
export const deductStock = async (productId: string, quantity: number): Promise<boolean> => {
  try {
    const inventory = await getInventoryByProductId(productId);
    if (!inventory) return false;
    
    const newStock = inventory.quantity - quantity;
    const inventoryRef = doc(db, COLLECTIONS.INVENTORY, inventory.id!);
    
    await updateDoc(inventoryRef, {
      quantity: newStock,
      lowStockAlert: newStock < 10,
      updatedAt: serverTimestamp()
    });
    
    console.log(`Stock deducted for ${inventory.productName}: ${newStock} left`);
    return true;
  } catch (error) {
    console.error("Error deducting stock:", error);
    return false;
  }
};

// Restock product
export const restockProduct = async (productId: string, additionalQuantity: number): Promise<boolean> => {
  try {
    const inventory = await getInventoryByProductId(productId);
    if (!inventory) return false;
    
    const newStock = inventory.quantity + additionalQuantity;
    const inventoryRef = doc(db, COLLECTIONS.INVENTORY, inventory.id!);
    
    await updateDoc(inventoryRef, {
      quantity: newStock,
      lowStockAlert: newStock < 10,
      lastRestocked: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    
    console.log(`Restocked ${inventory.productName}: +${additionalQuantity}, new stock: ${newStock}`);
    return true;
  } catch (error) {
    console.error("Error restocking:", error);
    return false;
  }
};