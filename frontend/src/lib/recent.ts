// Recently viewed products, kept in this browser only (no account needed).
import type { Product } from "./types";

export type RecentProduct = {
  id: string;
  slug: string;
  name: string;
  price: number;
  currency: string;
  image: string | null;
  categorySlug: string | null;
};

const KEY = "ecom_recently_viewed";
const MAX = 12;
export const RECENT_EVENT = "recently-viewed-changed";

export function readRecent(): RecentProduct[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

export function recordView(product: Product) {
  const entry: RecentProduct = {
    id: product.id,
    slug: product.slug,
    name: product.name,
    price: product.price,
    currency: product.currency,
    image: product.images[0]?.image ?? null,
    categorySlug: product.category?.slug ?? null,
  };
  try {
    const next = [entry, ...readRecent().filter((p) => p.id !== product.id)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(RECENT_EVENT));
  } catch {
    // storage unavailable: just don't remember
  }
}
