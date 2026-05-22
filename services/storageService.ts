// services/storageService.ts
import { doc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { COLLECTIONS } from '../constants/collections';
import { auth, db, storage } from '../firebaseConfig';

// Upload payment proof for an order
export const uploadPaymentProof = async (orderId: string, imageUri: string): Promise<string> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Must be logged in');

  const response = await fetch(imageUri);
  const blob = await response.blob();

  const imageRef = ref(storage, `payment_proofs/${orderId}.jpg`);
  await uploadBytes(imageRef, blob);
  const downloadURL = await getDownloadURL(imageRef);

  // Find and update payment record
  const { collection, getDocs, query, where, updateDoc } = await import('firebase/firestore');
  const paymentsRef = collection(db, COLLECTIONS.PAYMENTS);
  const q = query(paymentsRef, where('orderId', '==', orderId));
  const snapshot = await getDocs(q);
  
  if (!snapshot.empty) {
    const paymentDoc = snapshot.docs[0];
    await updateDoc(doc(db, COLLECTIONS.PAYMENTS, paymentDoc.id), {
      proofImageURL: downloadURL,
      paymentStatus: 'paid',
      status: 'paid',
      paidAt: new Date().toISOString()
    });
  }

  return downloadURL;
};