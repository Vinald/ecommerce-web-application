import { getProduct } from "@/lib/api";

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const product = await getProduct(params.slug);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-semibold">{product.name}</h1>
      <p className="text-gray-600 mt-2">{product.description}</p>
      <p className="text-xl font-bold mt-4">
        {(product.price_cents / 100).toFixed(2)} {product.currency}
      </p>
      <button className="mt-6 px-6 py-3 bg-black text-white rounded-lg">Add to cart</button>
    </main>
  );
}
