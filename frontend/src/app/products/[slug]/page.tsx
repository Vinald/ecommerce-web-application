import { getProduct } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { AddToCart } from "@/components/AddToCart";
import { ProductImage } from "@/components/ProductImage";

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const product = await getProduct(params.slug);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 grid sm:grid-cols-2 gap-8">
      <ProductImage categorySlug={product.category?.slug} className="w-full aspect-square" />
      <div>
        <h1 className="text-2xl font-semibold">{product.name}</h1>
        <p className="text-gray-600 mt-2">{product.description}</p>
        <p className="text-xl font-bold mt-4">{formatPrice(product.price_cents, product.currency)}</p>
        <AddToCart product={product} />
      </div>
    </main>
  );
}
