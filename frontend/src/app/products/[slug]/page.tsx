import { getProduct, getProducts } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { AddToCart } from "@/components/AddToCart";
import { ProductImage } from "@/components/ProductImage";
import { ProductSection } from "@/components/ProductSection";
import { ShareButton } from "@/components/ShareButton";
import { TrustBadges } from "@/components/TrustBadges";

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const product = await getProduct(params.slug);
  const related = product.category
    ? (await getProducts({ category: product.category.slug })).results
        .filter((p) => p.slug !== product.slug)
        .slice(0, 4)
    : [];

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <div className="grid sm:grid-cols-2 gap-8">
        <ProductImage categorySlug={product.category?.slug} className="w-full aspect-square" />
        <div>
          <h1 className="text-2xl font-semibold">{product.name}</h1>
          <p className="text-gray-600 mt-2">{product.description}</p>
          <p className="text-xl font-bold mt-4">{formatPrice(product.price_cents, product.currency)}</p>
          <AddToCart product={product} />
          <div className="mt-4">
            <ShareButton />
          </div>
        </div>
      </div>

      <TrustBadges />

      {related.length > 0 && (
        <div className="mt-10">
          <ProductSection title="You may also like" products={related} />
        </div>
      )}
    </main>
  );
}
