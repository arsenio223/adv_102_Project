// app/index.tsx
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { doc, updateDoc } from 'firebase/firestore';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Theme } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../firebaseConfig';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [role, setRole] = useState<'customer' | 'cashier'>('customer');
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalMessage, setModalMessage] = useState('');
  const [modalTitle, setModalTitle] = useState('');
  
  // Profile image state
  const [profileImageUri, setProfileImageUri] = useState<string | null>(null);

  const { login, register } = useAuth();

  // ============================================
  // SIMPLE IMAGE PICKER - DIRECT TEST
  // ============================================
  const pickImage = async () => {
    console.log("Pick image pressed");
    
    // Request permission
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    console.log("Permission status:", permissionResult.status);
    
    if (permissionResult.status !== 'granted') {
      Alert.alert('Permission Needed', 'You need to grant gallery permission');
      return;
    }

    // Pick image
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.5,
    });

    console.log("Result:", result);

    if (!result.canceled) {
      setProfileImageUri(result.assets[0].uri);
      Alert.alert('Success', 'Image selected!');
    }
  };

  // Convert image to base64 and save to Firestore
  const convertToBase64 = async (uri: string): Promise<string> => {
    const response = await fetch(uri);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const showPopup = (title: string, message: string) => {
    setModalTitle(title);
    setModalMessage(message);
    setModalVisible(true);
  };

  // HANDLE LOGIN BUTTON CLICK
  const handleLogin = async () => {
    console.log("Login button clicked");
    
    if (!email.trim()) {
      showPopup('Required Field', 'Please enter your email address');
      return;
    }
    if (!password.trim()) {
      showPopup('Required Field', 'Please enter your password');
      return;
    }
    if (!email.includes('@') || !email.includes('.')) {
      showPopup('Invalid Email', 'Please enter a valid email address');
      return;
    }
    if (password.length < 6) {
      showPopup('Weak Password', 'Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      await login(email, password);
      showPopup('Welcome Back!', 'Login successful!');
      setTimeout(() => {
        router.replace('/(tabs)/menu');
      }, 1000);
    } catch (error: any) {
      if (error.code === 'auth/user-not-found') {
        showPopup('Login Failed', 'No account found. Please register.');
      } else if (error.code === 'auth/wrong-password') {
        showPopup('Login Failed', 'Incorrect password.');
      } else {
        showPopup('Login Failed', error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  // HANDLE REGISTER BUTTON CLICK
  const handleRegister = async () => {
    console.log("Register button clicked");
    
    if (!name.trim()) {
      showPopup('Required Field', 'Please enter your full name');
      return;
    }
    if (!email.trim()) {
      showPopup('Required Field', 'Please enter your email address');
      return;
    }
    if (!password.trim()) {
      showPopup('Required Field', 'Please enter your password');
      return;
    }
    if (!email.includes('@') || !email.includes('.')) {
      showPopup('Invalid Email', 'Please enter a valid email address');
      return;
    }
    if (password.length < 6) {
      showPopup('Weak Password', 'Password must be at least 6 characters');
      return;
    }
    if (name.length < 2) {
      showPopup('Invalid Name', 'Please enter your full name');
      return;
    }

    setLoading(true);
    
    try {
      // Register user
      await register(email, password, name, role);
      console.log("User registered");
      
      // Save profile image if selected
      if (profileImageUri) {
        console.log("Saving profile image...");
        try {
          const base64String = await convertToBase64(profileImageUri);
          const { auth } = await import('../firebaseConfig');
          const user = auth.currentUser;
          if (user) {
            await updateDoc(doc(db, 'users', user.uid), {
              avatarBase64: base64String,
            });
            console.log("Image saved!");
          }
        } catch (imgError) {
          console.log("Image save error:", imgError);
        }
      }
      
      showPopup('Registration Successful', `Welcome ${name}! Please login.`);
      setTimeout(() => {
        setName('');
        setEmail('');
        setPassword('');
        setProfileImageUri(null);
        setIsLogin(true);
      }, 1500);
    } catch (error: any) {
      console.log("Register error:", error);
      if (error.code === 'auth/email-already-in-use') {
        showPopup('Registration Failed', 'This email is already registered.');
      } else if (error.code === 'auth/invalid-email') {
        showPopup('Registration Failed', 'Invalid email format.');
      } else if (error.code === 'auth/weak-password') {
        showPopup('Registration Failed', 'Password is too weak.');
      } else {
        showPopup('Registration Failed', error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={[Colors.light.primary, Colors.light.secondary]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      <SafeAreaView style={styles.safeArea}>
        {/* Custom Popup Modal */}
        <Modal
          animationType="fade"
          transparent={true}
          visible={modalVisible}
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <Text style={[styles.modalTitle, modalTitle.includes('Welcome') && styles.modalTitleSuccess]}>
                {modalTitle}
              </Text>
              <Text style={styles.modalMessage}>{modalMessage}</Text>
              <TouchableOpacity style={styles.modalButton} onPress={() => setModalVisible(false)}>
                <Text style={styles.modalButtonText}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <View style={styles.content}>
          <View style={styles.logoContainer}>
            <View style={styles.logoCircle}>
              <Text style={styles.logoEmoji}>🍽️</Text>
            </View>
            <Text style={styles.title}>QuickOrder</Text>
            <Text style={styles.subtitle}>Restaurant Ordering System</Text>
          </View>

          {!isLogin && (
            <>
              {/* PROFILE PICTURE BUTTON - SIMPLE */}
              <View style={styles.imageUploadContainer}>
                <TouchableOpacity onPress={pickImage} style={styles.imagePickerButton}>
                  {profileImageUri ? (
                    <Image source={{ uri: profileImageUri }} style={styles.profilePreview} />
                  ) : (
                    <View style={styles.imagePlaceholder}>
                      <Text style={styles.imagePlaceholderText}>📷</Text>
                      <Text style={styles.imagePlaceholderLabel}>Add Profile Picture</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>

              <TextInput
                style={styles.input}
                placeholder="Full Name *"
                placeholderTextColor="#C0A080"
                value={name}
                onChangeText={setName}
              />
              
              <View style={styles.roleContainer}>
                <Text style={styles.roleLabel}>Register as:</Text>
                <View style={styles.roleButtons}>
                  <TouchableOpacity
                    style={[styles.roleButton, role === 'customer' && styles.roleActive]}
                    onPress={() => setRole('customer')}
                  >
                    <Text style={[styles.roleText, role === 'customer' && styles.roleTextActive]}>🍗 Customer</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.roleButton, role === 'cashier' && styles.roleActive]}
                    onPress={() => setRole('cashier')}
                  >
                    <Text style={[styles.roleText, role === 'cashier' && styles.roleTextActive]}>👨‍🍳 Cashier</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </>
          )}

          <TextInput
            style={styles.input}
            placeholder="Email *"
            placeholderTextColor="#C0A080"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <TextInput
            style={styles.input}
            placeholder="Password * (min. 6 characters)"
            placeholderTextColor="#C0A080"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <TouchableOpacity 
            style={styles.button} 
            onPress={isLogin ? handleLogin : handleRegister}
            disabled={loading}
          >
            <LinearGradient colors={[Colors.light.primary, Colors.light.secondary]} style={styles.buttonGradient}>
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>{isLogin ? 'Log In' : 'Register'}</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => {
            setIsLogin(!isLogin);
            setName('');
            setEmail('');
            setPassword('');
            setProfileImageUri(null);
          }}>
            <Text style={styles.switchText}>
              {isLogin ? "Don't have an account? Register" : "Already have an account? Login"}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  content: { flex: 1, justifyContent: 'center', padding: 20 },
  logoContainer: { alignItems: 'center', marginBottom: 40 },
  logoCircle: { width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  logoEmoji: { fontSize: 50 },
  title: { fontSize: 42, fontWeight: 'bold', color: '#fff', marginBottom: 8 },
  subtitle: { fontSize: 14, color: 'rgba(255,255,255,0.9)' },
  
  imageUploadContainer: { alignItems: 'center', marginBottom: 20 },
  imagePickerButton: { alignSelf: 'center' },
  profilePreview: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: '#fff', ...Theme.shadows.medium },
  imagePlaceholder: { width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.3)', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#fff', borderStyle: 'dashed' },
  imagePlaceholderText: { fontSize: 30, color: '#fff' },
  imagePlaceholderLabel: { fontSize: 10, color: '#fff', marginTop: 5 },
  
  input: { backgroundColor: '#fff', borderRadius: Theme.borderRadius.md, padding: 15, marginBottom: 15, borderWidth: 1, borderColor: Colors.light.border, fontSize: 16 },
  roleContainer: { marginBottom: 15 },
  roleLabel: { fontSize: 14, color: Colors.light.text, marginBottom: 8 },
  roleButtons: { flexDirection: 'row', gap: 10 },
  roleButton: { flex: 1, padding: 12, backgroundColor: '#fff', borderRadius: Theme.borderRadius.sm, borderWidth: 1, borderColor: Colors.light.border, alignItems: 'center' },
  roleActive: { backgroundColor: Colors.light.primary, borderColor: Colors.light.primary },
  roleText: { color: Colors.light.icon },
  roleTextActive: { color: '#fff', fontWeight: 'bold' },
  button: { borderRadius: Theme.borderRadius.md, overflow: 'hidden', marginTop: 10 },
  buttonGradient: { padding: 16, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  switchText: { textAlign: 'center', marginTop: 20, color: '#fff', fontSize: 14, fontWeight: '500' },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContainer: { backgroundColor: '#fff', borderRadius: Theme.borderRadius.xl, padding: 25, alignItems: 'center', width: '80%', ...Theme.shadows.medium },
  modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 15, textAlign: 'center', color: Colors.light.error },
  modalTitleSuccess: { color: Colors.light.success },
  modalMessage: { fontSize: 16, textAlign: 'center', marginBottom: 20, color: Colors.light.text },
  modalButton: { backgroundColor: Colors.light.primary, paddingHorizontal: 30, paddingVertical: 12, borderRadius: Theme.borderRadius.md, minWidth: 100, alignItems: 'center' },
  modalButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
});