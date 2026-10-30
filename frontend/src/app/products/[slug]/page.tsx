import { getProduct, getProducts } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { AddToCart } from "@/components/product/AddToCart";
import { ProductImage } from "@/components/product/ProductImage";
import { ProductSection } from "@/components/product/ProductSection";
import { ShareButton } from "@/components/product/ShareButton";
import { TrustBadges } from "@/components/product/TrustBadges";
import { WhatsAppLink } from "@/components/marketing/WhatsAppLink";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  const related = product.category
    ? (await getProducts({ category: product.category.slug })).results
        .filter((p) => p.slug !== product.slug)
        .slice(0, 4)
    : [];

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 animate-fade-in-up">
      <div className="grid sm:grid-cols-2 gap-8">
        <div className="rounded-lg overflow-hidden">
          <ProductImage
            categorySlug={product.category?.slug}
            imageUrl={product.images[0]?.image}
            alt={product.name}
            className="w-full aspect-square"
          />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{product.name}</h1>
          <p className="text-gray-600 mt-2 leading-relaxed">{product.description}</p>
          <p className="text-2xl font-bold mt-4">{formatPrice(product.price, product.currency)}</p>
          <AddToCart product={product} />
          <div className="mt-4 flex items-center gap-4">
            <ShareButton />
            <WhatsAppLink
              message={`Hi, I'd like to order: ${product.name} (${formatPrice(product.price, product.currency)})`}
              className="inline-flex items-center gap-1.5 text-sm text-green-600 hover:text-green-700 transition-colors"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                <path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3.1.8.8-3-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1-.2.2-.7.8-.8 1-.2.2-.3.2-.5.1-.2-.1-1-.4-1.9-1.2-.7-.6-1.2-1.4-1.3-1.6-.1-.2 0-.4.1-.5.1-.1.2-.3.4-.4.1-.1.2-.2.2-.4.1-.1 0-.3 0-.4 0-.1-.6-1.5-.8-2-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 1.9s.8 2.2 1 2.4c.1.1 1.6 2.5 4 3.5.6.2 1 .4 1.3.5.6.2 1.1.1 1.5.1.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2-.1-.1-.2-.2-.4-.3z" />
              </svg>
              Order via WhatsApp
            </WhatsAppLink>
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
