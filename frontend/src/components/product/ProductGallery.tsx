"use client";

import { useState } from "react";
import { ProductImage } from "@/components/product/ProductImage";
import type { Product } from "@/lib/types";

export function ProductGallery({ product }: { product: Product }) {
  const images = [...product.images].sort((a, b) => a.position - b.position);
  const [active, setActive] = useState(0);
  const current = images[active];

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <ProductImage
          categorySlug={product.category?.slug}
          imageUrl={current?.image}
          alt={current?.alt_text || product.name}
          sizes="(min-width: 1024px) 50vw, 100vw"
          priority
          className="aspect-square w-full"
        />
      </div>
      {images.length > 1 && (
        <div className="grid grid-cols-5 gap-2">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}`}
              aria-current={i === active}
              className={`overflow-hidden rounded-lg border-2 bg-white transition-colors ${
                i === active ? "border-brand-600" : "border-transparent hover:border-slate-300"
              }`}
            >
              <ProductImage imageUrl={img.image} alt="" sizes="96px" className="aspect-square w-full" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
