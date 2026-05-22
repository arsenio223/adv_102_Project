// services/productService.ts
import { addDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { COLLECTIONS } from '../constants/collections';
import { db } from '../firebaseConfig';

export interface Product {
  id?: string;
  name: string;
  price: number;
  category: string;
  available: boolean;
  imageURL?: string;
  prepTime: number;
  description?: string;
}

export const SAMPLE_PRODUCTS: Omit<Product, 'id'>[] = [
  { 
    name: '🍗 2-pc Chicken (Spicy)', 
    price: 149, 
    category: 'pc', 
    available: true, 
    prepTime: 10, 
    description: '2 pieces spicy fried chicken' 
  },
  { 
    name: '🍗 2-pc Chicken (Original)', 
    price: 149, 
    category: 'pc', 
    available: true, 
    prepTime: 10, 
    description: '2 pieces original fried chicken' 
  },
  { 
    name: '🍗 3-pc Chicken', 
    price: 219, 
    category: 'pc', 
    available: true, 
    prepTime: 15, 
    description: '3 pieces mixed chicken' 
  },
  { 
    name: '🍗 6-pc Bucket', 
    price: 399, 
    category: 'bucket', 
    available: true, 
    prepTime: 20, 
    description: '6 pieces family bucket' 
  },
  { 
    name: '🍗 8-pc Bucket', 
    price: 499, 
    category: 'bucket', 
    available: true, 
    prepTime: 25, 
    description: '8 pieces party bucket' 
  },
  { 
    name: '🍗 Chicken Wings (6 pcs)', 
    price: 179, 
    category: 'wings', 
    available: true, 
    prepTime: 15, 
    description: '6 crispy chicken wings' 
  },
  { 
    name: '🍗 Chicken + Rice + Drink', 
    price: 199, 
    category: 'combo', 
    available: true, 
    prepTime: 10, 
    description: 'Complete meal combo' 
  },
  { 
    name: '🍚 Extra Rice', 
    price: 15, 
    category: 'sides', 
    available: true, 
    prepTime: 2, 
    description: 'Steamed rice' 
  },
  { 
    name: '🥔 Mashed Potato', 
    price: 35, 
    category: 'sides', 
    available: true, 
    prepTime: 5, 
    description: 'Creamy mashed potato' 
  },
  { 
    name: '🥤 Soft Drink', 
    price: 25, 
    category: 'drinks', 
    available: true, 
    prepTime: 2, 
    description: 'Regular soft drink' 
  },
];

export const loadProducts = async (): Promise<Product[]> => {
  try {
    const productsRef = collection(db, COLLECTIONS.PRODUCTS);
    const snapshot = await getDocs(productsRef);
    
    if (snapshot.empty) {
      for (const product of SAMPLE_PRODUCTS) {
        await addDoc(productsRef, product);
      }
      return SAMPLE_PRODUCTS;
    }
    
    return snapshot.docs.map(doc => ({ 
      id: doc.id, 
      ...doc.data() 
    })) as Product[];
  } catch (error) {
    console.error("Error loading products:", error);
    return [];
  }
};

export const getProducts = async (): Promise<Product[]> => {
  try {
    const productsRef = collection(db, COLLECTIONS.PRODUCTS);
    const q = query(productsRef, where('available', '==', true));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Product[];
  } catch (error) {
    console.error("Error getting products:", error);
    return [];
  }
};