import Image from "next/image";
import Link from "next/link";
import { ProductImage } from "@/components/product/ProductImage";
import type { Category } from "@/lib/types";

// Real photos for the four known catalog categories (credits: see
// frontend/public/images/CREDITS.md). Falls back to the SVG icon tile for any
// category slug that isn't one of these — e.g. a newly added category.
const CATEGORY_PHOTOS: Record<string, string> = {
  "development-boards": "/images/category-development-boards.jpg",
  "sensors-modules": "/images/category-sensors-modules.jpg",
  "communication-modules": "/images/category-communication-modules.jpg",
  "components-tools": "/images/category-components-tools.jpg",
};

export function CategoryTile({ category }: { category: Category }) {
  const photo = CATEGORY_PHOTOS[category.slug];

  return (
    <Link
      href={`/?category=${category.slug}`}
      className="block group rounded-lg transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft p-1.5 -m-1.5"
    >
      <div className="relative overflow-hidden rounded-lg mb-2 aspect-square">
        {photo ? (
          <Image
            src={photo}
            alt={category.name}
            fill
            sizes="(min-width: 640px) 25vw, 50vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <ProductImage
            categorySlug={category.slug}
            className="w-full h-full transition-transform duration-300 group-hover:scale-105"
          />
        )}
      </div>
      <p className="text-sm font-medium text-center transition-colors group-hover:text-indigo-600">
        {category.name}
      </p>
    </Link>
  );
}
