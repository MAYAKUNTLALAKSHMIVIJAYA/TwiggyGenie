import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '../services/api';
import type { Cart } from '../types';
import { useAuth } from './AuthContext';

interface CartContextValue {
  cart: Cart | null;
  loading: boolean;
  error: string | null;
  setCart: (cart: Cart | null) => void;
  refreshCart: () => Promise<void>;
  addItem: (dishId: string, quantity?: number, replaceCart?: boolean) => Promise<Cart>;
  updateQty: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshCart = useCallback(async () => {
    if (!user) {
      setCart(null);
      return;
    }
    setLoading(true);
    try {
      const res = await api.getCart();
      setCart(res.cart);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load cart');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addItem = async (dishId: string, quantity = 1, replaceCart = false) => {
    const res = await api.addToCart(dishId, quantity, replaceCart);
    setCart(res.cart);
    return res.cart;
  };

  const updateQty = async (itemId: string, quantity: number) => {
    const res = await api.updateCartItem(itemId, quantity);
    setCart(res.cart);
  };

  const removeItem = async (itemId: string) => {
    const res = await api.removeCartItem(itemId);
    setCart(res.cart);
  };

  const clearCart = async () => {
    const res = await api.clearCart();
    setCart(res.cart);
  };

  return (
    <CartContext.Provider
      value={{ cart, loading, error, setCart, refreshCart, addItem, updateQty, removeItem, clearCart }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
