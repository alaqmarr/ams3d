"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

export interface CartItemCustomization {
  fieldKey: string;
  label: string;
  value: string;
  displayValue: string;
  priceDeltaPaise: number;
  hex?: string;
}

export interface CartItem {
  cartItemId: string;
  productId: string;
  slug: string;
  name: string;
  imageUrl: string;
  variantId: string | null;
  variantName: string;
  colorId: string | null;
  colorName: string;
  colorHex: string;
  unitPricePaise: number;
  quantity: number;
  customizations: CartItemCustomization[];
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: Omit<CartItem, "cartItemId">) => void;
  updateQuantity: (cartItemId: string, quantity: number) => void;
  removeItem: (cartItemId: string) => void;
  clearCart: () => void;
  totalCount: number;
  subtotalPaise: number;
  hydrated: boolean;
}

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "ams3d_cart_v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setItems(parsed);
          }
        }
      } catch {
        // Ignore corrupt local storage
      } finally {
        setHydrated(true);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  }, [items, hydrated]);

  const addItem = (incoming: Omit<CartItem, "cartItemId">) => {
    const signature = JSON.stringify({
      p: incoming.productId,
      v: incoming.variantId,
      c: incoming.colorId,
      opts: incoming.customizations.map((o) => `${o.fieldKey}:${o.value}`),
    });

    setItems((prev) => {
      const existing = prev.find((it) => {
        const sig = JSON.stringify({
          p: it.productId,
          v: it.variantId,
          c: it.colorId,
          opts: it.customizations.map((o) => `${o.fieldKey}:${o.value}`),
        });
        return sig === signature;
      });
      if (existing) {
        return prev.map((it) =>
          it.cartItemId === existing.cartItemId
            ? { ...it, quantity: it.quantity + incoming.quantity }
            : it
        );
      }
      return [
        ...prev,
        {
          ...incoming,
          cartItemId: `${incoming.productId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        },
      ];
    });
  };

  const updateQuantity = (cartItemId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((it) => it.cartItemId !== cartItemId));
      return;
    }
    setItems((prev) =>
      prev.map((it) =>
        it.cartItemId === cartItemId ? { ...it, quantity: Math.min(200, quantity) } : it
      )
    );
  };

  const removeItem = (cartItemId: string) => {
    setItems((prev) => prev.filter((it) => it.cartItemId !== cartItemId));
  };

  const clearCart = () => {
    setItems([]);
  };

  const value = useMemo<CartContextValue>(() => {
    const totalCount = items.reduce((acc, it) => acc + it.quantity, 0);
    const subtotalPaise = items.reduce(
      (acc, it) => acc + it.unitPricePaise * it.quantity,
      0
    );
    return {
      items,
      isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      totalCount,
      subtotalPaise,
      hydrated,
    };
  }, [items, isOpen, hydrated]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
