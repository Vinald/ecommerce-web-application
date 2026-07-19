import Link from "next/link";
import { formatPrice } from "@/lib/format";
import type { Product } from "@/lib/types";

export function ProductCard({ product }: { product: Product }) {
  return (
    <Link href={`/products/${product.slug}`} className="block">
      <div className="aspect-square bg-gray-100 rounded-lg mb-2" />
      <p className="text-sm font-medium">{product.name}</p>
      <p className="text-sm text-gray-500">{formatPrice(product.price_cents, product.currency)}</p>
    </Link>
  );
}
