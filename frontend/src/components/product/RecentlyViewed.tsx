"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { History } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { RECENT_EVENT, readRecent, recordView, type RecentProduct } from "@/lib/recent";
import { ProductImage } from "@/components/product/ProductImage";
import type { Product } from "@/lib/types";

/** Drop on a product page to remember the visit. Renders nothing. */
export function RecordProductView({ product }: { product: Product }) {
  useEffect(() => recordView(product), [product]);
  return null;
}

/** A compact horizontal row of recently viewed products; hidden until there's something to show. */
export function RecentlyViewed({ excludeId, className = "" }: { excludeId?: string; className?: string }) {
  const [items, setItems] = useState<RecentProduct[]>([]);

  useEffect(() => {
    const load = () => setItems(readRecent().filter((p) => p.id !== excludeId));
    load();
    window.addEventListener(RECENT_EVENT, load);
    window.addEventListener("storage", load); // other tabs
    return () => {
      window.removeEventListener(RECENT_EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, [excludeId]);

  if (items.length === 0) return null;

  return (
    <section className={className}>
      <h2 className="mb-4 flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900">
        <History className="h-5 w-5 text-slate-400" aria-hidden /> Recently viewed
      </h2>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:thin]">
        {items.map((p) => (
          <li key={p.id} className="w-36 shrink-0 snap-start sm:w-40">
            <Link href={`/products/${p.slug}`} className="group block rounded-xl border border-slate-200 bg-white p-2 transition-shadow hover:shadow-soft">
              <ProductImage
                categorySlug={p.categorySlug}
                imageUrl={p.image}
                alt=""
                sizes="160px"
                unoptimized
                className="aspect-square rounded-lg"
              />
              <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-xs font-medium leading-5 text-slate-800 group-hover:text-brand-600">{p.name}</p>
              <p className="text-sm font-bold text-brand-700">{formatPrice(p.price, p.currency)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
