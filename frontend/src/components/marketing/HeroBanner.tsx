import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductImage } from "@/components/product/ProductImage";
import { CATEGORY_PHOTOS } from "@/components/product/CategoryTile";
import { formatPrice } from "@/lib/format";
import { priceRange } from "@/lib/product";
import type { Category, Product } from "@/lib/types";

/**
 * Homepage hero: a main banner plus two promo tiles built from live catalog
 * data (a featured product and the cheapest entry point into a category), so
 * nothing here goes stale when products or prices change.
 */
export function HeroBanner({
  primaryCategory,
  spotlight,
  promoCategory,
  promoFromPrice,
}: {
  primaryCategory?: Category;
  spotlight?: Product;
  promoCategory?: Category;
  promoFromPrice?: { amount: number; currency: string };
}) {
  return (
    <section className="mb-8 grid gap-4 lg:grid-cols-3">
      {/* Main banner */}
      <div className="relative overflow-hidden rounded-2xl bg-brand-950 lg:col-span-2">
        <Image
          src="/images/about-hero.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 66vw, 100vw"
          className="object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-brand-950 via-brand-950/80 to-transparent" />
        <div className="relative flex min-h-[300px] flex-col justify-center gap-4 p-6 sm:min-h-[360px] sm:p-10">
          <span className="w-fit rounded-full bg-accent-500/20 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-accent-300">
            Electronics for makers &amp; engineers
          </span>
          <h1 className="max-w-lg text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            Genuine parts for your next build
          </h1>
          <p className="max-w-md text-sm text-brand-100 sm:text-base">
            Development boards, sensors, and modules for students, hobbyists, and engineers across Uganda.
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link
              href={primaryCategory ? `/shop?category=${primaryCategory.slug}` : "/shop"}
              className="inline-flex items-center gap-2 rounded-lg bg-accent-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-accent-500/20 transition-all hover:bg-accent-600 active:scale-[0.98]"
            >
              Shop {primaryCategory ? primaryCategory.name.toLowerCase() : "now"}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/shop"
              className="inline-flex items-center rounded-lg border border-white/30 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              Browse all products
            </Link>
          </div>
        </div>
      </div>

      {/* Promo tiles */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        {spotlight && (
          <Link
            href={`/products/${spotlight.slug}`}
            className="group relative flex items-center gap-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-accent-600">Featured</p>
              <p className="mt-1 line-clamp-2 text-lg font-bold leading-snug text-slate-900">{spotlight.name}</p>
              <p className="mt-1 text-sm text-slate-500">
                From <span className="font-semibold text-slate-900">{formatPrice(priceRange(spotlight).min, spotlight.currency)}</span>
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-600 group-hover:gap-2 transition-all">
                Shop now <ArrowRight className="h-4 w-4" aria-hidden />
              </span>
            </div>
            <ProductImage
              categorySlug={spotlight.category?.slug}
              imageUrl={spotlight.images[0]?.image}
              alt={spotlight.name}
              sizes="160px"
              className="h-28 w-28 shrink-0 rounded-xl transition-transform duration-300 group-hover:scale-105 sm:h-32 sm:w-32"
            />
          </Link>
        )}

        {promoCategory && (
          <Link
            href={`/shop?category=${promoCategory.slug}`}
            className="group relative flex min-h-[160px] overflow-hidden rounded-2xl bg-slate-900"
          >
            {CATEGORY_PHOTOS[promoCategory.slug] && (
              <Image
                src={CATEGORY_PHOTOS[promoCategory.slug]}
                alt=""
                fill
                sizes="(min-width: 1024px) 33vw, 50vw"
                className="object-cover opacity-50 transition-transform duration-500 group-hover:scale-105"
              />
            )}
            <div className="relative flex flex-col justify-end p-5">
              <p className="text-lg font-bold text-white">{promoCategory.name}</p>
              {promoFromPrice && (
                <p className="text-sm text-slate-200">
                  From <span className="font-semibold text-accent-300">{formatPrice(promoFromPrice.amount, promoFromPrice.currency)}</span>
                </p>
              )}
              <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-white group-hover:gap-2 transition-all">
                Explore <ArrowRight className="h-4 w-4" aria-hidden />
              </span>
            </div>
          </Link>
        )}
      </div>
    </section>
  );
}
