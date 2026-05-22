// constants/collections.ts
export const COLLECTIONS = {
  USERS: 'users',
  PRODUCTS: 'products',      // Chicken menu items
  ORDERS: 'orders',          // Transactions
  PAYMENTS: 'payments',      // Payment records
  REVIEWS: 'reviews',        // Customer feedback
  NOTIFICATIONS: 'notifications',
  INVENTORY: 'inventory',
  LOGS: 'logs'               // Audit trail
};

export const ORDER_STATUS = {
  PENDING: 'pending',
  PREPARING: 'preparing',
  READY: 'ready',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled'
} as const;

export type OrderStatus = typeof ORDER_STATUS[keyof typeof ORDER_STATUS];