import Link from "next/link";
import { Zap } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import { Countdown } from "@/components/promotions/Countdown";
import type { Product } from "@/lib/types";

/** Homepage flash sale rail: countdown to the soonest-ending sale, cards with "% sold" bars. */
export function FlashSaleSection({ products }: { products: Product[] }) {
  const live = products.filter((p) => p.flash_sale);
  if (live.length === 0) return null;
  const endsAt = live.map((p) => p.flash_sale!.ends_at).sort()[0];

  return (
    <section className="mb-14 animate-fade-in-up overflow-hidden rounded-2xl ring-1 ring-accent-200" aria-labelledby="flash-sales">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-accent-500 to-accent-600 px-4 py-3 text-white sm:px-6">
        <h2 id="flash-sales" className="flex items-center gap-2 text-lg font-extrabold sm:text-xl">
          <Zap className="h-5 w-5 fill-white" aria-hidden /> Flash sales
        </h2>
        <div className="flex items-center gap-2 text-sm font-medium">
          <span>Ends in</span>
          <Countdown endsAt={endsAt} />
        </div>
        <Link href="/flash-sales" className="text-sm font-semibold underline-offset-2 hover:underline">
          See all
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 bg-accent-50/60 p-3 sm:grid-cols-3 sm:gap-4 sm:p-6 lg:grid-cols-4">
        {live.slice(0, 8).map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}
