"use client";

import Link from "next/link";
import { ShoppingCart, SlidersHorizontal } from "lucide-react";
import { useCart } from "@/context/CartContext";
import type { Product } from "@/lib/types";

/**
 * Round icon button for listing cards: one-click add for single-variant
 * products; products with options (RAM, size, colour...) link to the product
 * page to choose. Renders nothing when out of stock (the card says so).
 */
export function QuickAddButton({ product, inStock }: { product: Product; inStock: boolean }) {
  const { add } = useCart();
  if (!inStock) return null;

  const round = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-150 active:scale-95";

  if (product.variants.length > 1) {
    return (
      <Link
        href={`/products/${product.slug}`}
        className={`${round} border border-brand-200 text-brand-700 hover:bg-brand-50`}
        aria-label={`Choose options for ${product.name}`}
        title="Choose options"
      >
        <SlidersHorizontal className="h-4 w-4" aria-hidden />
      </Link>
    );
  }

  const variant = product.variants[0];

  function handleAdd() {
    add({
      variantId: variant.id,
      productSlug: product.slug,
      productName: product.name,
      image: product.images[0]?.image,
      categorySlug: product.category?.slug,
      unitPriceCents: variant.price_override_cents ?? product.price,
      currency: product.currency,
      attributes: variant.attributes,
    });
  }

  return (
    <button
      type="button"
      onClick={handleAdd}
      className={`${round} bg-accent-500 text-white shadow-sm hover:bg-accent-600`}
      aria-label={`Add ${product.name} to cart`}
      title="Add to cart"
    >
      <ShoppingCart className="h-4 w-4" aria-hidden />
    </button>
  );
}
