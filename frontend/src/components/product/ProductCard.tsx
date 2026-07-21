import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { ProductImage } from "@/components/product/ProductImage";
import type { Product } from "@/lib/types";

const LOW_STOCK_THRESHOLD = 5;

export function ProductCard({ product }: { product: Product }) {
  const totalStock = product.variants.reduce((sum, v) => sum + v.stock_quantity, 0);

  return (
    <Link
      href={`/products/${product.slug}`}
      className="block group rounded-lg transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft p-1.5 -m-1.5"
    >
      <div className="relative mb-2 overflow-hidden rounded-lg">
        <ProductImage
          categorySlug={product.category?.slug}
          imageUrl={product.images[0]?.image}
          alt={product.name}
          className="aspect-square transition-transform duration-300 group-hover:scale-105"
        />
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
      <p className="text-sm font-medium transition-colors group-hover:text-indigo-600">{product.name}</p>
      <p className="text-sm text-gray-500">{formatPrice(product.price, product.currency)}</p>
    </Link>
  );
}
