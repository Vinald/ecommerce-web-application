"use client";

import Link from "next/link";
import { ShoppingCart, SlidersHorizontal } from "lucide-react";
import { useCart } from "@/context/CartContext";
import type { Product } from "@/lib/types";
import { variantPrice } from "@/lib/product";

const base =
  "flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-all duration-150 active:scale-[0.98]";

/**
 * The same full-width labelled button on every listing card: one-click
 * "Add to cart" for single-variant products, "Choose options" (links to the
 * product page) when there are sizes/colours/storage to pick, and a disabled
 * "Out of stock" otherwise.
 */
export function QuickAddButton({ product, inStock }: { product: Product; inStock: boolean }) {
  const { add } = useCart();

  if (!inStock) {
    return (
      <span className={`${base} cursor-not-allowed bg-slate-100 text-slate-400`} aria-disabled>
        Out of stock
      </span>
    );
  }

  if (product.variants.length > 1) {
    return (
      <Link
        href={`/products/${product.slug}`}
        className={`${base} border border-brand-200 bg-white text-brand-700 hover:bg-brand-50`}
      >
        <SlidersHorizontal className="h-4 w-4" aria-hidden />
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
      unitPriceCents: variantPrice(product, variant),
      currency: product.currency,
      attributes: variant.attributes,
    });
  }

  return (
    <button type="button" onClick={handleAdd} className={`${base} bg-accent-500 text-white shadow-sm hover:bg-accent-600`}>
      <ShoppingCart className="h-4 w-4" aria-hidden />
      Add to cart
    </button>
  );
}
