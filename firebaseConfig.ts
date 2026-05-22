// firebaseConfig.ts
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyDk-IXvJKwwTmFV2jix29ijg7MZFet2K5Q",
  authDomain: "ordering-system-4c23e.firebaseapp.com",
  projectId: "ordering-system-4c23e",
  storageBucket: "ordering-system-4c23e.firebasestorage.app",
  messagingSenderId: "565835638269",
  appId: "1:565835638269:web:d7e69ad51bfdd4bc82e594",
  measurementId: "G-4Z37CYW7G0"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);