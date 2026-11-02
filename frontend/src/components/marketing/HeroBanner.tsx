import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Tag } from "lucide-react";
import { ProductImage } from "@/components/product/ProductImage";
import { formatPrice } from "@/lib/format";
import { discountPercent, priceRange } from "@/lib/product";
import type { Category, Product } from "@/lib/types";

/**
 * Homepage hero: a main banner with a collage of live product photos, plus
 * two promo tiles (a spotlight product and a department's entry price). All
 * built from catalog data, so nothing here goes stale when stock changes.
 */
export function HeroBanner({
  collage,
  spotlight,
  promoCategory,
  promoFromPrice,
}: {
  collage: Product[];
  spotlight?: Product;
  promoCategory?: Category;
  promoFromPrice?: { amount: number; currency: string };
}) {
  const spotlightDiscount = spotlight ? discountPercent(spotlight) : null;

  return (
    <section className="mb-8 grid gap-4 lg:grid-cols-3">
      {/* Main banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 lg:col-span-2">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent-500/20 blur-3xl" />
        <div className="relative grid min-h-[300px] items-center gap-6 p-6 sm:min-h-[360px] sm:p-10 md:grid-cols-[1.2fr_1fr]">
          <div className="flex flex-col gap-4">
            <span className="flex w-fit items-center gap-1.5 rounded-full bg-accent-500/20 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-accent-300">
              <Tag className="h-3.5 w-3.5" aria-hidden /> Deals every day
            </span>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
              Everything you need, delivered to your door
            </h1>
            <p className="max-w-md text-sm text-brand-100 sm:text-base">
              Phones, electronics, fashion, home essentials and groceries. Genuine products at great prices, anywhere in Uganda.
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              <Link
                href="/shop?on_sale=true"
                className="inline-flex items-center gap-2 rounded-lg bg-accent-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-accent-500/20 transition-all hover:bg-accent-600 active:scale-[0.98]"
              >
                Shop top deals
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

          {collage.length >= 4 && (
            <div className="hidden grid-cols-2 gap-3 md:grid" aria-hidden>
              {collage.slice(0, 4).map((p, i) => (
                <div
                  key={p.id}
                  className={`relative aspect-square overflow-hidden rounded-xl bg-white shadow-xl ${
                    i % 2 === 1 ? "translate-y-4" : ""
                  }`}
                >
                  <Image src={p.images[0].image} alt="" fill sizes="160px" className="object-contain p-2" />
                </div>
              ))}
            </div>
          )}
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
              <p className="text-xs font-semibold uppercase tracking-wide text-accent-600">
                {spotlightDiscount ? `Save ${spotlightDiscount}%` : "Featured"}
              </p>
              <p className="mt-1 line-clamp-2 text-lg font-bold leading-snug text-slate-900">{spotlight.name}</p>
              <p className="mt-1 text-sm text-slate-500">
                Now <span className="font-semibold text-slate-900">{formatPrice(priceRange(spotlight).min, spotlight.currency)}</span>
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-600 transition-all group-hover:gap-2">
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
            {promoCategory.image && (
              <Image
                src={promoCategory.image}
                alt=""
                fill
                // In the hero, so on screen at load: fetch it first, not lazily. Full width on phones.
                priority
                sizes="(min-width: 1024px) 33vw, 100vw"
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
              <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-white transition-all group-hover:gap-2">
                Explore <ArrowRight className="h-4 w-4" aria-hidden />
              </span>
            </div>
          </Link>
        )}
      </div>
    </section>
  );
}
