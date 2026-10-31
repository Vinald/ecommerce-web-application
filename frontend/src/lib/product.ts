import type { Product } from "./types";

export const LOW_STOCK_THRESHOLD = 5;

export function totalStock(product: Product) {
  return product.variants.reduce((sum, v) => sum + v.stock_quantity, 0);
}

/** Lowest and highest price across variants (overrides fall back to the base price). */
export function priceRange(product: Product) {
  const prices = product.variants.map((v) => v.price_override_cents ?? product.price);
  if (prices.length === 0) return { min: product.price, max: product.price };
  return { min: Math.min(...prices), max: Math.max(...prices) };
}
