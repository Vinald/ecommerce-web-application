import Link from "next/link";
import { redirect } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { getBestSellers, getBrands, getCategories, getFeaturedProducts, getLatestProducts, getProducts } from "@/lib/api";
import { priceRange } from "@/lib/product";
import { ProductSection } from "@/components/product/ProductSection";
import { CategoryTile } from "@/components/product/CategoryTile";
import { BrandTile } from "@/components/product/BrandTile";
import { TrustBadges } from "@/components/product/TrustBadges";
import { HeroBanner } from "@/components/marketing/HeroBanner";
import { WhatsAppLink } from "@/components/marketing/WhatsAppLink";
import { SectionHeader } from "@/components/ui/SectionHeader";

// Refreshed via ISR (see revalidate in lib/api.ts)
export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  // Browsing/filtering lives on /shop now; keep old /?category=... links working.
  const params = await searchParams;
  const query = new URLSearchParams(
    Object.entries(params).filter((entry): entry is [string, string] => typeof entry[1] === "string")
  ).toString();
  if (query) redirect(`/shop?${query}`);

  const [{ results: products }, { results: categories }, { results: brands }, featured, latest, bestSellers] =
    await Promise.all([
      getProducts(),
      getCategories(),
      getBrands(),
      getFeaturedProducts().then((r) => r.results),
      getLatestProducts().then((r) => r.results.slice(0, 5)),
      getBestSellers().then((r) => r.slice(0, 5)),
    ]);

  const spotlight = featured.find((p) => p.images.length > 0) ?? featured[0];
  // Promote the second category (the first is the hero's main CTA) by its cheapest product.
  const promoCategory = categories[1];
  const promoPrices = products.filter((p) => p.category?.id === promoCategory?.id).map((p) => priceRange(p).min);
  const promoFromPrice = promoPrices.length
    ? { amount: Math.min(...promoPrices), currency: products[0].currency }
    : undefined;

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
      <HeroBanner
        primaryCategory={categories[0]}
        spotlight={spotlight}
        promoCategory={promoCategory}
        promoFromPrice={promoFromPrice}
      />

      <TrustBadges className="mb-14" />

      {categories.length > 0 && (
        <section className="mb-14 animate-fade-in-up">
          <SectionHeader title="Shop by category" href="/shop" />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {categories.map((c) => (
              <CategoryTile key={c.id} category={c} />
            ))}
          </div>
        </section>
      )}

      <ProductSection
        title="Featured products"
        subtitle="Hand-picked boards to start your next project"
        products={featured.slice(0, 5)}
        viewAllHref="/shop?featured=true"
      />
      <ProductSection title="Best sellers" subtitle="What makers in Uganda are buying" products={bestSellers} />

      <section className="mb-14 flex flex-col items-start justify-between gap-4 rounded-2xl bg-gradient-to-r from-brand-700 to-brand-900 p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="text-xl font-bold sm:text-2xl">Can&apos;t find the part you need?</h2>
          <p className="mt-1 text-sm text-brand-100">
            Tell us what you&apos;re building and we&apos;ll help you source the right components.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <WhatsAppLink
            message="Hi! I'm looking for a part that isn't listed on your site."
            className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-brand-800 transition-colors hover:bg-brand-50"
          >
            <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp us
          </WhatsAppLink>
          <Link
            href="/contact"
            className="inline-flex items-center rounded-lg border border-white/40 px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-white/10"
          >
            Contact us
          </Link>
        </div>
      </section>

      <ProductSection
        title="New arrivals"
        subtitle="Fresh stock, just landed"
        products={latest}
        viewAllHref="/shop?sort=-created_at"
      />

      {brands.length > 0 && (
        <section className="mb-6 animate-fade-in-up">
          <SectionHeader title="Shop by brand" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
            {brands.map((b) => (
              <BrandTile key={b.id} brand={b} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
