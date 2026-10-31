import { ProductCard } from "@/components/product/ProductCard";
import { SectionHeader } from "@/components/ui/SectionHeader";
import type { Product } from "@/lib/types";

export function ProductSection({
  title,
  subtitle,
  products,
  viewAllHref,
  highlight,
}: {
  title: string;
  subtitle?: string;
  products: Product[];
  viewAllHref?: string;
  /** Tinted band for promotional rows like Top deals. */
  highlight?: boolean;
}) {
  if (products.length === 0) return null;

  return (
    <section
      className={`mb-14 animate-fade-in-up ${
        highlight ? "rounded-2xl bg-gradient-to-br from-accent-50 to-amber-50 p-4 ring-1 ring-accent-100 sm:p-6" : ""
      }`}
    >
      <SectionHeader title={title} subtitle={subtitle} href={viewAllHref} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}
