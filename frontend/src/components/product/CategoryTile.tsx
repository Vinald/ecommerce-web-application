import Link from "next/link";
import { ProductImage } from "@/components/product/ProductImage";
import type { Category } from "@/lib/types";

export function CategoryTile({ category }: { category: Category }) {
  return (
    <Link
      href={`/?category=${category.slug}`}
      className="block group rounded-lg transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft p-1.5 -m-1.5"
    >
      <div className="overflow-hidden rounded-lg mb-2">
        <ProductImage
          categorySlug={category.slug}
          className="aspect-square transition-transform duration-300 group-hover:scale-105"
        />
      </div>
      <p className="text-sm font-medium text-center transition-colors group-hover:text-indigo-600">
        {category.name}
      </p>
    </Link>
  );
}
