import Link from "next/link";
import { getBestSellers, getBrands, getCategories, getFeaturedProducts, getLatestProducts, getProducts } from "@/lib/api";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductSection } from "@/components/product/ProductSection";
import { CategoryTile } from "@/components/product/CategoryTile";
import { BrandTile } from "@/components/product/BrandTile";
import { BUSINESS_SHORT_NAME } from "@/lib/constants";

// Statically generated at build time, refreshed via ISR (see revalidate in lib/api.ts)
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; brand?: string; q?: string; min_price?: string; max_price?: string; sort?: string }>;
}) {
  const { category, brand, q, min_price: minPrice, max_price: maxPrice, sort } = await searchParams;
  const isUnfiltered = !category && !brand && !q && !minPrice && !maxPrice && !sort;

  const [{ results: products }, { results: categories }, { results: brands }, featured, latest, bestSellers] =
    await Promise.all([
      getProducts({ category, brand, q, minPrice, maxPrice, sort }),
      getCategories(),
      getBrands(),
      isUnfiltered ? getFeaturedProducts().then((r) => r.results) : Promise.resolve([]),
      isUnfiltered ? getLatestProducts().then((r) => r.results.slice(0, 6)) : Promise.resolve([]),
      isUnfiltered ? getBestSellers() : Promise.resolve([]),
    ]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight mb-6 animate-fade-in-up">{BUSINESS_SHORT_NAME}</h1>

      {isUnfiltered && (
        <>
          <section className="mb-12 animate-fade-in-up">
            <h2 className="text-xl font-semibold tracking-tight mb-4">Shop by category</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
              {categories.map((c) => (
                <CategoryTile key={c.id} category={c} />
              ))}
            </div>
          </section>

          <section className="mb-12 animate-fade-in-up">
            <h2 className="text-xl font-semibold tracking-tight mb-4">Shop by brand</h2>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-4">
              {brands.map((b) => (
                <BrandTile key={b.id} brand={b} />
              ))}
            </div>
          </section>

          <ProductSection title="Featured" products={featured} />
          <ProductSection title="New Arrivals" products={latest} />
          <ProductSection title="Best Sellers" products={bestSellers} />
        </>
      )}

      <div className="flex flex-wrap gap-2 mb-3">
        <Link
          href="/"
          className={`px-3 py-1.5 text-sm rounded-full border transition-all duration-150 ${
            !category
              ? "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600"
              : "border-gray-300 hover:border-indigo-300 hover:text-indigo-600"
          }`}
        >
          All categories
        </Link>
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/?category=${c.slug}${brand ? `&brand=${brand}` : ""}`}
            className={`px-3 py-1.5 text-sm rounded-full border transition-all duration-150 ${
              category === c.slug
                ? "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600"
                : "border-gray-300 hover:border-indigo-300 hover:text-indigo-600"
            }`}
          >
            {c.name}
          </Link>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 mb-8">
        <Link
          href={category ? `/?category=${category}` : "/"}
          className={`px-3 py-1.5 text-sm rounded-full border transition-all duration-150 ${
            !brand
              ? "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600"
              : "border-gray-300 hover:border-indigo-300 hover:text-indigo-600"
          }`}
        >
          All brands
        </Link>
        {brands.map((b) => (
          <Link
            key={b.id}
            href={`/?brand=${b.slug}${category ? `&category=${category}` : ""}`}
            className={`px-3 py-1.5 text-sm rounded-full border transition-all duration-150 ${
              brand === b.slug
                ? "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600"
                : "border-gray-300 hover:border-indigo-300 hover:text-indigo-600"
            }`}
          >
            {b.name}
          </Link>
        ))}
      </div>

      <form className="flex flex-wrap items-end gap-3 mb-8 p-4 border rounded-lg bg-gray-50">
        {category && <input type="hidden" name="category" value={category} />}
        {brand && <input type="hidden" name="brand" value={brand} />}
        {q && <input type="hidden" name="q" value={q} />}
        <div>
          <label className="block text-xs text-gray-500 mb-1">Min price (UGX)</label>
          <input
            type="number"
            name="min_price"
            min={0}
            defaultValue={minPrice ?? ""}
            className="w-28 border rounded-lg px-2 py-1.5 text-sm transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Max price (UGX)</label>
          <input
            type="number"
            name="max_price"
            min={0}
            defaultValue={maxPrice ?? ""}
            className="w-28 border rounded-lg px-2 py-1.5 text-sm transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Sort by</label>
          <select
            name="sort"
            defaultValue={sort ?? ""}
            className="border rounded-lg px-2 py-1.5 text-sm transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          >
            <option value="">Relevance</option>
            <option value="price">Price: low to high</option>
            <option value="-price">Price: high to low</option>
            <option value="-created_at">Newest</option>
          </select>
        </div>
        <button
          type="submit"
          className="px-4 py-1.5 text-sm bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors active:scale-[0.98]"
        >
          Apply
        </button>
        {(minPrice || maxPrice || sort) && (
          <Link
            href={`/${category ? `?category=${category}` : ""}`}
            className="text-sm text-gray-500 underline hover:text-indigo-600 transition-colors"
          >
            Clear filters
          </Link>
        )}
      </form>

      {products.length === 0 ? (
        <p className="text-gray-500 text-center py-16">No products found.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6 animate-fade-in-up">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </main>
  );
}
