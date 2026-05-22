// app/(tabs)/profile.tsx
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { signOut } from 'firebase/auth';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { Colors, Theme } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { auth, db } from '../../firebaseConfig';
import { imageToBase64 } from '../../services/base64Service';

export default function ProfileScreen() {
  const { user, userRole } = useAuth();
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    loadUserData();
    loadProfilePicture();
  }, [user]);

  const loadUserData = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const userDoc = await getDoc(doc(db, "users", user.uid));
      setUserData(userDoc.data());
      // Load profile image from Firestore if exists
      if (userDoc.data()?.avatarBase64) {
        setProfileImage(userDoc.data()?.avatarBase64);
      }
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadProfilePicture = async () => {
    if (!user) return;
    try {
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (userDoc.data()?.avatarBase64) {
        setProfileImage(userDoc.data()?.avatarBase64);
      }
    } catch (error) {
      console.error("Error loading profile picture:", error);
    }
  };

  // ============================================
  // CAMERA ICON FUNCTIONALITY - ADDED ONLY
  // ============================================
  const handleUploadPhoto = async () => {
    Alert.alert(
      'Upload Profile Picture',
      'Choose an option',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Take Photo', onPress: handleTakePhoto },
        { text: 'Choose from Gallery', onPress: handlePickImage }
      ]
    );
  };

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Needed', 'Please grant permission to access your gallery');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.5,
    });

    if (!result.canceled) {
      setUploading(true);
      try {
        const base64String = await imageToBase64(result.assets[0].uri);
        await updateDoc(doc(db, "users", user!.uid), {
          avatarBase64: base64String,
          updatedAt: new Date().toISOString()
        });
        setProfileImage(base64String);
        Alert.alert('Success', 'Profile picture updated!');
      } catch (error) {
        Alert.alert('Error', 'Failed to save photo');
      } finally {
        setUploading(false);
      }
    }
  };

  const handleTakePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Needed', 'Please grant permission to use camera');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.5,
    });

    if (!result.canceled) {
      setUploading(true);
      try {
        const base64String = await imageToBase64(result.assets[0].uri);
        await updateDoc(doc(db, "users", user!.uid), {
          avatarBase64: base64String,
          updatedAt: new Date().toISOString()
        });
        setProfileImage(base64String);
        Alert.alert('Success', 'Profile picture updated!');
      } catch (error) {
        Alert.alert('Error', 'Failed to save photo');
      } finally {
        setUploading(false);
      }
    }
  };

  // ============================================
  // LOGOUT FUNCTION - KEPT EXACTLY THE SAME
  // ============================================
  const doLogout = () => {
    console.log("===== LOGOUT CLICKED =====");
    signOut(auth)
      .then(() => {
        console.log("Sign out success");
        router.replace("/");
      })
      .catch((err) => {
        console.log("Sign out error:", err);
        Alert.alert("Error", err.message);
      });
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>Profile</Text>
      </View>

      {/* ============================================ */}
      {/* AVATAR SECTION WITH CAMERA ICON - UPDATED */}
      {/* ============================================ */}
      <View style={styles.avatarContainer}>
        {profileImage ? (
          <Image source={{ uri: profileImage }} style={styles.avatar} />
        ) : (
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>👤</Text>
          </View>
        )}
        
        {/* CAMERA ICON - NOW WORKING */}
        <TouchableOpacity 
          style={styles.cameraIcon} 
          onPress={handleUploadPhoto}
          disabled={uploading}
        >
          <Text style={styles.cameraIconText}>
            {uploading ? '⏳' : '📷'}
          </Text>
        </TouchableOpacity>
        
        <Text style={styles.name}>{userData?.name || user?.email?.split("@")[0]}</Text>
        <Text style={styles.role}>{userRole === "cashier" ? "Cashier" : "Customer"}</Text>
        <Text style={styles.email}>{user?.email}</Text>
      </View>

      <View style={styles.infoCard}>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Role</Text>
          <Text style={styles.infoValue}>{userRole === "cashier" ? "Cashier" : "Customer"}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Email</Text>
          <Text style={styles.infoValue}>{user?.email}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Member Since</Text>
          <Text style={styles.infoValue}>May 2026</Text>
        </View>
      </View>

      {/* LOGOUT BUTTON - KEPT EXACTLY THE SAME */}
      <TouchableOpacity onPress={doLogout} style={styles.logoutButton}>
        <Text style={styles.logoutButtonText}>Log Out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16, backgroundColor: Colors.light.card, ...Theme.shadows.small },
  headerText: { fontSize: 28, fontWeight: 'bold', color: Colors.light.text },
  avatarContainer: { alignItems: 'center', marginTop: 24, marginBottom: 24, position: 'relative' },
  avatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: Colors.light.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 16, ...Theme.shadows.medium },
  avatarText: { fontSize: 40 },
  cameraIcon: {
    position: 'absolute',
    bottom: 10,
    right: '35%',
    backgroundColor: Colors.light.card,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    ...Theme.shadows.small,
  },
  cameraIconText: { fontSize: 18 },
  name: { fontSize: 24, fontWeight: 'bold', color: Colors.light.text, marginBottom: 4 },
  role: { fontSize: 14, color: Colors.light.primary, fontWeight: '600', marginBottom: 2 },
  email: { fontSize: 14, color: Colors.light.icon },
  infoCard: { backgroundColor: Colors.light.card, marginHorizontal: 20, padding: 20, borderRadius: Theme.borderRadius.lg, ...Theme.shadows.small },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.light.border },
  infoLabel: { fontSize: 15, color: Colors.light.icon, fontWeight: '500' },
  infoValue: { fontSize: 15, color: Colors.light.text, fontWeight: '500' },
  logoutButton: { backgroundColor: Colors.light.error, marginHorizontal: 20, marginTop: 24, padding: 16, borderRadius: Theme.borderRadius.md, alignItems: 'center', ...Theme.shadows.small },
  logoutButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});