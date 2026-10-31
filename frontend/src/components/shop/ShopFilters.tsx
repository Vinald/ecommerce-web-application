import Link from "next/link";
import { shopHref, type ShopParams } from "@/lib/shop";
import type { Brand, Category } from "@/lib/types";

function FilterLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors ${
        active ? "bg-brand-50 font-medium text-brand-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
      }`}
    >
      <span
        className={`h-4 w-4 shrink-0 rounded-full border ${
          active ? "border-[5px] border-brand-600 bg-white" : "border-slate-300 bg-white"
        }`}
        aria-hidden
      />
      {children}
    </Link>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-slate-100 py-4 first:pt-0 last:border-0">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{title}</h3>
      {children}
    </div>
  );
}

export function ShopFilters({
  params,
  categories,
  brands,
}: {
  params: ShopParams;
  categories: Category[];
  brands: Brand[];
}) {
  return (
    <div>
      <Group title="Category">
        <div className="space-y-0.5">
          <FilterLink href={shopHref(params, { category: undefined })} active={!params.category}>
            All categories
          </FilterLink>
          {categories.map((c) => (
            <FilterLink key={c.id} href={shopHref(params, { category: c.slug })} active={params.category === c.slug}>
              {c.name}
            </FilterLink>
          ))}
        </div>
      </Group>

      {brands.length > 0 && (
        <Group title="Brand">
          <div className="space-y-0.5">
            <FilterLink href={shopHref(params, { brand: undefined })} active={!params.brand}>
              All brands
            </FilterLink>
            {brands.map((b) => (
              <FilterLink key={b.id} href={shopHref(params, { brand: b.slug })} active={params.brand === b.slug}>
                {b.name}
              </FilterLink>
            ))}
          </div>
        </Group>
      )}

      <Group title="Price (UGX)">
        <form action="/shop" className="space-y-3">
          {/* Keep every other active filter when the price form submits */}
          {Object.entries(params).map(([key, value]) =>
            value && !["min_price", "max_price", "page"].includes(key) ? (
              <input key={key} type="hidden" name={key} value={value} />
            ) : null
          )}
          <div className="flex items-center gap-2">
            <input
              type="number"
              name="min_price"
              min={0}
              placeholder="Min"
              aria-label="Minimum price"
              defaultValue={params.min_price ?? ""}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
            <span className="text-slate-400">–</span>
            <input
              type="number"
              name="max_price"
              min={0}
              placeholder="Max"
              aria-label="Maximum price"
              defaultValue={params.max_price ?? ""}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-slate-700"
          >
            Apply
          </button>
        </form>
      </Group>

      <Group title="Availability">
        <div className="space-y-0.5">
          <FilterLink
            href={shopHref(params, { in_stock: params.in_stock ? undefined : "true" })}
            active={!!params.in_stock}
          >
            In stock only
          </FilterLink>
          <FilterLink
            href={shopHref(params, { featured: params.featured ? undefined : "true" })}
            active={!!params.featured}
          >
            Featured only
          </FilterLink>
        </div>
      </Group>
    </div>
  );
}
