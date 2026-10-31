import Link from "next/link";
import { Camera, MapPin } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { LOW_STOCK_THRESHOLD, discountPercent, priceRange, totalStock } from "@/lib/product";
import { ProductImage } from "@/components/product/ProductImage";
import { QuickAddButton } from "@/components/product/QuickAddButton";
import { SoldBar } from "@/components/promotions/SoldBar";
import { StarRating } from "@/components/reviews/StarRating";
import { WishlistButton } from "@/components/product/WishlistButton";
import type { Product } from "@/lib/types";

/**
 * Listing card modelled on classifieds-style marketplaces (Jiji): a large
 * photo first, then price, title, a short description, and status chips.
 */
export function ProductCard({
  product,
  priority,
  unoptimizedImage,
}: {
  product: Product;
  priority?: boolean;
  /** For products fetched in the browser (see ProductImage's `unoptimized`). */
  unoptimizedImage?: boolean;
}) {
  const stock = totalStock(product);
  const { min, max } = priceRange(product);
  const discount = discountPercent(product);
  const href = `/products/${product.slug}`;
  const optionCount = product.variants.length;

  return (
    <div
      className={`group relative flex flex-col overflow-hidden rounded-xl border-2 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft ${
        product.is_featured ? "border-brand-400" : "border-transparent shadow-card"
      }`}
    >
      <Link href={href} className="relative block overflow-hidden bg-slate-100" tabIndex={-1} aria-hidden>
        <ProductImage
          categorySlug={product.category?.slug}
          imageUrl={product.images[0]?.image}
          alt={product.name}
          priority={priority}
          fit="cover"
          unoptimized={unoptimizedImage}
          sizes="(min-width: 1280px) 25vw, (min-width: 640px) 33vw, 50vw"
          className="aspect-[4/5] transition-transform duration-500 group-hover:scale-105"
        />
        {product.is_featured && (
          <span className="absolute left-0 top-3 rounded-r-md bg-brand-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
            Featured
          </span>
        )}
        {product.images.length > 0 && (
          <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded bg-slate-900/60 px-1.5 py-0.5 text-[11px] font-medium text-white">
            <Camera className="h-3 w-3" aria-hidden /> {product.images.length}
          </span>
        )}
      </Link>

      <div className="absolute right-2 top-2 z-10 flex flex-col items-end gap-1.5">
        <WishlistButton productId={product.id} />
        {discount && (
          <span className="rounded-md bg-accent-500 px-1.5 py-0.5 text-xs font-bold text-white shadow">-{discount}%</span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <p className="text-lg font-extrabold leading-tight text-brand-700">
            {min !== max && <span className="mr-1 text-xs font-medium text-slate-500">From</span>}
            {formatPrice(min, product.currency)}
          </p>
          {discount && product.compare_at_price && (
            <p className="text-xs text-slate-400 line-through">{formatPrice(product.compare_at_price, product.currency)}</p>
          )}
        </div>
        <Link
          href={href}
          className="mt-1 line-clamp-2 text-[15px] font-medium leading-snug text-slate-900 transition-colors hover:text-brand-600"
        >
          {product.name}
        </Link>
        {product.rating_count > 0 && (
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <StarRating value={Number(product.rating_avg)} size="xs" />
            <span>({product.rating_count})</span>
          </p>
        )}
        {product.description && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">{product.description}</p>
        )}
        <p className="mt-2 flex items-center gap-1 text-xs text-slate-400">
          <MapPin className="h-3 w-3 shrink-0" aria-hidden />
          <span className="truncate">Kampala · Delivery across Uganda</span>
        </p>

        <div className="mt-auto space-y-2.5 pt-3">
          {product.flash_sale && <SoldBar sale={product.flash_sale} />}
          <div className="flex flex-wrap gap-1">
            {stock === 0 ? (
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">Out of stock</span>
            ) : stock <= LOW_STOCK_THRESHOLD ? (
              <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">Only {stock} left</span>
            ) : (
              <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">In stock</span>
            )}
            {optionCount > 1 && (
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {optionCount} options
              </span>
            )}
          </div>
          <QuickAddButton product={product} inStock={stock > 0} />
        </div>
      </div>
    </div>
  );
}
