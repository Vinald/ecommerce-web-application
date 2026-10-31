import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { getProduct, getProducts } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { priceRange } from "@/lib/product";
import { AddToCart } from "@/components/product/AddToCart";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductSection } from "@/components/product/ProductSection";
import { ProductTabs } from "@/components/product/ProductTabs";
import { ShareButton } from "@/components/product/ShareButton";
import { TrustBadges } from "@/components/product/TrustBadges";
import { WhatsAppLink } from "@/components/marketing/WhatsAppLink";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { BUSINESS_SHORT_NAME } from "@/lib/constants";

type Props = { params: Promise<{ slug: string }> };

// Unknown slugs get a real 404 instead of the generic error screen.
async function loadProduct(slug: string) {
  try {
    return await getProduct(slug);
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("API error 404")) notFound();
    throw err;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadProduct(slug);
  return { title: `${product.name} | ${BUSINESS_SHORT_NAME}`, description: product.description };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await loadProduct(slug);
  const related = product.category
    ? (await getProducts({ category: product.category.slug })).results.filter((p) => p.slug !== product.slug).slice(0, 5)
    : [];

  return (
    <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 animate-fade-in-up sm:pb-10 sm:pt-8">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Shop", href: "/shop" },
          ...(product.category
            ? [{ label: product.category.name, href: `/shop?category=${product.category.slug}` }]
            : []),
          { label: product.name },
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <ProductGallery product={product} />

        <div>
          {product.brand && (
            <Link
              href={`/shop?brand=${product.brand.slug}`}
              className="text-xs font-semibold uppercase tracking-wide text-brand-600 hover:text-brand-800"
            >
              {product.brand.name}
            </Link>
          )}
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{product.name}</h1>
          <p className="mt-3 leading-relaxed text-slate-600">{product.description}</p>

          <AddToCart product={product} />

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-slate-200 pt-5">
            <WhatsAppLink
              message={`Hi, I'd like to order: ${product.name} (from ${formatPrice(priceRange(product).min, product.currency)})`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-green-600 transition-colors hover:text-green-700"
            >
              <MessageCircle className="h-4 w-4" aria-hidden />
              Order via WhatsApp
            </WhatsAppLink>
            <ShareButton />
          </div>

          <TrustBadges className="mt-6 !grid-cols-2" />
        </div>
      </div>

      <ProductTabs product={product} />

      {related.length > 0 && (
        <div className="mt-14">
          <ProductSection
            title="You may also like"
            products={related}
            viewAllHref={product.category ? `/shop?category=${product.category.slug}` : undefined}
          />
        </div>
      )}
    </main>
  );
}
