import type { DeliveryZone, OrderPayment, Paginated, PaymentMethod, PickupStation, Product } from "./types";

// Runs in the browser, so it needs a browser-reachable URL, not the
// container-internal one Server Components use (see lib/api.ts).
const API_URL = process.env.NEXT_PUBLIC_BROWSER_API_URL || "http://localhost:8000/api/v1";

const ACCESS_KEY = "ecom_access";
const REFRESH_KEY = "ecom_refresh";

export type Tokens = { access: string; refresh: string };

export function getStoredTokens(): { access: string | null; refresh: string | null } {
  if (typeof window === "undefined") return { access: null, refresh: null };
  return {
    access: localStorage.getItem(ACCESS_KEY),
    refresh: localStorage.getItem(REFRESH_KEY),
  };
}

export function storeTokens(tokens: Tokens) {
  localStorage.setItem(ACCESS_KEY, tokens.access);
  localStorage.setItem(REFRESH_KEY, tokens.refresh);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function refreshAccessToken(): Promise<string | null> {
  const { refresh } = getStoredTokens();
  if (!refresh) return null;

  const res = await fetch(`${API_URL}/auth/token/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });
  if (!res.ok) {
    clearTokens();
    return null;
  }
  const data = await res.json();
  storeTokens({ access: data.access, refresh: data.refresh ?? refresh });
  return data.access;
}

export async function requestPasswordReset(email: string): Promise<void> {
  const res = await fetch(`${API_URL}/auth/password-reset/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
}

export async function confirmPasswordReset(uid: string, token: string, newPassword: string): Promise<void> {
  const res = await fetch(`${API_URL}/auth/password-reset/confirm/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ uid, token, new_password: newPassword }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? "This reset link is invalid or has expired.");
  }
}

export async function subscribeNewsletter(email: string): Promise<void> {
  const res = await fetch(`${API_URL}/newsletter/subscribe/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
}

export type ContactTopic = "order" | "delivery" | "returns" | "product" | "other";

export async function submitContactMessage(input: {
  topic: ContactTopic;
  name: string;
  email: string;
  phone?: string;
  order_reference?: string;
  message: string;
}): Promise<void> {
  const res = await fetch(`${API_URL}/newsletter/contact/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (res.status === 429) throw new Error("rate_limited");
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
}

export async function clientFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let { access } = getStoredTokens();

  const doFetch = (token: string | null) =>
    fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        // FormData (file uploads) sets its own multipart Content-Type with the boundary.
        ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers ?? {}),
      },
    });

  let res = await doFetch(access);
  if (res.status === 401) {
    access = await refreshAccessToken();
    res = await doFetch(access);
  }
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
  if (res.status === 204) return undefined as T;
  return res.json();
}

/** Download a file from an authenticated endpoint (e.g. a CSV export) and save it in the browser. */
export async function downloadFile(path: string, filename: string): Promise<void> {
  const get = (token: string | null) =>
    fetch(`${API_URL}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  let res = await get(getStoredTokens().access);
  if (res.status === 401) res = await get(await refreshAccessToken());
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** Live search for the header search box; `signal` lets typing cancel stale requests. */
export async function searchProducts(query: string, signal?: AbortSignal): Promise<Paginated<Product>> {
  const res = await fetch(`${API_URL}/catalog/products/?search=${encodeURIComponent(query)}`, { signal });
  if (!res.ok) throw new Error(`API error ${res.status}`);
  return res.json();
}

/**
 * The next batch of products for infinite scroll; `query` comes from lib/api productQuery().
 * `after` is a page number, or the `cursor` from the previous response's `next` link.
 */
export async function fetchProductPage(
  query: string,
  after: { page: number } | { cursor: string },
  signal?: AbortSignal
): Promise<Paginated<Product>> {
  const search = new URLSearchParams(query);
  if ("cursor" in after) search.set("cursor", after.cursor);
  else search.set("page", String(after.page));
  const res = await fetch(`${API_URL}/catalog/products/?${search}`, { signal });
  if (!res.ok) throw new Error(`API error ${res.status}`);
  return res.json();
}

export type DeliveryOptions = {
  zones: DeliveryZone[];
  pickup_stations: PickupStation[];
  free_delivery_threshold: number;
};

export type PaymentOption = { method: PaymentMethod; label: string; description: string };

export type StartPaymentResult = {
  status: "pending" | "requires_action";
  method: PaymentMethod;
  order_id: string;
  message?: string;
  redirect_url?: string | null;
  client_secret?: string;
  bank_details?: Record<string, string | number>;
};

export async function fetchDeliveryOptions(): Promise<DeliveryOptions> {
  const res = await fetch(`${API_URL}/delivery/options/`);
  if (!res.ok) throw new Error(`API error ${res.status}`);
  return res.json();
}

export async function fetchPaymentOptions(deliveryMethod: "delivery" | "pickup"): Promise<PaymentOption[]> {
  const res = await fetch(`${API_URL}/payments/options/?delivery_method=${deliveryMethod}`);
  if (!res.ok) throw new Error(`API error ${res.status}`);
  return (await res.json()).methods;
}

export type VoucherQuote = { code: string; description: string; discount: number };

/** Pull the first human-readable message out of a DRF error thrown by clientFetch. */
export function apiErrorMessage(err: unknown, field?: string): string | null {
  const text = err instanceof Error ? err.message : "";
  const json = text.slice(text.indexOf("{"));
  try {
    const data = JSON.parse(json);
    const value = field ? data[field] : Object.values(data)[0];
    return Array.isArray(value) ? String(value[0]) : value ? String(value) : null;
  } catch {
    return null;
  }
}

/** Preview a voucher for the checkout "Apply" button. The order endpoint re-checks it. */
export function checkVoucher(code: string, subtotal: number): Promise<VoucherQuote> {
  return clientFetch<VoucherQuote>("/promotions/vouchers/check/", {
    method: "POST",
    body: JSON.stringify({ code, subtotal }),
  });
}

export function startPayment(input: {
  order_id: string;
  method: PaymentMethod;
  phone_number?: string;
  network?: "MTN" | "AIRTEL" | "";
}) {
  return clientFetch<StartPaymentResult>("/payments/start/", { method: "POST", body: JSON.stringify(input) });
}

export function fetchPaymentStatus(orderId: string) {
  return clientFetch<{ order_status: string; payment_status: string; payment: OrderPayment | null }>(
    `/payments/orders/${orderId}/status/`
  );
}

export type SearchSuggestions = {
  categories: { name: string; slug: string }[];
  brands: { name: string; slug: string }[];
};

export async function fetchSuggestions(query: string, signal?: AbortSignal): Promise<SearchSuggestions> {
  const res = await fetch(`${API_URL}/catalog/suggest/?q=${encodeURIComponent(query)}`, { signal });
  if (!res.ok) return { categories: [], brands: [] };
  return res.json();
}
