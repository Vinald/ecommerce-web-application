import Link from "next/link";
import { getProducts } from "@/lib/api";

// Statically generated at build time, refreshed via ISR (see revalidate in lib/api.ts)
export default async function HomePage() {
  const { results: products } = await getProducts();

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-2xl font-semibold mb-6">Shop</h1>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
        {products.map((p) => (
          <Link key={p.id} href={`/products/${p.slug}`} className="block">
            <div className="aspect-square bg-gray-100 rounded-lg mb-2" />
            <p className="text-sm font-medium">{p.name}</p>
            <p className="text-sm text-gray-500">
              {(p.price_cents / 100).toFixed(2)} {p.currency}
            </p>
          </Link>
        ))}
      </div>
    </main>
  );
}
