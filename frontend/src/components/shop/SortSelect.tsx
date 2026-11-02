"use client";

import { useRouter } from "next/navigation";
import { SORT_OPTIONS, shopHref, type ShopParams } from "@/lib/shop";

export function SortSelect({ params }: { params: ShopParams }) {
  const router = useRouter();

  return (
    <label className="flex items-center gap-2 text-sm text-slate-500">
      <span className="hidden sm:inline">Sort by</span>
      <select
        aria-label="Sort by"
        value={params.sort ?? ""}
        onChange={(e) => router.push(shopHref(params, { sort: e.target.value || undefined }))}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
