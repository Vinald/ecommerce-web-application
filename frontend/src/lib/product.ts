import type { Product, ProductVariant } from "./types";

export const LOW_STOCK_THRESHOLD = 5;

export function totalStock(product: Product) {
  return product.variants.reduce((sum, v) => sum + v.stock_quantity, 0);
}

/** What one unit of this variant costs now. Mirrors the server: a live flash sale price wins if it's lower. */
export function variantPrice(product: Product, variant: Pick<ProductVariant, "price_override_cents"> | undefined) {
  const base = variant?.price_override_cents ?? product.price;
  return product.flash_sale ? Math.min(base, product.flash_sale.price) : base;
}

/** Lowest and highest price across variants (overrides fall back to the base price). */
export function priceRange(product: Product) {
  const prices = product.variants.map((v) => variantPrice(product, v));
  if (prices.length === 0) return { min: product.price, max: product.price };
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

/** Percentage off the base price, or null when the product isn't marked down. */
export function discountPercent(product: Product) {
  const compare = product.compare_at_price;
  if (!compare || compare <= product.price) return null;
  return Math.round(((compare - product.price) / compare) * 100);
}
