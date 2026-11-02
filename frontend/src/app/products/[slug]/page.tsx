import type { Metadata } from "next";
import type { Product } from "@/lib/types";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, CheckCircle2, Mail, MapPin, MessageCircle, Store, Zap } from "lucide-react";
import { getCategories, getProduct, getProducts } from "@/lib/api";
import { parentOf } from "@/lib/categories";
import { formatPrice } from "@/lib/format";
import { priceRange, totalStock } from "@/lib/product";
import { AddToCart } from "@/components/product/AddToCart";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductSection } from "@/components/product/ProductSection";
import { ShareButton } from "@/components/product/ShareButton";
import { WishlistButton } from "@/components/product/WishlistButton";
import { RecentlyViewed, RecordProductView } from "@/components/product/RecentlyViewed";
import { TrackEvent } from "@/components/analytics/Analytics";
import { WhatsAppLink } from "@/components/marketing/WhatsAppLink";
import { Countdown } from "@/components/promotions/Countdown";
import { SoldBar } from "@/components/promotions/SoldBar";
import { ReviewsSection } from "@/components/reviews/ReviewsSection";
import { StarRating } from "@/components/reviews/StarRating";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { BUSINESS_NAME, BUSINESS_SHORT_NAME, SITE_URL } from "@/lib/constants";

type Props = { params: Promise<{ slug: string }> };

// Unknown slugs get a real 404 instead of the generic error screen.
async function loadProduct(slug: string) {
  try {
    return await getProduct(slug);
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("API error 404")) notFound();
    throw err;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadProduct(slug);
  const image = product.images[0]?.image;
  return {
    title: `${product.name} | ${BUSINESS_SHORT_NAME}`,
    description: metaDescription(product),
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: product.name,
      description: metaDescription(product),
      url: `/products/${product.slug}`,
      images: image ? [{ url: image, alt: product.name }] : undefined,
    },
  };
}

