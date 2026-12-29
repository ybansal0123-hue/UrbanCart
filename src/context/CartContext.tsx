import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_SHIPPING_SETTINGS,
  calculateShipmentShipping,
  type Product,
  type ShippingBreakdown,
  type ShippingSettings,
} from '../../shared/shipping';

export interface CartItem {
  productId: string;
  name: string;
  image: string;
  price: number;
  weightGrams: number;
  shippingRatePerKgOverride: number;
  quantity: number;
  stock: number;
  allowCod: boolean;
}

const CART_STORAGE_KEY = 'urbancart_bag_v1';

interface CartContextValue {
  items: CartItem[];
  totalCount: number;
  codAvailable: boolean;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (product: Product, quantity?: number, openAfterAdd?: boolean) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  shippingSettings: ShippingSettings;
  setShippingSettings: (settings: ShippingSettings) => void;
  breakdown: ShippingBreakdown;
}

const CartContext = createContext<CartContextValue | null>(null);

function loadInitialCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CartItem =>
          Boolean(item) &&
          typeof item.productId === 'string' &&
          typeof item.name === 'string' &&
          typeof item.price === 'number' &&
          typeof item.weightGrams === 'number' &&
          typeof item.quantity === 'number' &&
          item.quantity > 0
      )
      .map((item) => ({ ...item, allowCod: item.allowCod !== false }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadInitialCart);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [shippingSettings, setShippingSettings] = useState<ShippingSettings>(
    DEFAULT_SHIPPING_SETTINGS
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts
    }
  }, [items]);

  const addItem = (product: Product, quantity = 1, openAfterAdd = true) => {
    const safeQty = Math.max(1, Math.min(quantity, product.stock || 99));
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        const nextQty = Math.min(existing.quantity + safeQty, product.stock || 99);
        return prev.map((i) =>
          i.productId === product.id
            ? {
                ...i,
                price: product.price,
                weightGrams: product.weightGrams,
                shippingRatePerKgOverride: product.shippingRatePerKgOverride || 0,
                stock: product.stock,
                allowCod: product.allowCod !== false,
                image: product.images[0] || i.image,
                quantity: nextQty,
              }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          image: product.images[0] || '',
          price: product.price,
          weightGrams: product.weightGrams,
          shippingRatePerKgOverride: product.shippingRatePerKgOverride || 0,
          stock: product.stock,
          allowCod: product.allowCod !== false,
          quantity: safeQty,
        },
      ];
    });
    if (openAfterAdd) {
      setIsDrawerOpen(true);
    }
  };

  const updateQuantity = (productId: string, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) return prev.filter((i) => i.productId !== productId);
      return prev.map((i) =>
        i.productId === productId
          ? { ...i, quantity: Math.min(Math.floor(quantity), Math.max(1, i.stock || 50)) }
          : i
      );
    });
  };

  const removeItem = (productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const clearCart = () => setItems([]);

  const totalCount = useMemo(
    () => items.reduce((acc, item) => acc + item.quantity, 0),
    [items]
  );

  const codAvailable = useMemo(
    () => items.every((item) => item.allowCod !== false),
    [items]
  );

  const breakdown = useMemo(
    () =>
      calculateShipmentShipping(
        items.map((item) => ({
          price: item.price,
          weightGrams: item.weightGrams,
          quantity: item.quantity,
          shippingRatePerKgOverride: item.shippingRatePerKgOverride,
        })),
        shippingSettings
      ),
    [items, shippingSettings]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        codAvailable,
        isDrawerOpen,
        openDrawer: () => setIsDrawerOpen(true),
        closeDrawer: () => setIsDrawerOpen(false),
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        shippingSettings,
        setShippingSettings,
        breakdown,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside CartProvider');
  }
  return ctx;
}
