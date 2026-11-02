"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { clientFetch } from "@/lib/client-api";
import { track, type AnalyticsItem } from "@/lib/analytics";

export type CartItem = {
  variantId: string;
  productSlug: string;
  productName: string;
  image?: string;
  categorySlug?: string | null;
  unitPriceCents: number;
  currency: string;
  attributes: Record<string, string>;
  quantity: number;
};

/** A cart line in the shape analytics expects (prices are whole UGX). */
export function analyticsItem(item: CartItem): AnalyticsItem {
  return {
    item_id: item.productSlug,
    item_name: item.productName,
    item_category: item.categorySlug ?? undefined,
    item_variant: Object.values(item.attributes).join(" / ") || undefined,
    price: item.unitPriceCents,
    quantity: item.quantity,
  };
}

type CartContextValue = {
  items: CartItem[];
  itemCount: number;
  subtotalCents: number;
  add: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "ecom_cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        setItems(JSON.parse(raw));
      } catch {
        // corrupt/old cart payload; start fresh
      }
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, hydrated]);

  // Signed in: keep a server copy so the cart follows the customer across
  // devices (and powers the abandoned-cart reminder email). On sign-in, an
  // empty local cart is restored from the server; otherwise the local one wins.
  const { user } = useAuth();
  const syncedFor = useRef<number | string | null>(null);
  useEffect(() => {
    if (!hydrated || !user) {
      if (!user) syncedFor.current = null;
      return;
    }
    if (syncedFor.current !== user.id) {
      syncedFor.current = user.id;
      if (items.length === 0) {
        clientFetch<{ items: CartItem[] }>("/orders/cart/")
          .then((saved) => saved.items.length && setItems(saved.items))
          .catch(() => {});
        return;
      }
    }
    const timer = setTimeout(() => {
      clientFetch("/orders/cart/", {
        method: "PUT",
        body: JSON.stringify({ items: items.map((i) => ({ variant: i.variantId, quantity: Math.min(i.quantity, 99) })) }),
      }).catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, [items, hydrated, user]);

  function add(item: Omit<CartItem, "quantity">, quantity = 1) {
    setItems((prev) => {
      const existing = prev.find((i) => i.variantId === item.variantId);
      if (existing) {
        return prev.map((i) =>
          i.variantId === item.variantId ? { ...i, quantity: i.quantity + quantity } : i
        );
      }
      return [...prev, { ...item, quantity }];
    });
    // Show the cart drawer as confirmation of what was just added.
    setDrawerOpen(true);
    track("add_to_cart", {
      currency: item.currency,
      value: item.unitPriceCents * quantity,
      items: [analyticsItem({ ...item, quantity })],
    });
  }

  function updateQuantity(variantId: string, quantity: number) {
    setItems((prev) =>
      quantity <= 0
        ? prev.filter((i) => i.variantId !== variantId)
        : prev.map((i) => (i.variantId === variantId ? { ...i, quantity } : i))
    );
  }

  function remove(variantId: string) {
    setItems((prev) => prev.filter((i) => i.variantId !== variantId));
  }

  function clear() {
    setItems([]);
  }

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotalCents = items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);

  return (
    <CartContext.Provider value={{
        items,
        itemCount,
        subtotalCents,
        add,
        updateQuantity,
        remove,
        clear,
        drawerOpen,
        openDrawer,
        closeDrawer,
      }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
