// app/(tabs)/_layout.tsx
import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { Colors } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';

export default function TabLayout() {
  const { userRole } = useAuth();

  // Cashier Tabs
  if (userRole === 'cashier') {
    return (
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: Colors.light.primary,
          tabBarInactiveTintColor: Colors.light.icon,
          headerStyle: { backgroundColor: Colors.light.primary },
          headerTintColor: '#fff',
        }}
      >
        <Tabs.Screen name="orders" options={{ title: 'Orders', tabBarIcon: ({ color }) => <Text style={{ fontSize: 22, color }}>📋</Text> }} />
        <Tabs.Screen name="kitchen" options={{ title: 'Kitchen', tabBarIcon: ({ color }) => <Text style={{ fontSize: 22, color }}>👨‍🍳</Text> }} />
        <Tabs.Screen name="inventory" options={{ title: 'Inventory', tabBarIcon: ({ color }) => <Text style={{ fontSize: 22, color }}>📦</Text> }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ color }) => <Text style={{ fontSize: 22, color }}>👤</Text> }} />
        <Tabs.Screen name="menu" options={{ href: null }} />
        <Tabs.Screen name="notifications" options={{ href: null }} />
      </Tabs>
    );
  }

  // Customer Tabs
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.light.primary,
        tabBarInactiveTintColor: Colors.light.icon,
        headerStyle: { backgroundColor: Colors.light.primary },
        headerTintColor: '#fff',
      }}
    >
      <Tabs.Screen name="menu" options={{ title: 'Menu', tabBarIcon: ({ color }) => <Text style={{ fontSize: 22, color }}>🍗</Text> }} />
      <Tabs.Screen name="orders" options={{ title: 'My Orders', tabBarIcon: ({ color }) => <Text style={{ fontSize: 22, color }}>📦</Text> }} />
      <Tabs.Screen name="notifications" options={{ title: 'Alerts', tabBarIcon: ({ color }) => <Text style={{ fontSize: 22, color }}>🔔</Text> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ color }) => <Text style={{ fontSize: 22, color }}>👤</Text> }} />
      <Tabs.Screen name="kitchen" options={{ href: null }} />
      <Tabs.Screen name="inventory" options={{ href: null }} />
    </Tabs>
  );
}