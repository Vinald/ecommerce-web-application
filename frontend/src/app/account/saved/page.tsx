"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { useWishlist } from "@/context/WishlistContext";
import { clientFetch } from "@/lib/client-api";
import { ProductCard } from "@/components/product/ProductCard";
import type { Product } from "@/lib/types";

export default function SavedItemsPage() {
  const { ids } = useWishlist();
  const [products, setProducts] = useState<Product[] | null>(null);

  // Refetch when hearts change, so un-saving here removes the card.
  useEffect(() => {
    clientFetch<Product[]>("/catalog/wishlist/").then(setProducts).catch(() => setProducts([]));
  }, [ids]);

  if (products === null) return null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h1 className="mb-5 text-xl font-bold text-slate-900">
        Saved items <span className="text-base font-normal text-slate-500">({products.length})</span>
      </h1>
      {products.length === 0 ? (
        <div className="flex flex-col items-center py-12 text-center">
          <Heart className="h-12 w-12 text-slate-300" aria-hidden />
          <p className="mt-3 font-medium text-slate-700">Nothing saved yet</p>
          <p className="mt-1 text-sm text-slate-500">Tap the heart on any product to save it for later.</p>
          <Link href="/shop" className="mt-5 rounded-lg bg-accent-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-600">
            Browse products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} unoptimizedImage />
          ))}
        </div>
      )}
    </section>
  );
}
