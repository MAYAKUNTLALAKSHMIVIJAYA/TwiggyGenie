import type { City, Diet, OrderStatus, VegType, ErrorCode } from '../constants/index.js';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  address: string;
  city: City | string;
  lat: number | null;
  lng: number | null;
  diet: Diet;
  allergens: string[];
  defaultBudget: number;
  createdAt: string;
}

export interface RestaurantDTO {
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
  matchingDishes?: DishDTO[];
}

export interface DishDTO {
  id: string;
  restaurantId: string;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: number;
  prepMinutes: number;
  rating: number;
}

export interface CartItemDTO {
  id: string;
  cartId: string;
  dishId: string;
  dishName: string;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  prepMinutes: number;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface CartDTO {
  id: string;
  userId: string;
  status: string;
  restaurantId: string | null;
  restaurantName: string | null;
  restaurantIsOpen: boolean | null;
  items: CartItemDTO[];
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  estimatedDeliveryMinutes: number | null;
  etaSource: 'exact_coordinates' | 'city_fallback' | null;
  requiresHighTotalAcknowledgement: boolean;
  updatedAt: string;
}

export interface CartSnapshotItem {
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
}

export interface CartSnapshot {
  cartId: string;
  restaurantId: string;
  items: CartSnapshotItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  deliveryAddress: string;
  hash: string;
}

export interface OrderPreviewDTO {
  confirmationId: string;
  expiresAt: string;
  restaurantId: string;
  restaurantName: string;
  deliveryAddress: string;
  deliveryInstructions: string | null;
  items: CartSnapshotItem[];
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

export interface OrderItemDTO {
  id: string;
  dishId: string;
  dishNameSnapshot: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderDTO {
  id: string;
  userId: string;
  restaurantId: string;
  restaurantName: string;
  status: OrderStatus;
  deliveryAddress: string;
  deliveryInstructions: string | null;
  subtotal: number;
  deliveryFee: number;
  total: number;
  estimatedDeliveryMinutes: number;
  cancelReason: string | null;
  items: OrderItemDTO[];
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

export interface ChatMessageDTO {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  toolTraces?: ToolTraceEvent[];
  createdAt: string;
}

export interface ConversationDTO {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages?: ChatMessageDTO[];
}

export interface ApiErrorPayload {
  error: {
    code: ErrorCode | string;
    message: string;
    details?: unknown;
  };
}
