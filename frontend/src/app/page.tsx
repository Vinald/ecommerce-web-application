import Link from "next/link";
import { redirect } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { getBestSellers, getBrands, getCategories, getFlashSales, getLatestProducts, getProducts } from "@/lib/api";
import { departments } from "@/lib/categories";
import { discountPercent, priceRange } from "@/lib/product";
import { ProductSection } from "@/components/product/ProductSection";
import { CategoryTile } from "@/components/product/CategoryTile";
import { BrandTile } from "@/components/product/BrandTile";
import { TrustBadges } from "@/components/product/TrustBadges";
import { HeroBanner } from "@/components/marketing/HeroBanner";
import { WhatsAppLink } from "@/components/marketing/WhatsAppLink";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { RecentlyViewed } from "@/components/product/RecentlyViewed";
import { FlashSaleSection } from "@/components/promotions/FlashSaleSection";
import type { Product } from "@/lib/types";

const RAIL_SIZE = 4;
const MAX_DEPARTMENT_RAILS = 4;

// Refreshed via ISR (see revalidate in lib/api.ts)
export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  // Browsing/filtering lives on /shop now; keep old /?category=... links working.
  const params = await searchParams;
  const query = new URLSearchParams(
    Object.entries(params).filter((entry): entry is [string, string] => typeof entry[1] === "string")
  ).toString();
  if (query) redirect(`/shop?${query}`);

  const [{ results: categories }, { results: brands }, deals, latest, bestSellers, flashSales] = await Promise.all([
    getCategories(),
    getBrands(),
    getProducts({ onSale: true }).then((r) => r.results),
    getLatestProducts().then((r) => r.results.slice(0, RAIL_SIZE)),
    getBestSellers().then((r) => r.slice(0, RAIL_SIZE)),
    getFlashSales().then((r) => r.results).catch(() => [] as Product[]),
  ]);

  const depts = departments(categories);
  const deptProducts = await Promise.all(depts.map((d) => getProducts({ category: d.slug }).then((r) => r.results)));
  const rails = depts
    .map((dept, i) => ({ dept, products: deptProducts[i] }))
    .filter((r) => r.products.length >= 3)
    .slice(0, MAX_DEPARTMENT_RAILS);

  // Hero: the biggest photographed deal as the spotlight, and one photographed
  // product per department for the collage so it shows the store's range.
  const withPhoto = (p: Product) => p.images.length > 0;
  const spotlight = [...deals].filter(withPhoto).sort((a, b) => (discountPercent(b) ?? 0) - (discountPercent(a) ?? 0))[0];
  const collage = deptProducts
    .map((list) => list.find((p) => withPhoto(p) && p.id !== spotlight?.id))
    .filter((p): p is Product => !!p);
  const promoIndex = depts.length > 1 ? 1 : 0;
  const promoPrices = (deptProducts[promoIndex] ?? []).map((p) => priceRange(p).min);
  const promoFromPrice = promoPrices.length
    ? { amount: Math.min(...promoPrices), currency: deptProducts[promoIndex][0].currency }
    : undefined;

  const departmentRail = (r: (typeof rails)[number]) => (
    <ProductSection
      key={r.dept.id}
      title={r.dept.name}
      products={r.products.slice(0, RAIL_SIZE)}
      viewAllHref={`/shop?category=${r.dept.slug}`}
    />
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
      <HeroBanner
        collage={collage}
        spotlight={spotlight}
        promoCategory={depts[promoIndex]}
        promoFromPrice={promoFromPrice}
      />

      <TrustBadges className="mb-14" />

      {depts.length > 0 && (
        <section className="mb-14 animate-fade-in-up">
          <SectionHeader title="Shop by department" href="/shop" />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {depts.map((c) => (
              <CategoryTile key={c.id} category={c} />
            ))}
          </div>
        </section>
      )}

      <FlashSaleSection products={flashSales} />

      <ProductSection
        title="Top deals"
        subtitle="Big savings across every department"
        products={deals.slice(0, RAIL_SIZE)}
        viewAllHref="/shop?on_sale=true"
        highlight
      />
      <ProductSection title="Best sellers" subtitle="What shoppers in Uganda are buying" products={bestSellers} />

      {rails.slice(0, 2).map(departmentRail)}

      <section className="mb-14 flex flex-col items-start justify-between gap-4 rounded-2xl bg-gradient-to-r from-brand-700 to-brand-900 p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="text-xl font-bold sm:text-2xl">Can&apos;t find what you&apos;re looking for?</h2>
          <p className="mt-1 text-sm text-brand-100">Tell us what you need and we&apos;ll help you find it.</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <WhatsAppLink
            message="Hi! I'm looking for a product that isn't listed on your site."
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

      {rails.slice(2).map(departmentRail)}

      <RecentlyViewed className="mb-14" />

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
