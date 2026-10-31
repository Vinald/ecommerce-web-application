"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { clientFetch } from "@/lib/client-api";

type WishlistValue = {
  ids: Set<string>;
  count: number;
  has: (productId: string) => boolean;
  toggle: (productId: string) => Promise<boolean>; // resolves to the new saved state
};

const WishlistContext = createContext<WishlistValue | null>(null);
const GUEST_KEY = "ecom_wishlist_guest";

function readGuest(): string[] {
  try {
    return JSON.parse(localStorage.getItem(GUEST_KEY) || "[]");
  } catch {
    return [];
  }
}

function writeGuest(ids: string[]) {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(ids));
  } catch {
    // storage unavailable: guest saves just won't persist
  }
}

/**
 * Saved items. Signed-in customers' hearts sync with the API; guests' are kept
 * in localStorage and merged into their account when they sign in.
 */
export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [ids, setIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (loading) return;
    if (!user) {
      setIds(new Set(readGuest()));
      return;
    }
    (async () => {
      const guest = readGuest();
      // Merge anything saved before signing in, then forget the guest list.
      await Promise.allSettled(
        guest.map((id) => clientFetch("/catalog/wishlist/", { method: "POST", body: JSON.stringify({ product: id }) }))
      );
      if (guest.length) writeGuest([]);
      try {
        setIds(new Set(await clientFetch<string[]>("/catalog/wishlist/ids/")));
      } catch {
        setIds(new Set());
      }
    })();
  }, [user, loading]);

  const toggle = useCallback(
    async (productId: string) => {
      const saved = !ids.has(productId);
      const next = new Set(ids);
      if (saved) next.add(productId);
      else next.delete(productId);
      setIds(next); // optimistic

      if (!user) {
        writeGuest(Array.from(next));
        return saved;
      }
      try {
        if (saved) await clientFetch("/catalog/wishlist/", { method: "POST", body: JSON.stringify({ product: productId }) });
        else await clientFetch(`/catalog/wishlist/${productId}/`, { method: "DELETE" });
      } catch {
        setIds(ids); // roll back
        return !saved;
      }
      return saved;
    },
    [ids, user]
  );

  return (
    <WishlistContext.Provider value={{ ids, count: ids.size, has: (id) => ids.has(id), toggle }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used within WishlistProvider");
  return ctx;
}
