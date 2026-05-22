import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  User
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { COLLECTIONS } from '../constants/collections';
import { auth, db } from '../firebaseConfig';

interface AuthContextType {
  user: User | null;
  userRole: 'customer' | 'cashier' | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string, role: 'customer' | 'cashier') => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<'customer' | 'cashier' | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      console.log("Auth state changed:", firebaseUser?.email || "No user");

      if (firebaseUser) {
        setUser(firebaseUser);
        try {
          const userDoc = await getDoc(doc(db, COLLECTIONS.USERS, firebaseUser.uid));
          const role = userDoc.data()?.role || 'customer';
          setUserRole(role);
          console.log("User role set:", role);
        } catch (error) {
          console.error("Error fetching user role:", error);
          setUserRole('customer');
        }
      } else {
        // Clear everything on sign out
        setUser(null);
        setUserRole(null);
      }

      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const login = async (email: string, password: string) => {
    try {
      console.log("Logging in:", email);
      await signInWithEmailAndPassword(auth, email, password);
      console.log("Login successful");
    } catch (error: any) {
      console.error("Login error:", error);
      throw error;
    }
  };

  const register = async (
    email: string,
    password: string,
    name: string,
    role: 'customer' | 'cashier'
  ) => {
    try {
      console.log("Registering:", email);
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const newUser = userCredential.user;

      await setDoc(doc(db, COLLECTIONS.USERS, newUser.uid), {
        uid: newUser.uid,
        email,
        name,
        role,
        loyaltyPoints: 0,
        createdAt: new Date().toISOString(),
      });
      console.log("Registration successful");
    } catch (error: any) {
      console.error("Register error:", error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      console.log("Logging out...");
      await signOut(auth);
      // _layout.tsx useEffect will detect user === null and redirect to '/'
      console.log("Sign out successful");
    } catch (error: any) {
      console.error("Logout error:", error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, userRole, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};