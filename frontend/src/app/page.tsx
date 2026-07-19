import Link from "next/link";
import { getCategories, getProducts } from "@/lib/api";
import { formatPrice } from "@/lib/format";

// Statically generated at build time, refreshed via ISR (see revalidate in lib/api.ts)
export default async function HomePage({
  searchParams,
}: {
  searchParams: { category?: string; q?: string };
}) {
  const { category, q } = searchParams;
  const [{ results: products }, { results: categories }] = await Promise.all([
    getProducts({ category, q }),
    getCategories(),
  ]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-2xl font-semibold mb-6">Shop</h1>

      <div className="flex flex-wrap gap-2 mb-8">
        <Link
          href="/"
          className={`px-3 py-1.5 text-sm rounded-full border ${
            !category ? "bg-black text-white border-black" : "border-gray-300"
          }`}
        >
          All
        </Link>
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/?category=${c.slug}`}
            className={`px-3 py-1.5 text-sm rounded-full border ${
              category === c.slug ? "bg-black text-white border-black" : "border-gray-300"
            }`}
          >
            {c.name}
          </Link>
        ))}
      </div>

      {products.length === 0 ? (
        <p className="text-gray-500">No products found.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
          {products.map((p) => (
            <Link key={p.id} href={`/products/${p.slug}`} className="block">
              <div className="aspect-square bg-gray-100 rounded-lg mb-2" />
              <p className="text-sm font-medium">{p.name}</p>
              <p className="text-sm text-gray-500">{formatPrice(p.price_cents, p.currency)}</p>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
