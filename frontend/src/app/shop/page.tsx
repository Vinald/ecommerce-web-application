import Link from "next/link";
import type { Metadata } from "next";
import { SearchX, X } from "lucide-react";
import { getBrands, getCategories, getProducts, productQuery, type ProductFilters } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { SHOP_PAGE_SIZE, shopHref, type ShopParams } from "@/lib/shop";
import { parentOf } from "@/lib/categories";
import { ProductGrid } from "@/components/shop/ProductGrid";
import { TrackEvent } from "@/components/analytics/Analytics";
import { ShopFilters } from "@/components/shop/ShopFilters";
import { MobileFilters } from "@/components/shop/MobileFilters";
import { SortSelect } from "@/components/shop/SortSelect";
import { Pagination } from "@/components/shop/Pagination";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { BUSINESS_SHORT_NAME } from "@/lib/constants";

type Props = { searchParams: Promise<ShopParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = await searchParams;
  return {
    title: `${q ? `"${q}" | ` : ""}Shop | ${BUSINESS_SHORT_NAME}`,
    description: q
      ? `Results for "${q}" at ${BUSINESS_SHORT_NAME}: compare prices and order online with delivery across Uganda.`
      : `Shop phones, electronics, fashion and home essentials at ${BUSINESS_SHORT_NAME}, with delivery across Uganda.`,
  };
}

export default async function ShopPage({ searchParams }: Props) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const productFilters: ProductFilters = {
    q: params.q,
    category: params.category,
    brand: params.brand,
    minPrice: params.min_price,
    maxPrice: params.max_price,
    sort: params.sort,
    featured: !!params.featured,
    inStock: !!params.in_stock,
    onSale: !!params.on_sale,
  };
  const query = productQuery(productFilters);

  const [{ results: products, count, next }, { results: categories }, { results: brands }] = await Promise.all([
    getProducts({ ...productFilters, page, cursor: true }),
    getCategories(),
    getBrands(),
  ]);

  const category = categories.find((c) => c.slug === params.category);
  const department = category ? parentOf(categories, category) : undefined;
  const brand = brands.find((b) => b.slug === params.brand);
  const totalPages = Math.ceil(count / SHOP_PAGE_SIZE);
  const currency = products[0]?.currency ?? "UGX";

  const title = params.q
    ? `Results for “${params.q}”`
    : category?.name ??
      (brand
        ? `${brand.name} products`
        : params.on_sale
          ? "Top deals"
          : params.featured
            ? "Featured products"
            : "All products");

  // Removable chips for every active filter.
  const chips: { label: string; href: string }[] = [
    params.q && { label: `Search: ${params.q}`, href: shopHref(params, { q: undefined }) },
    category && { label: category.name, href: shopHref(params, { category: undefined }) },
    brand && { label: brand.name, href: shopHref(params, { brand: undefined }) },
    params.min_price && {
      label: `From ${formatPrice(Number(params.min_price), currency)}`,
      href: shopHref(params, { min_price: undefined }),
    },
    params.max_price && {
      label: `Up to ${formatPrice(Number(params.max_price), currency)}`,
      href: shopHref(params, { max_price: undefined }),
    },
    params.in_stock && { label: "In stock", href: shopHref(params, { in_stock: undefined }) },
    params.featured && { label: "Featured", href: shopHref(params, { featured: undefined }) },
    params.on_sale && { label: "On sale", href: shopHref(params, { on_sale: undefined }) },
  ].filter((c): c is { label: string; href: string } => !!c);

  const filters = <ShopFilters params={params} categories={categories} brands={brands} />;

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
      {params.q && <TrackEvent event="search" searchTerm={params.q} />}
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Shop", href: category || brand || params.q ? "/shop" : undefined },
          ...(department ? [{ label: department.name, href: shopHref({}, { category: department.slug }) }] : []),
          ...(category || brand || params.q ? [{ label: title }] : []),
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block">
          {/* Stays in view while scrolling; if the filters are taller than the screen they scroll on their own,
              so every option (price Apply, availability) is reachable without scrolling the whole page. */}
          <div className="sticky top-36 max-h-[calc(100vh-10rem)] overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-4 [scrollbar-width:thin]">
            {filters}
          </div>
        </aside>

        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
              <p className="mt-1 text-sm text-slate-500">
                {count} product{count === 1 ? "" : "s"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <MobileFilters activeCount={chips.length}>{filters}</MobileFilters>
              <SortSelect params={params} />
            </div>
          </div>

          {chips.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {chips.map((chip) => (
                <Link
                  key={chip.label}
                  href={chip.href}
                  className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 py-1 pl-3 pr-2 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-100"
                >
                  {chip.label}
                  <X className="h-3.5 w-3.5" aria-label="Remove filter" />
                </Link>
              ))}
              <Link
                href="/shop"
                className="inline-flex items-center gap-1 rounded-full bg-slate-900 py-1 pl-2.5 pr-3 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-red-600"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
                Clear all
              </Link>
            </div>
          )}

          {products.length === 0 ? (
            <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <SearchX className="mb-3 h-10 w-10 text-slate-300" aria-hidden />
              <p className="font-semibold text-slate-800">No products match these filters</p>
              <p className="mt-1 text-sm text-slate-500">Try removing a filter or searching for something else.</p>
              <Link
                href="/shop"
                className="mt-5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                View all products
              </Link>
            </div>
          ) : (
            // Keyed by the filters so changing them starts a fresh list.
            <ProductGrid
              key={`${query}|${page}`}
              initialProducts={products}
              total={count}
              initialNext={next}
              query={query}
              startPage={page}
              pageSize={SHOP_PAGE_SIZE}
            />
          )}

          {/* Plain page links for crawlers and screen readers; shoppers get infinite scroll. */}
          <div className="sr-only">
            <Pagination params={params} page={page} totalPages={totalPages} />
          </div>
        </div>
      </div>
    </main>
  );
}
