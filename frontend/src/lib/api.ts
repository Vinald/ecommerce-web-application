import type { Brand, Category, Paginated, Product } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    // Revalidate product data periodically instead of on every request (ISR-friendly)
    next: { revalidate: 60 },
  });
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
  return res.json();
}

export type ProductFilters = {
  category?: string;
  brand?: string;
  q?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
  featured?: boolean;
  inStock?: boolean;
  onSale?: boolean;
};

/**
 * API query string for product filters (no page). Shared with the browser's
 * infinite-scroll loader so both ask the API for exactly the same list.
 */
export function productQuery(params?: ProductFilters) {
  const search = new URLSearchParams();
  // `category` matches a department and all of its sub-categories
  if (params?.category) search.set("category", params.category);
  if (params?.brand) search.set("brand__slug", params.brand);
  if (params?.q) search.set("search", params.q);
  if (params?.minPrice) search.set("min_price", params.minPrice);
  if (params?.maxPrice) search.set("max_price", params.maxPrice);
  if (params?.sort) search.set("ordering", params.sort);
  if (params?.featured) search.set("is_featured", "true");
  if (params?.inStock) search.set("in_stock", "true");
  if (params?.onSale) search.set("on_sale", "true");
  return search.toString();
}

/** `cursor: true` starts cursor pages (the shop's infinite scroll continues from the `next` link). */
export function getProducts(params?: ProductFilters & { page?: number; cursor?: boolean }) {
  const search = new URLSearchParams(productQuery(params));
  if (params?.page && params.page > 1) search.set("page", String(params.page));
  else if (params?.cursor) search.set("paginate", "cursor");
  const qs = search.toString();
  return apiFetch<Paginated<Product>>(`/catalog/products/${qs ? `?${qs}` : ""}`);
}

export function getProduct(slug: string) {
  return apiFetch<Product>(`/catalog/products/${slug}/`);
}

export function getCategories() {
  return apiFetch<Paginated<Category>>("/catalog/categories/");
}

export function getBrands() {
  return apiFetch<Paginated<Brand>>("/catalog/brands/");
}

export function getFeaturedProducts() {
  return apiFetch<Paginated<Product>>("/catalog/products/?is_featured=true");
}

export function getLatestProducts() {
  return apiFetch<Paginated<Product>>("/catalog/products/?ordering=-created_at");
}

export function getFlashSales() {
  return apiFetch<Paginated<Product>>("/promotions/flash-sales/");
}

export function getBestSellers() {
  return apiFetch<Product[]>("/catalog/products/best_sellers/");
}
