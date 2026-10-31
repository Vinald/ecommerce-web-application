// URL state for /shop. Query keys mirror the storefront URLs (not the API's
// filter names, which lib/api.ts translates).
export type ShopParams = {
  q?: string;
  category?: string;
  brand?: string;
  min_price?: string;
  max_price?: string;
  sort?: string;
  featured?: string;
  in_stock?: string;
  on_sale?: string;
  page?: string;
};

export const SHOP_PAGE_SIZE = 24; // matches DRF PAGE_SIZE

export const SORT_OPTIONS = [
  { value: "", label: "Relevance" },
  { value: "-created_at", label: "Newest" },
  { value: "-rating_score", label: "Top rated" },
  { value: "price", label: "Price: low to high" },
  { value: "-price", label: "Price: high to low" },
];

/**
 * Build a /shop URL from the current params plus overrides. `undefined`
 * removes a key. Any filter change resets pagination unless `page` is given.
 */
export function shopHref(current: ShopParams, overrides: Partial<Record<keyof ShopParams, string | undefined>>) {
  const next: ShopParams = { ...current, page: undefined, ...overrides };
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(next)) {
    if (value) search.set(key, value);
  }
  const qs = search.toString();
  return qs ? `/shop?${qs}` : "/shop";
}
