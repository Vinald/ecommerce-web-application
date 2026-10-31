"use client";

import Link from "next/link";
import { useState } from "react";
import type { Product } from "@/lib/types";

const TABS = ["Description", "Specifications", "Delivery & returns"] as const;

export function ProductTabs({ product }: { product: Product }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Description");

  const specs: [string, string][] = [
    ...(product.brand ? [["Brand", product.brand.name] as [string, string]] : []),
    ["Category", product.category?.name ?? "—"],
    ...(product.variants.length === 1
      ? [["SKU", product.variants[0].sku] as [string, string]]
      : [["Available options", product.variants.map((v) => Object.values(v.attributes).join(" / ") || v.sku).join(", ")] as [string, string]]),
  ];

  return (
    <section className="mt-12 rounded-2xl border border-slate-200 bg-white">
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-2" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3.5 text-sm font-semibold transition-colors ${
              tab === t ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="p-5 text-sm leading-relaxed text-slate-600 sm:p-6" role="tabpanel">
        {tab === "Description" && <p className="max-w-3xl whitespace-pre-line">{product.description}</p>}

        {tab === "Specifications" && (
          <dl className="max-w-2xl divide-y divide-slate-100">
            {specs.map(([label, value]) => (
              <div key={label} className="grid grid-cols-3 gap-4 py-2.5">
                <dt className="font-medium text-slate-500">{label}</dt>
                <dd className="col-span-2 text-slate-800">{value}</dd>
              </div>
            ))}
          </dl>
        )}

        {tab === "Delivery & returns" && (
          <ul className="max-w-3xl list-disc space-y-2 pl-5">
            <li>We deliver across Uganda. Delivery time and cost are confirmed when your order is placed.</li>
            <li>Unused items in their original packaging can be returned within 7 days of delivery.</li>
            <li>
              Questions about a part before you buy? <Link href="/contact" className="font-medium text-brand-600 hover:underline">Contact us</Link>.
            </li>
          </ul>
        )}
      </div>
    </section>
  );
}
