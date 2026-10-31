import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductImage } from "@/components/product/ProductImage";
import type { Category } from "@/lib/types";

// Real photos for the four known catalog categories (credits: see
// frontend/public/images/CREDITS.md). Falls back to the placeholder tile for
// any category slug that isn't one of these — e.g. a newly added category.
export const CATEGORY_PHOTOS: Record<string, string> = {
  "development-boards": "/images/category-development-boards.jpg",
  "sensors-modules": "/images/category-sensors-modules.jpg",
  "communication-modules": "/images/category-communication-modules.jpg",
  "components-tools": "/images/category-components-tools.jpg",
};

export function CategoryTile({ category }: { category: Category }) {
  const photo = CATEGORY_PHOTOS[category.slug];

  return (
    <Link
      href={`/shop?category=${category.slug}`}
      className="group relative block aspect-[4/3] overflow-hidden rounded-xl bg-slate-200"
    >
      {photo ? (
        <Image
          src={photo}
          alt=""
          fill
          sizes="(min-width: 1024px) 25vw, 50vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <ProductImage
          categorySlug={category.slug}
          className="h-full w-full transition-transform duration-500 group-hover:scale-105"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3 sm:p-4">
        <p className="text-sm font-semibold leading-tight text-white sm:text-base">{category.name}</p>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur transition-colors group-hover:bg-accent-500">
          <ArrowRight className="h-4 w-4" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
