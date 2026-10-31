"use client";

import { useState } from "react";
import { Camera, ChevronLeft, ChevronRight } from "lucide-react";
import { ProductImage } from "@/components/product/ProductImage";
import type { Product } from "@/lib/types";

/** Large landscape gallery with arrows, a photo counter, and a thumbnail strip. */
export function ProductGallery({ product }: { product: Product }) {
  const images = [...product.images].sort((a, b) => a.position - b.position);
  const [active, setActive] = useState(0);
  const current = images[active];
  const many = images.length > 1;
  const step = (delta: number) => setActive((i) => (i + delta + images.length) % images.length);
  const arrow =
    "absolute top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-md transition hover:bg-white";

  return (
    <div>
      <div className="relative bg-slate-50">
        <ProductImage
          categorySlug={product.category?.slug}
          imageUrl={current?.image}
          alt={current?.alt_text || product.name}
          sizes="(min-width: 1024px) 65vw, 100vw"
          priority
          className="aspect-[4/3] w-full sm:aspect-[16/10]"
        />
        {many && (
          <>
            <button type="button" onClick={() => step(-1)} className={`${arrow} left-3`} aria-label="Previous image">
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <button type="button" onClick={() => step(1)} className={`${arrow} right-3`} aria-label="Next image">
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </>
        )}
        {images.length > 0 && (
          <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-md bg-slate-900/60 px-2 py-1 text-xs font-medium text-white">
            <Camera className="h-3.5 w-3.5" aria-hidden /> {active + 1}/{images.length}
          </span>
        )}
      </div>

      {many && (
        <div className="grid grid-cols-5 gap-1 bg-slate-50 p-1">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}`}
              aria-current={i === active}
              className={`overflow-hidden border-2 bg-white transition-colors ${
                i === active ? "border-brand-600" : "border-transparent hover:border-slate-300"
              }`}
            >
              <ProductImage imageUrl={img.image} alt="" sizes="200px" fit="cover" className="aspect-square w-full" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
