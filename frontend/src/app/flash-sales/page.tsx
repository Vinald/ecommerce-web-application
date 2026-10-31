import type { Metadata } from "next";
import Link from "next/link";
import { Zap } from "lucide-react";
import { getFlashSales } from "@/lib/api";
import { ProductCard } from "@/components/product/ProductCard";
import { Countdown } from "@/components/promotions/Countdown";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import type { Product } from "@/lib/types";

export const metadata: Metadata = {
  title: "Flash sales",
  description: "Limited-time prices on a limited number of units. When they're gone, they're gone.",
  alternates: { canonical: "/flash-sales" },
};

export default async function FlashSalesPage() {
  const products: Product[] = await getFlashSales()
    .then((r) => r.results)
    .catch(() => []);
  const live = products.filter((p) => p.flash_sale);

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Flash sales" }]} />
      <div className="mb-6 rounded-2xl bg-gradient-to-r from-accent-500 to-accent-600 p-5 text-white sm:p-6">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
          <Zap className="h-6 w-6 fill-white" aria-hidden /> Flash sales
        </h1>
        <p className="mt-1 text-sm text-white/90">Limited-time prices on a limited number of units. When they&apos;re gone, they&apos;re gone.</p>
      </div>

      {live.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="font-semibold text-slate-800">No flash sales right now.</p>
          <p className="mt-1 text-sm text-slate-500">Check back soon, or browse today&apos;s deals.</p>
          <Link href="/shop?on_sale=true" className="mt-4 inline-block rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
            See deals
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {live.map((p) => (
            <div key={p.id} className="flex flex-col gap-1.5">
              <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                Ends in <Countdown endsAt={p.flash_sale!.ends_at} className="text-xs" />
              </p>
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
