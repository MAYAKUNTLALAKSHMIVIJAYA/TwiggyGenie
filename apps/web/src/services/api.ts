import type { Cart, Conversation, Dish, Order, OrderPreview, Restaurant, ToolTraceEvent, UserProfile } from '../types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
export const MCP_ENDPOINT = `${API_BASE || window.location.origin}/mcp`;

const TOKEN_KEY = 'twiggy_genie_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = json?.error ?? {};
    throw new ApiError(res.status, err.code ?? `HTTP_${res.status}`, err.message ?? res.statusText);
  }
  return json as T;
}

export const api = {
  // Auth
  signup: (payload: {
    name: string;
    email: string;
    password: string;
    address: string;
    city: string;
    diet: string;
    allergens: string[];
    defaultBudget: number;
  }) => request<{ token: string; user: UserProfile }>('/api/auth/signup', { method: 'POST', body: JSON.stringify(payload) }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),

  me: () => request<{ user: UserProfile }>('/api/auth/me'),

  // Eval Token (for MCP testing / Inspector demo)
  createEvalToken: (payload: { diet: string; allergens: string[]; city: string; budget: number }) =>
    request<{ token: string; user: { id: string; city: string; diet: string; allergens: string[]; budget: number } }>(
      '/api/eval/token',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  // Profile
  getProfile: () => request<{ profile: UserProfile }>('/api/profile'),
  updateProfile: (payload: Partial<Pick<UserProfile, 'name' | 'address' | 'city' | 'diet' | 'allergens' | 'defaultBudget'>>) =>
    request<{ profile: UserProfile }>('/api/profile', { method: 'PUT', body: JSON.stringify(payload) }),

  // Restaurants
  searchRestaurants: (params: Record<string, string | number | boolean | undefined>) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    }
    return request<{ count: number; restaurants: Restaurant[] }>(`/api/restaurants?${qs.toString()}`);
  },
  getMenu: (restaurantId: string) =>
    request<{ restaurant: Restaurant; dishes: Dish[]; untrustedDataNotice: string }>(
      `/api/restaurants/${encodeURIComponent(restaurantId)}/menu`
    ),

  // Cart
  getCart: () => request<{ cart: Cart }>('/api/cart'),
  addToCart: (dishId: string, quantity = 1, replaceCart = false) =>
    request<{ cart: Cart }>('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify({ dishId, quantity, replaceCart }),
    }),
  updateCartItem: (itemId: string, quantity: number) =>
    request<{ cart: Cart }>(`/api/cart/items/${encodeURIComponent(itemId)}`, {
      method: 'PUT',
      body: JSON.stringify({ quantity }),
    }),
  removeCartItem: (itemId: string) =>
    request<{ cart: Cart }>(`/api/cart/items/${encodeURIComponent(itemId)}`, { method: 'DELETE' }),
  clearCart: () => request<{ cart: Cart }>('/api/cart', { method: 'DELETE' }),

  // Orders
  previewOrder: (payload: { deliveryInstructions?: string; acknowledgeHighTotal?: boolean } = {}) =>
    request<{ preview: OrderPreview }>('/api/orders/preview', { method: 'POST', body: JSON.stringify(payload) }),
  placeOrder: (confirmationId: string) =>
    request<{ order: Order }>('/api/orders', { method: 'POST', body: JSON.stringify({ confirmationId }) }),
  listOrders: () => request<{ orders: Order[] }>('/api/orders'),
  getOrder: (id: string) => request<{ order: Order }>(`/api/orders/${encodeURIComponent(id)}`),
  cancelOrder: (id: string, reason?: string) =>
    request<{ order: Order }>(`/api/orders/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  orderStreamUrl: () => {
    const token = getStoredToken() ?? '';
    return `${API_BASE}/api/orders/stream?token=${encodeURIComponent(token)}`;
  },

  // Conversations
  listConversations: () => request<{ conversations: Conversation[] }>('/api/chat/conversations'),
  createConversation: (title = 'New Conversation') =>
    request<{ conversation: Conversation }>('/api/chat/conversations', { method: 'POST', body: JSON.stringify({ title }) }),
  getConversation: (id: string) => request<{ conversation: Conversation }>(`/api/chat/conversations/${encodeURIComponent(id)}`),

  // Streaming Chat SSE
  streamChat: async (
    payload: { conversationId?: string; message: string; acknowledgeHighTotal?: boolean },
    handlers: {
      onToken: (chunk: string) => void;
      onToolStart: (toolName: string, inputSummary: Record<string, unknown>) => void;
      onToolEnd: (trace: ToolTraceEvent) => void;
      onCartUpdate: (cart: Cart) => void;
      onPreviewUpdate: (preview: OrderPreview | null) => void;
      onDone: (result: {
        conversationId: string;
        reply: string;
        toolTraces: ToolTraceEvent[];
        cart: Cart;
        provider: string;
        model: string;
        requiresHighTotalAck: boolean;
      }) => void;
      onError: (message: string) => void;
    }
  ) => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/api/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok || !res.body) {
      const json = await res.json().catch(() => ({}));
      handlers.onError(json?.error?.message ?? 'Failed to connect to Genie streaming service.');
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const chunks = buffer.split('\n\n');
      buffer = chunks.pop() ?? '';

      for (const rawBlock of chunks) {
        const lines = rawBlock.split('\n');
        let eventName = 'message';
        let dataStr = '';
        for (const line of lines) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
        }
        if (!dataStr) continue;
        try {
          const data = JSON.parse(dataStr);
          if (eventName === 'token') handlers.onToken(data.chunk);
          else if (eventName === 'tool_start') handlers.onToolStart(data.toolName, data.inputSummary);
          else if (eventName === 'tool_end') handlers.onToolEnd(data.trace);
          else if (eventName === 'cart_update') handlers.onCartUpdate(data.cart);
          else if (eventName === 'preview_update') handlers.onPreviewUpdate(data.preview);
          else if (eventName === 'done') handlers.onDone(data);
          else if (eventName === 'error') handlers.onError(data.message);
        } catch {
          // ignore malformed SSE fragment
        }
      }
    }
  },
};
