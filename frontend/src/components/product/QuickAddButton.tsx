"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "@/context/CartContext";
import type { Product } from "@/lib/types";

/**
 * One-click add for single-variant products. Products with options (RAM,
 * pin count, wire type...) send the shopper to the product page to choose.
 */
export function QuickAddButton({ product, inStock }: { product: Product; inStock: boolean }) {
  const { add } = useCart();
  const base =
    "flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150 active:scale-[0.98]";

  if (!inStock) {
    return (
      <span className={`${base} bg-slate-100 text-slate-400 cursor-not-allowed`} aria-disabled>
        Out of stock
      </span>
    );
  }

  if (product.variants.length > 1) {
    return (
      <Link
        href={`/products/${product.slug}`}
        className={`${base} border border-brand-200 text-brand-700 hover:bg-brand-50`}
      >
        Choose options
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
    <button type="button" onClick={handleAdd} className={`${base} bg-accent-500 text-white hover:bg-accent-600`}>
      <ShoppingCart className="h-4 w-4" aria-hidden />
      Add to cart
    </button>
  );
}
