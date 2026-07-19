// UGX is a zero-decimal currency (no subunit in practice, and Stripe expects
// whole-shilling amounts for it), so price_cents already holds the whole
// amount here — no /100 division like a two-decimal currency would need.
export function formatPrice(cents: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents);
}
