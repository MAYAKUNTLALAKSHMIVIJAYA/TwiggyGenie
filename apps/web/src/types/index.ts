export type Diet = 'veg' | 'jain' | 'eggetarian' | 'nonveg';

export const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'] as const;
export const CUISINES = [
  'South Indian',
  'North Indian',
  'Chinese',
  'Biryani',
  'Street Food',
  'Healthy',
  'Desserts',
  'Seafood',
] as const;
export const ALLERGENS = [
  'peanut',
  'tree_nut',
  'dairy',
  'gluten',
  'soy',
  'egg',
  'shellfish',
] as const;

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  address: string;
  city: string;
  lat: number | null;
  lng: number | null;
  diet: Diet;
  allergens: string[];
  defaultBudget: number;
  createdAt: string;
}

export interface Dish {
  id: string;
  restaurantId: string;
  name: string;
  vegType: 'veg' | 'egg' | 'nonveg';
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: number;
  prepMinutes: number;
  rating: number;
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  latitude: number;
  longitude: number;
  rating: number;
  openHours: string;
  isOpen: boolean;
  priceBand: number;
  distanceKm: number | null;
  estimatedDeliveryMinutes: number;
  etaSource: 'exact_coordinates' | 'city_fallback';
  matchingDishes?: Dish[];
}

export interface CartItem {
  id: string;
  cartId: string;
  dishId: string;
  dishName: string;
  vegType: 'veg' | 'egg' | 'nonveg';
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  prepMinutes: number;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Cart {
  id: string;
  userId: string;
  status: string;
  restaurantId: string | null;
  restaurantName: string | null;
  restaurantIsOpen: boolean | null;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  estimatedDeliveryMinutes: number | null;
  etaSource: 'exact_coordinates' | 'city_fallback' | null;
  requiresHighTotalAcknowledgement: boolean;
  updatedAt: string;
}

export interface OrderPreview {
  confirmationId: string;
  expiresAt: string;
  restaurantId: string;
  restaurantName: string;
  deliveryAddress: string;
  deliveryInstructions: string | null;
  items: Array<{ dishId: string; dishName: string; quantity: number; unitPrice: number }>;
  subtotal: number;
  deliveryFee: number;
  total: number;
  estimatedDeliveryMinutes: number;
  etaSource: 'exact_coordinates' | 'city_fallback';
  requiresHighTotalAcknowledgement: boolean;
  acknowledgedHighTotal: boolean;
  budgetExceeded: boolean;
  userBudget: number;
  warnings: string[];
}

export interface Order {
  id: string;
  userId: string;
  restaurantId: string;
  restaurantName: string;
  status: 'PLACED' | 'ACCEPTED' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';
  deliveryAddress: string;
  deliveryInstructions: string | null;
  subtotal: number;
  deliveryFee: number;
  total: number;
  estimatedDeliveryMinutes: number;
  cancelReason: string | null;
  items: Array<{
    id: string;
    dishId: string;
    dishNameSnapshot: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  createdAt: string;
  updatedAt: string;
  canCancel: boolean;
  progressPercent: number;
}

export interface ToolTraceEvent {
  id: string;
  toolName: string;
  inputSummary: Record<string, unknown>;
  status: 'running' | 'success' | 'error';
  resultSummary: string;
  errorCode?: string;
  timestamp: string;
  durationMs?: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  toolTraces?: ToolTraceEvent[];
  createdAt: string;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages?: ChatMessage[];
}
