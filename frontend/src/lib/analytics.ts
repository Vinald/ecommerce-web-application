/**
 * Shop analytics: Plausible (no cookies, no consent banner) or Google Analytics 4,
 * chosen at build time. Both are off unless their variable is set; set one, not both.
 * Event names follow GA4's ecommerce events; Plausible gets readable goal names.
 */

export const PLAUSIBLE_DOMAIN = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN || "";
export const PLAUSIBLE_SCRIPT = process.env.NEXT_PUBLIC_PLAUSIBLE_SCRIPT || "https://plausible.io/js/script.js";
export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "";

export type AnalyticsItem = {
  item_id: string;
  item_name: string;
  item_category?: string;
  item_variant?: string;
  price: number; // whole UGX
  quantity: number;
};

type Params = {
  currency?: string;
  value?: number;
  items?: AnalyticsItem[];
  transaction_id?: string;
  payment_type?: string;
  search_term?: string;
};

export type AnalyticsEvent = "view_item" | "add_to_cart" | "begin_checkout" | "purchase" | "search";

// Plausible goals to add in its dashboard. Product views and searches already show
// there as page views (/products/..., /shop?q=...), so they aren't sent twice.
const PLAUSIBLE_GOALS: Partial<Record<AnalyticsEvent, string>> = {
  add_to_cart: "Add to cart",
  begin_checkout: "Begin checkout",
  purchase: "Purchase",
};

type Plausible = (
  event: string,
  options?: { props?: Record<string, string | number>; revenue?: { currency: string; amount: number } }
) => void;
type Gtag = (command: "event", event: string, params: Params) => void;

export function track(event: AnalyticsEvent, params: Params = {}) {
  if (typeof window === "undefined") return;
  const w = window as unknown as { plausible?: Plausible; gtag?: Gtag };
  try {
    if (GA_MEASUREMENT_ID && w.gtag) w.gtag("event", event, params);
    const goal = PLAUSIBLE_GOALS[event];
    if (PLAUSIBLE_DOMAIN && w.plausible && goal) {
      const props: Record<string, string | number> = {};
      if (params.items?.length) props.items = params.items.reduce((n, i) => n + i.quantity, 0);
      if (params.payment_type) props.payment = params.payment_type;
      w.plausible(goal, {
        props,
        revenue:
          event === "purchase" && params.value ? { currency: params.currency ?? "UGX", amount: params.value } : undefined,
      });
    }
  } catch {
    // analytics must never break shopping
  }
}
