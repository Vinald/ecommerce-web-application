import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { ProductImage } from "@/components/ProductImage";
import type { Product } from "@/lib/types";

const LOW_STOCK_THRESHOLD = 5;

export function ProductCard({ product }: { product: Product }) {
  const totalStock = product.variants.reduce((sum, v) => sum + v.stock_quantity, 0);

  return (
    <Link href={`/products/${product.slug}`} className="block">
      <div className="relative mb-2">
        <ProductImage categorySlug={product.category?.slug} className="aspect-square" />
        {totalStock === 0 ? (
          <span className="absolute top-2 left-2 text-xs font-medium px-2 py-0.5 rounded-full bg-red-600 text-white">
            Out of stock
          </span>
        ) : totalStock <= LOW_STOCK_THRESHOLD ? (
          <span className="absolute top-2 left-2 text-xs font-medium px-2 py-0.5 rounded-full bg-amber-500 text-white">
            Low stock
          </span>
        ) : null}
      </div>
      <p className="text-sm font-medium">{product.name}</p>
      <p className="text-sm text-gray-500">{formatPrice(product.price_cents, product.currency)}</p>
    </Link>
  );
}
