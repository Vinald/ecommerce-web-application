import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { LOW_STOCK_THRESHOLD, priceRange, totalStock } from "@/lib/product";
import { ProductImage } from "@/components/product/ProductImage";
import { QuickAddButton } from "@/components/product/QuickAddButton";
import type { Product } from "@/lib/types";

export function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const stock = totalStock(product);
  const { min, max } = priceRange(product);
  const href = `/products/${product.slug}`;

  return (
    <div className="group flex flex-col rounded-xl border border-slate-200 bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-soft">
      <Link href={href} className="relative block overflow-hidden rounded-t-xl" tabIndex={-1} aria-hidden>
        <ProductImage
          categorySlug={product.category?.slug}
          imageUrl={product.images[0]?.image}
          alt={product.name}
          priority={priority}
          className="aspect-square transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
          {stock === 0 ? (
            <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs font-medium text-white">Out of stock</span>
          ) : stock <= LOW_STOCK_THRESHOLD ? (
            <span className="rounded-md bg-amber-500 px-2 py-0.5 text-xs font-medium text-white">
              Only {stock} left
            </span>
          ) : null}
          {product.is_featured && (
            <span className="rounded-md bg-brand-600 px-2 py-0.5 text-xs font-medium text-white">Featured</span>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          {product.brand?.name ?? product.category?.name}
        </p>
        <Link
          href={href}
          className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-5 text-slate-800 transition-colors hover:text-brand-600"
        >
          {product.name}
        </Link>
        <p className="mt-auto pt-1 text-base font-bold text-slate-900">
          {min !== max && <span className="mr-1 text-xs font-normal text-slate-500">From</span>}
          {formatPrice(min, product.currency)}
        </p>
        <div className="pt-2">
          <QuickAddButton product={product} inStock={stock > 0} />
        </div>
      </div>
    </div>
  );
}
