// services/base64Service.ts
import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';

export const imageToBase64 = async (imageUri: string): Promise<string> => {
  try {
    const base64 = await FileSystem.readAsStringAsync(imageUri, {
      encoding: 'base64',
    });
    return `data:image/jpeg;base64,${base64}`;
  } catch (error) {
    console.error("Error converting to base64:", error);
    throw error;
  }
};

export const saveProfilePictureAsBase64 = async (imageUri: string): Promise<string> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Must be logged in');

  try {
    const base64String = await imageToBase64(imageUri);
    const userRef = doc(db, 'users', user.uid);
    await updateDoc(userRef, {
      avatarBase64: base64String,
      updatedAt: new Date().toISOString()
    });
    return base64String;
  } catch (error) {
    console.error("Error saving profile picture:", error);
    throw error;
  }
};

export const getProfilePictureBase64 = async (): Promise<string | null> => {
  const user = auth.currentUser;
  if (!user) return null;

  try {
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    const data = userDoc.data();
    return data?.avatarBase64 || null;
  } catch (error) {
    console.error("Error getting profile picture:", error);
    return null;
  }
};

export const pickImageFromGallery = async (): Promise<string | null> => {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    alert('Permission to access gallery is required!');
    return null;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: true,
    quality: 0.5,
  });

  if (!result.canceled) {
    return result.assets[0].uri;
  }
  return null;
};

export const takePhotoWithCamera = async (): Promise<string | null> => {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== 'granted') {
    alert('Permission to access camera is required!');
    return null;
  }

  const result = await ImagePicker.launchCameraAsync({
    allowsEditing: true,
    quality: 0.5,
  });

  if (!result.canceled) {
    return result.assets[0].uri;
  }
  return null;
};