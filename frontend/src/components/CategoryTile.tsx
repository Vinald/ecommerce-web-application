import Link from "next/link";
import { ProductImage } from "@/components/ProductImage";
import type { Category } from "@/lib/types";

export function CategoryTile({ category }: { category: Category }) {
  return (
    <Link href={`/?category=${category.slug}`} className="block">
      <ProductImage categorySlug={category.slug} className="aspect-square mb-2" />
      <p className="text-sm font-medium text-center">{category.name}</p>
    </Link>
  );
}
