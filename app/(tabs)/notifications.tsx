// app/(tabs)/notifications.tsx
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { collection, deleteDoc, doc, getDocs, orderBy, query, updateDoc, where } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    RefreshControl,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { Colors, Theme } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebaseConfig';

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    loadNotifications();
  }, [user]);

  const loadNotifications = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const q = query(
        collection(db, 'notifications'),
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      const notificationsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      console.log("Notifications loaded:", notificationsData.length);
      setNotifications(notificationsData);
    } catch (error) {
      console.error("Error loading notifications:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadNotifications();
  };

  const markAsRead = async (notificationId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notificationId), {
        read: true
      });
      loadNotifications();
    } catch (error) {
      console.error("Error marking as read:", error);
    }
  };

  // ============================================
  // DELETE SINGLE NOTIFICATION - WORKING
  // ============================================
  const deleteSingleNotification = async (notificationId: string) => {
    console.log("Deleting single notification:", notificationId);
    try {
      await deleteDoc(doc(db, 'notifications', notificationId));
      console.log("✅ Deleted successfully");
      await loadNotifications();
    } catch (error) {
      console.error("Delete failed:", error);
    }
  };

  // ============================================
  // CLEAR ALL - DIRECT QUERY AND DELETE
  // ============================================
  const clearAllNotifications = async () => {
    if (!user) {
      Alert.alert('Error', 'User not found');
      return;
    }

    Alert.alert(
      'Clear All Notifications',
      'Delete all your notifications? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            
            try {
              console.log("Fetching all notifications for user:", user.uid);
              
              // Query ALL notifications for this user
              const q = query(
                collection(db, 'notifications'),
                where('userId', '==', user.uid)
              );
              const snapshot = await getDocs(q);
              
              console.log(`Found ${snapshot.docs.length} notifications to delete`);
              
              let deletedCount = 0;
              
              // Delete each document
              for (const docSnapshot of snapshot.docs) {
                await deleteDoc(doc(db, 'notifications', docSnapshot.id));
                deletedCount++;
                console.log(`Deleted ${deletedCount}: ${docSnapshot.id}`);
              }
              
              console.log(`✅ Successfully deleted ${deletedCount} notifications`);
              
              // Refresh the list
              await loadNotifications();
              
              Alert.alert('Success', `${deletedCount} notifications cleared`);
              
            } catch (error: any) {
              console.error("Error in clear all:", error);
              Alert.alert('Error', error.message);
            } finally {
              setDeleting(false);
            }
          }
        }
      ]
    );
  };

  const handlePressNotification = async (notification: any) => {
    if (!notification.read) {
      await markAsRead(notification.id);
    }
    router.push('/(tabs)/orders');
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'Just now';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleString();
  };

  const renderNotification = ({ item }: { item: any }) => (
    <View style={[styles.card, !item.read && styles.unreadCard]}>
      <TouchableOpacity 
        style={styles.notificationContent}
        onPress={() => handlePressNotification(item)}
      >
        <View style={styles.notificationHeader}>
          <Text style={[styles.notificationTitle, !item.read && styles.unreadTitle]}>
            {item.title}
          </Text>
          {!item.read && <View style={styles.unreadDot} />}
        </View>
        <Text style={styles.notificationBody}>{item.body}</Text>
        <Text style={styles.notificationDate}>{formatDate(item.createdAt)}</Text>
      </TouchableOpacity>
      
      {/* Individual delete button */}
      <TouchableOpacity 
        style={styles.deleteOneButton}
        onPress={() => deleteSingleNotification(item.id)}
      >
        <Text style={styles.deleteOneButtonText}>🗑️ Delete</Text>
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
      </View>
    );
  }

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <View style={styles.container}>
      <LinearGradient colors={[Colors.light.primary, Colors.light.secondary]} style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>🔔 Alerts</Text>
         
        </View>
        <Text style={styles.headerSubtitle}>{unreadCount} unread</Text>
      </LinearGradient>

      {notifications.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyEmoji}>🔔</Text>
          <Text style={styles.emptyText}>No notifications</Text>
          <Text style={styles.emptySubtext}>You're all caught up!</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          renderItem={renderNotification}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.light.primary]} />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { padding: 20, paddingTop: 60, borderBottomLeftRadius: Theme.borderRadius.xl, borderBottomRightRadius: Theme.borderRadius.xl },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  headerSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.9)', marginTop: 8 },
  clearAllButton: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: Theme.borderRadius.sm },
  clearAllButtonText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  list: { padding: 15 },
  card: { backgroundColor: Colors.light.card, borderRadius: Theme.borderRadius.lg, padding: 15, marginBottom: 12, ...Theme.shadows.small, flexDirection: 'row', alignItems: 'center' },
  notificationContent: { flex: 1 },
  unreadCard: { backgroundColor: Colors.light.primary + '10', borderLeftWidth: 4, borderLeftColor: Colors.light.primary },
  notificationHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  notificationTitle: { fontSize: 16, fontWeight: 'bold', color: Colors.light.text },
  unreadTitle: { color: Colors.light.primary },
  unreadDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.light.primary },
  notificationBody: { fontSize: 14, color: Colors.light.text, marginBottom: 8 },
  notificationDate: { fontSize: 12, color: Colors.light.icon },
  deleteOneButton: { backgroundColor: '#e74c3c', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, marginLeft: 10 },
  deleteOneButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 11 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  emptyEmoji: { fontSize: 60, marginBottom: 20 },
  emptyText: { fontSize: 20, fontWeight: 'bold', color: Colors.light.icon, marginBottom: 10 },
  emptySubtext: { fontSize: 14, color: Colors.light.icon, textAlign: 'center' },
});