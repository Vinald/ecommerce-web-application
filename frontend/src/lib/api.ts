const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

export type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  price_cents: number;
  currency: string;
  images: { image: string; alt_text: string }[];
};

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

export function getProducts() {
  return apiFetch<{ results: Product[] }>("/catalog/products/");
}

export function getProduct(slug: string) {
  return apiFetch<Product>(`/catalog/products/${slug}/`);
}
