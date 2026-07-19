import type { Category, Paginated, Product } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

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

export function getProducts(params?: { category?: string; q?: string }) {
  const search = new URLSearchParams();
  if (params?.category) search.set("category__slug", params.category);
  if (params?.q) search.set("search", params.q);
  const qs = search.toString();
  return apiFetch<Paginated<Product>>(`/catalog/products/${qs ? `?${qs}` : ""}`);
}

export function getProduct(slug: string) {
  return apiFetch<Product>(`/catalog/products/${slug}/`);
}

export function getCategories() {
  return apiFetch<Paginated<Category>>("/catalog/categories/");
}