const BUYER_TIPS = [
  "Pay securely online at checkout. Never send money to a personal number",
  "Check your order when it's delivered, before signing for it",
  "Unused items can be returned within 7 days of delivery",
  "Questions about a product? Chat with us before you buy",
];

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-slate-200 bg-white ${className}`}>{children}</div>;
}

/** The product's own description, or a summary for products that don't have one yet. Search engines show ~160 characters. */
function metaDescription(product: Product) {
  const text = product.description?.trim() || `Buy ${product.name} at ${BUSINESS_SHORT_NAME}, with delivery across Uganda.`;
  return text.length > 160 ? `${text.slice(0, 157).trimEnd()}…` : text;
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await loadProduct(slug);
  const { results: categories } = await getCategories();
  const category = categories.find((c) => c.id === product.category?.id);
  const department = category ? parentOf(categories, category) : undefined;
  const related = product.category
    ? (await getProducts({ category: product.category.slug })).results.filter((p) => p.slug !== product.slug).slice(0, 4)
    : [];

  const stock = totalStock(product);
  // schema.org Product data so search engines can show price, availability, and stars.
  const { min: lowPrice, max: highPrice } = priceRange(product);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: metaDescription(product),
    image: product.images.map((i) => i.image),
    sku: product.variants[0]?.sku,
    brand: product.brand ? { "@type": "Brand", name: product.brand.name } : undefined,
    category: product.category?.name,
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: product.currency,
      lowPrice,
      highPrice,
      offerCount: product.variants.length,
      availability: stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${SITE_URL}/products/${product.slug}`,
      seller: { "@type": "Organization", name: BUSINESS_NAME },
    },
    aggregateRating:
      product.rating_count > 0
        ? { "@type": "AggregateRating", ratingValue: Number(product.rating_avg), reviewCount: product.rating_count }
        : undefined,
  };
  // Attribute grid (value over label), like classifieds detail pages.
  const optionKeys = Array.from(new Set(product.variants.flatMap((v) => Object.keys(v.attributes))));
  const details: { label: string; value: string; href?: string }[] = [
    ...(product.brand ? [{ label: "Brand", value: product.brand.name, href: `/shop?brand=${product.brand.slug}` }] : []),
    ...(product.category
      ? [{ label: "Category", value: product.category.name, href: `/shop?category=${product.category.slug}` }]
      : []),
    ...(department ? [{ label: "Department", value: department.name, href: `/shop?category=${department.slug}` }] : []),
    ...optionKeys.map((key) => ({
      label: key,
      value: Array.from(new Set(product.variants.map((v) => v.attributes[key]).filter(Boolean))).join(", "),
    })),
    ...(product.variants.length === 1 ? [{ label: "SKU", value: product.variants[0].sku }] : []),
    { label: "Availability", value: stock > 0 ? `${stock} in stock` : "Out of stock" },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 animate-fade-in-up sm:pb-10">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          ...(department ? [{ label: department.name, href: `/shop?category=${department.slug}` }] : []),
          ...(product.category
            ? [{ label: product.category.name, href: `/shop?category=${product.category.slug}` }]
            : []),
          { label: product.name },
        ]}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Left: gallery, title, details, description */}
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <ProductGallery product={product} />
            <div className="p-5 sm:p-6">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{product.name}</h1>
              <a href="#reviews" className="mt-2 inline-flex items-center gap-2 text-sm text-slate-600 hover:text-brand-600">
                <StarRating value={Number(product.rating_avg)} size="sm" />
                {product.rating_count > 0 ? (
                  <span>
                    {Number(product.rating_avg).toFixed(1)} · {product.rating_count} review{product.rating_count === 1 ? "" : "s"}
                  </span>
                ) : (
                  <span>No reviews yet</span>
                )}
              </a>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                {product.is_featured && (
                  <span className="rounded border border-brand-200 bg-brand-50 px-1.5 py-0.5 font-medium text-brand-700">
                    Featured
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden /> Kampala · Delivery across Uganda
                </span>
                <span className="flex items-center gap-1">
                  <Store className="h-3.5 w-3.5" aria-hidden /> Sold by {BUSINESS_SHORT_NAME}
                </span>
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-slate-100 pt-5">
                {details.map((d) => (
                  <div key={d.label} className="flex flex-col-reverse">
                    <dt className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-500">{d.label}</dt>
                    <dd className="text-sm font-medium text-slate-900">
                      {d.href ? (
                        <Link href={d.href} className="text-brand-600 underline-offset-2 hover:underline">
                          {d.value}
                        </Link>
                      ) : (
                        d.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="mb-3 text-lg font-bold text-slate-900">Description</h2>
            <p className="whitespace-pre-line leading-relaxed text-slate-600">{product.description}</p>
          </Card>

          <ReviewsSection slug={product.slug} />

          <Card className="p-5 sm:p-6">
            <h2 className="mb-3 text-lg font-bold text-slate-900">Delivery &amp; returns</h2>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>We deliver across Uganda. Delivery time and cost are confirmed when your order is placed.</li>
              <li>Unused items in their original packaging can be returned within 7 days of delivery.</li>
            </ul>
          </Card>
        </div>

        {/* Right: price + buy, seller, tips */}
        <aside className="space-y-4 lg:sticky lg:top-36">
          <Card className="p-5">
            {product.brand && (
              <Link
                href={`/shop?brand=${product.brand.slug}`}
                className="mb-3 inline-block text-xs font-semibold uppercase tracking-wide text-brand-600 hover:text-brand-800"
              >
                {product.brand.name}
              </Link>
            )}
            {product.flash_sale && (
              <div className="mb-4 rounded-xl bg-gradient-to-r from-accent-500 to-accent-600 p-3 text-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 font-extrabold">
                    <Zap className="h-4 w-4 fill-white" aria-hidden /> Flash sale
                  </p>
                  <span className="flex items-center gap-1.5 text-xs font-medium">
                    Ends in <Countdown endsAt={product.flash_sale.ends_at} />
                  </span>
                </div>
                <SoldBar sale={product.flash_sale} className="mt-2 rounded-lg bg-white/95 p-2" />
              </div>
            )}
            <AddToCart product={product} />
            <div className="mt-3">
              <WishlistButton productId={product.id} variant="button" />
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-3">
              <Image src="/images/logo-mark.png" alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-full" />
              <div className="min-w-0">
                <p className="font-bold text-slate-900">{BUSINESS_SHORT_NAME}</p>
                <p className="flex items-center gap-1 text-xs text-emerald-700">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Official store · Kampala
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-2">
              <WhatsAppLink
                message={`Hi, I'm interested in: ${product.name} (from ${formatPrice(priceRange(product).min, product.currency)})`}
                className="flex items-center justify-center gap-2 rounded-lg bg-green-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-green-700"
              >
                <MessageCircle className="h-4 w-4" aria-hidden /> Chat on WhatsApp
              </WhatsAppLink>
              <Link
                href="/contact"
                className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Mail className="h-4 w-4" aria-hidden /> Contact us
              </Link>
            </div>
            <div className="mt-3 flex justify-center border-t border-slate-100 pt-3">
              <ShareButton />
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-center font-bold text-slate-900">Buyer tips</h2>
            <ul className="space-y-2 text-sm text-slate-600">
              {BUYER_TIPS.map((tip) => (
                <li key={tip} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden />
                  {tip}
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>

      <script
        type="application/ld+json"
        // Escape "<" so product text can never close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <RecordProductView product={product} />
      <TrackEvent
        event="view_item"
        currency={product.currency}
        value={product.price}
        items={[
          { item_id: product.id, item_name: product.name, item_category: product.category.name, price: product.price, quantity: 1 },
        ]}
      />
      <RecentlyViewed excludeId={product.id} className="mt-12" />

      {related.length > 0 && (
        <div className="mt-12">
          <ProductSection
            title="Similar products"
            products={related}
            viewAllHref={product.category ? `/shop?category=${product.category.slug}` : undefined}
          />
        </div>
      )}
    </main>
  );
}
