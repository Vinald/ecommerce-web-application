"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { Banknote, Building2, CreditCard, Loader2, Lock, MapPin, Phone, Smartphone, Store, Tag, Truck, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { analyticsItem, useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";
import {
  apiErrorMessage,
  checkVoucher,
  clientFetch,
  fetchDeliveryOptions,
  fetchPaymentOptions,
  startPayment,
  type DeliveryOptions,
  type PaymentOption,
  type VoucherQuote,
} from "@/lib/client-api";
import { formatPrice } from "@/lib/format";
import { track } from "@/lib/analytics";
import { ProductImage } from "@/components/product/ProductImage";
import type { Address, Order, Paginated, PaymentMethod } from "@/lib/types";

const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
  : null;

const METHOD_ICONS: Record<PaymentMethod, typeof CreditCard> = {
  mobile_money: Smartphone,
  cash_on_delivery: Banknote,
  pay_at_pickup: Banknote,
  card: CreditCard,
  bank_transfer: Building2,
  cash: Banknote,
};

const input =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm transition-shadow focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

/** Uganda mobile network from the number's prefix (matches the backend's detection). */
function detectNetwork(phone: string): "MTN" | "AIRTEL" | "" {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("256")) digits = digits.slice(3);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  const prefix = digits.slice(0, 2);
  if (["76", "77", "78", "79"].includes(prefix)) return "MTN";
  if (["70", "74", "75"].includes(prefix)) return "AIRTEL";
  return "";
}

function Section({ step, title, icon, children }: { step: number; title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white">
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{step}</span>
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          {icon}
          {title}
        </h2>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

function Choice({
  selected,
  onSelect,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`w-full rounded-xl border-2 p-4 text-left transition-colors ${
        selected ? "border-brand-600 bg-brand-50/50" : "border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      {children}
    </button>
  );
}

export default function CheckoutPage() {
  const { user, loading: authLoading } = useAuth();
  const { items, subtotalCents, clear } = useCart();
  const { showToast } = useToast();
  const router = useRouter();

  const [options, setOptions] = useState<DeliveryOptions | null>(null);
  const [deliveryMethod, setDeliveryMethod] = useState<"delivery" | "pickup">("delivery");
  const [zoneId, setZoneId] = useState<string>("");
  const [stationId, setStationId] = useState<string>("");
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | "new">("new");
  const [newAddress, setNewAddress] = useState({ line1: "", line2: "", city: "", region: "", country: "UG" });
  const [saveAddress, setSaveAddress] = useState(true);
  const [phone, setPhone] = useState("");
  const [paymentOptions, setPaymentOptions] = useState<PaymentOption[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "">("");
  const [momoPhone, setMomoPhone] = useState("");
  const [network, setNetwork] = useState<"MTN" | "AIRTEL" | "">("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cardOrder, setCardOrder] = useState<{ order: Order; clientSecret: string } | null>(null);
  const [voucher, setVoucher] = useState<VoucherQuote | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login?next=/checkout");
  }, [authLoading, user, router]);

  // Once per visit, with whatever is in the cart on arrival.
  const [checkoutTracked, setCheckoutTracked] = useState(false);
  useEffect(() => {
    if (checkoutTracked || !user || items.length === 0) return;
    track("begin_checkout", { currency: items[0].currency, value: subtotalCents, items: items.map(analyticsItem) });
    setCheckoutTracked(true);
  }, [checkoutTracked, user, items, subtotalCents]);

  useEffect(() => {
    if (!user) return;
    setPhone((p) => p || user.phone_number || "");
    setMomoPhone((p) => p || user.phone_number || "");
    fetchDeliveryOptions()
      .then((o) => {
        setOptions(o);
        if (o.zones[0]) setZoneId(o.zones[0].id);
        if (o.pickup_stations[0]) setStationId(o.pickup_stations[0].id);
      })
      .catch(() => setError("Couldn't load delivery options. Please refresh."));
    clientFetch<Paginated<Address>>("/users/addresses/")
      .then((data) => {
        setAddresses(data.results);
        const preferred = data.results.find((a) => a.is_default) ?? data.results[0];
        if (preferred) setSelectedAddressId(preferred.id);
      })
      .catch(() => {});
  }, [user]);

  // Payment methods depend on delivery vs pickup (cash on delivery vs pay at pickup).
  useEffect(() => {
    fetchPaymentOptions(deliveryMethod)
      .then((methods) => {
        setPaymentOptions(methods);
        setPaymentMethod((current) => (methods.some((m) => m.method === current) ? current : (methods[0]?.method ?? "")));
      })
      .catch(() => setPaymentOptions([]));
  }, [deliveryMethod]);

  const zone = options?.zones.find((z) => z.id === zoneId);
  const station = options?.pickup_stations.find((s) => s.id === stationId);
  const freeDelivery = !!options?.free_delivery_threshold && subtotalCents >= options.free_delivery_threshold;
  // Display only: the server recomputes the fee and total when the order is placed.
  const deliveryFee = freeDelivery ? 0 : deliveryMethod === "pickup" ? (station?.fee ?? 0) : (zone?.fee ?? 0);
  const discount = voucher ? Math.min(voucher.discount, subtotalCents) : 0;
  const total = subtotalCents + deliveryFee - discount;
  const currency = items[0]?.currency ?? "UGX";
  const detectedNetwork = useMemo(() => detectNetwork(momoPhone), [momoPhone]);
  const effectiveNetwork = network || detectedNetwork;

  if (cardOrder && stripePromise) {
    return (
      <main className="mx-auto max-w-lg px-4 py-10 animate-fade-in-up">
        <h1 className="mb-2 text-2xl font-bold tracking-tight">Pay by card</h1>
        <p className="mb-6 text-sm text-slate-500">Total {formatPrice(cardOrder.order.total_cents, cardOrder.order.currency)}</p>
        <Elements stripe={stripePromise} options={{ clientSecret: cardOrder.clientSecret }}>
          <CardPaymentForm onSuccess={() => router.push(`/orders/${cardOrder.order.id}?placed=1`)} />
        </Elements>
      </main>
    );
  }

  if (!authLoading && items.length === 0) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center animate-fade-in-up">
        <h1 className="mb-2 text-2xl font-bold tracking-tight">Nothing to check out</h1>
        <p className="mb-6 text-slate-500">Your cart is empty.</p>
        <Link href="/shop" className="inline-flex rounded-lg bg-accent-500 px-6 py-3 font-semibold text-white hover:bg-accent-600">
          Start shopping
        </Link>
      </main>
    );
  }
  if (authLoading || !user) return null;

  function shippingAddress() {
    if (deliveryMethod === "pickup") return {};
    if (selectedAddressId === "new") return newAddress;
    const a = addresses.find((addr) => addr.id === selectedAddressId)!;
    return { line1: a.line1, line2: a.line2, city: a.city, region: a.region, country: a.country };
  }

  function validate(): string | null {
    if (!phone.trim()) return "Add a phone number so we can reach you about your order.";
    if (deliveryMethod === "delivery") {
      if (options?.zones.length && !zoneId) return "Choose your delivery area.";
      if (selectedAddressId === "new" && (!newAddress.line1.trim() || !newAddress.city.trim()))
        return "Enter your street address and city.";
    } else if (!stationId) {
      return "Choose a pickup station.";
    }
    if (!paymentMethod) return "Choose how you'd like to pay.";
    if (paymentMethod === "mobile_money" && !effectiveNetwork) return "Enter an MTN or Airtel number for mobile money.";
    if (!agreed) return "Please agree to the Terms of Service and Privacy Policy.";
    return null;
  }

  async function handlePlaceOrder(e: FormEvent) {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setSubmitting(true);

    let order: Order;
    try {
      if (deliveryMethod === "delivery" && selectedAddressId === "new" && saveAddress) {
        clientFetch("/users/addresses/", { method: "POST", body: JSON.stringify(newAddress) }).catch(() => {});
      }
      order = await clientFetch<Order>("/orders/", {
        method: "POST",
        body: JSON.stringify({
          items: items.map((i) => ({ variant: i.variantId, quantity: i.quantity })),
          delivery_method: deliveryMethod,
          delivery_zone: deliveryMethod === "delivery" ? zoneId || null : null,
          pickup_station: deliveryMethod === "pickup" ? stationId : null,
          shipping_address: shippingAddress(),
          contact_phone: phone,
          voucher_code: voucher?.code ?? "",
        }),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      const voucherProblem = apiErrorMessage(err, "voucher_code");
      if (voucherProblem) {
        setVoucher(null);
        setError(`${voucherProblem} It has been removed; review your total and try again.`);
        setSubmitting(false);
        return;
      }
      setError(message.includes("stock") ? "Some items are no longer in stock. Please review your cart." : "Couldn't place your order. Please try again.");
      setSubmitting(false);
      return;
    }

    track("purchase", {
      transaction_id: order.id,
      currency: order.currency,
      value: order.total_cents,
      payment_type: paymentMethod || undefined,
      items: items.map(analyticsItem),
    });
    // The order exists now; empty the cart even if starting payment fails (it can be retried from the order page).
    clear();
    try {
      const result = await startPayment({
        order_id: order.id,
        method: paymentMethod as PaymentMethod,
        phone_number: paymentMethod === "mobile_money" ? momoPhone : undefined,
        network: paymentMethod === "mobile_money" ? effectiveNetwork : undefined,
      });
      if (result.method === "mobile_money") {
        if (result.redirect_url) {
          window.location.href = result.redirect_url; // Flutterwave confirmation page, then back to the order
          return;
        }
        router.push(`/orders/${order.id}?payment=return`);
      } else if (result.method === "card" && result.client_secret) {
        setCardOrder({ order, clientSecret: result.client_secret });
        setSubmitting(false);
      } else {
        router.push(`/orders/${order.id}?placed=1`);
      }
    } catch {
      showToast("Your order was placed, but payment couldn't start. You can retry from the order page.", "error");
      router.push(`/orders/${order.id}?placed=1`);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 animate-fade-in-up">
      <h1 className="mb-6 text-2xl font-bold tracking-tight sm:text-3xl">Checkout</h1>
      <form onSubmit={handlePlaceOrder} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <Section step={1} title="Contact" icon={<Phone className="h-5 w-5 text-slate-400" aria-hidden />}>
            <label className="block max-w-sm">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Phone number</span>
              <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. 0772 123456" autoComplete="tel" className={input} />
              <span className="mt-1 block text-xs text-slate-500">We call this number to confirm your order and arrange delivery.</span>
            </label>
          </Section>

          <Section step={2} title="Delivery" icon={<Truck className="h-5 w-5 text-slate-400" aria-hidden />}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Choice selected={deliveryMethod === "delivery"} onSelect={() => setDeliveryMethod("delivery")}>
                <span className="flex items-center gap-2 font-semibold"><Truck className="h-5 w-5 text-brand-600" aria-hidden /> Home delivery</span>
                <span className="mt-1 block text-sm text-slate-500">Delivered to your door</span>
              </Choice>
              <Choice selected={deliveryMethod === "pickup"} onSelect={() => setDeliveryMethod("pickup")}>
                <span className="flex items-center gap-2 font-semibold"><Store className="h-5 w-5 text-brand-600" aria-hidden /> Pickup station</span>
                <span className="mt-1 block text-sm text-slate-500">Collect when it suits you</span>
              </Choice>
            </div>

            {deliveryMethod === "delivery" ? (
              <div className="mt-5 space-y-5">
                {options && options.zones.length > 0 && (
                  <div>
                    <p className="mb-2 text-sm font-medium text-slate-700">Delivery area</p>
                    <div className="space-y-2">
                      {options.zones.map((z) => (
                        <label key={z.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${zoneId === z.id ? "border-brand-500 bg-brand-50/40" : "border-slate-200"}`}>
                          <input type="radio" name="zone" checked={zoneId === z.id} onChange={() => setZoneId(z.id)} className="h-4 w-4 accent-brand-600" />
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium text-slate-900">{z.name}</span>
                            {z.description && <span className="block truncate text-xs text-slate-500">{z.description}</span>}
                          </span>
                          <span className="text-right text-sm">
                            <span className="block font-semibold">{freeDelivery ? "Free" : formatPrice(z.fee, currency)}</span>
                            <span className="block text-xs text-slate-500">{z.eta_min_days}–{z.eta_max_days} days</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="mb-2 text-sm font-medium text-slate-700">Delivery address</p>
                  <div className="space-y-2">
                    {addresses.map((a) => (
                      <label key={a.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${selectedAddressId === a.id ? "border-brand-500 bg-brand-50/40" : "border-slate-200"}`}>
                        <input type="radio" name="address" checked={selectedAddressId === a.id} onChange={() => setSelectedAddressId(a.id)} className="mt-0.5 h-4 w-4 accent-brand-600" />
                        <span className="text-sm text-slate-700">
                          {[a.line1, a.line2, a.city, a.region].filter(Boolean).join(", ")}
                          {a.is_default && <span className="ml-2 rounded bg-brand-100 px-1.5 py-0.5 text-[11px] font-semibold text-brand-700">Default</span>}
                        </span>
                      </label>
                    ))}
                    <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${selectedAddressId === "new" ? "border-brand-500 bg-brand-50/40" : "border-slate-200"}`}>
                      <input type="radio" name="address" checked={selectedAddressId === "new"} onChange={() => setSelectedAddressId("new")} className="h-4 w-4 accent-brand-600" />
                      <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700"><MapPin className="h-4 w-4" aria-hidden /> A new address</span>
                    </label>
                  </div>
                  {selectedAddressId === "new" && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 animate-fade-in">
                      <input placeholder="Street address, e.g. Plot 22 Bombo Road" value={newAddress.line1} onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })} autoComplete="address-line1" className={`${input} sm:col-span-2`} />
                      <input placeholder="Apartment, building, landmark (optional)" value={newAddress.line2} onChange={(e) => setNewAddress({ ...newAddress, line2: e.target.value })} autoComplete="address-line2" className={`${input} sm:col-span-2`} />
                      <input placeholder="City / town" value={newAddress.city} onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })} autoComplete="address-level2" className={input} />
                      <input placeholder="Region (optional)" value={newAddress.region} onChange={(e) => setNewAddress({ ...newAddress, region: e.target.value })} autoComplete="address-level1" className={input} />
                      <label className="flex items-center gap-2 text-sm text-slate-600 sm:col-span-2">
                        <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="h-4 w-4 accent-brand-600" />
                        Save this address for next time
                      </label>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-2">
                {options && options.pickup_stations.length === 0 && <p className="text-sm text-slate-500">No pickup stations are available right now.</p>}
                {options?.pickup_stations.map((s) => (
                  <label key={s.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${stationId === s.id ? "border-brand-500 bg-brand-50/40" : "border-slate-200"}`}>
                    <input type="radio" name="station" checked={stationId === s.id} onChange={() => setStationId(s.id)} className="mt-0.5 h-4 w-4 accent-brand-600" />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-semibold text-slate-900">{s.name}</span>
                      <span className="block text-slate-600">{s.address}, {s.city}</span>
                      {s.opening_hours && <span className="block text-xs text-slate-500">{s.opening_hours}</span>}
                    </span>
                    <span className="text-sm font-semibold">{freeDelivery || !s.fee ? "Free" : formatPrice(s.fee, currency)}</span>
                  </label>
                ))}
              </div>
            )}
          </Section>

          <Section step={3} title="Payment" icon={<Lock className="h-5 w-5 text-slate-400" aria-hidden />}>
            {paymentOptions.length === 0 ? (
              <p className="text-sm text-slate-500">Loading payment options…</p>
            ) : (
              <div className="space-y-2">
                {paymentOptions.map((option) => {
                  const Icon = METHOD_ICONS[option.method] ?? CreditCard;
                  const selected = paymentMethod === option.method;
                  return (
                    <div key={option.method} className={`rounded-xl border ${selected ? "border-brand-500 bg-brand-50/40" : "border-slate-200"}`}>
                      <label className="flex cursor-pointer items-center gap-3 p-3">
                        <input type="radio" name="payment" checked={selected} onChange={() => setPaymentMethod(option.method)} className="h-4 w-4 accent-brand-600" />
                        <Icon className="h-5 w-5 text-brand-600" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-slate-900">{option.label}</span>
                          <span className="block text-xs text-slate-500">{option.description}</span>
                        </span>
                      </label>
                      {selected && option.method === "mobile_money" && (
                        <div className="grid gap-3 border-t border-slate-100 p-3 sm:grid-cols-[1fr_auto] animate-fade-in">
                          <input type="tel" value={momoPhone} onChange={(e) => setMomoPhone(e.target.value)} placeholder="Mobile money number, e.g. 0772 123456" className={input} />
                          <div className="flex gap-2" role="radiogroup" aria-label="Network">
                            {(["MTN", "AIRTEL"] as const).map((n) => (
                              <button
                                key={n}
                                type="button"
                                role="radio"
                                aria-checked={effectiveNetwork === n}
                                onClick={() => setNetwork(n)}
                                className={`rounded-lg border px-4 py-2 text-sm font-semibold ${
                                  effectiveNetwork === n
                                    ? n === "MTN" ? "border-yellow-400 bg-yellow-300 text-slate-900" : "border-red-600 bg-red-600 text-white"
                                    : "border-slate-300 bg-white text-slate-600"
                                }`}
                              >
                                {n === "MTN" ? "MTN" : "Airtel"}
                              </button>
                            ))}
                          </div>
                          <p className="text-xs text-slate-500 sm:col-span-2">You&apos;ll confirm the payment, then approve the prompt on your phone.</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-36">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-lg font-bold">Order summary</h2>
            <ul className="max-h-64 space-y-3 overflow-y-auto pr-1">
              {items.map((item) => (
                <li key={item.variantId} className="flex gap-3">
                  <ProductImage categorySlug={item.categorySlug} imageUrl={item.image} alt="" sizes="48px" className="h-12 w-12 shrink-0 rounded-lg border border-slate-100" />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="line-clamp-1 font-medium text-slate-800">{item.productName}</p>
                    <p className="text-xs text-slate-500">Qty {item.quantity}</p>
                  </div>
                  <p className="text-sm font-semibold">{formatPrice(item.unitPriceCents * item.quantity, item.currency)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-slate-600">Subtotal</dt><dd>{formatPrice(subtotalCents, currency)}</dd></div>
              <div className="flex justify-between">
                <dt className="text-slate-600">{deliveryMethod === "pickup" ? "Pickup" : "Delivery"}</dt>
                <dd>{deliveryFee ? formatPrice(deliveryFee, currency) : "Free"}</dd>
              </div>
              {voucher && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Voucher ({voucher.code})</dt>
                  <dd>-{formatPrice(discount, currency)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-extrabold"><dt>Total</dt><dd>{formatPrice(total, currency)}</dd></div>
            </dl>
            <VoucherField subtotal={subtotalCents} voucher={voucher} onChange={setVoucher} />
            {options?.free_delivery_threshold && !freeDelivery ? (
              <p className="mt-2 text-xs text-emerald-700">
                Add {formatPrice(options.free_delivery_threshold - subtotalCents, currency)} more for free delivery.
              </p>
            ) : null}

            <label className="mt-4 flex items-start gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-600" />
              <span>
                I agree to the <Link href="/terms" className="underline hover:text-brand-600">Terms of Service</Link> and{" "}
                <Link href="/privacy" className="underline hover:text-brand-600">Privacy Policy</Link>.
              </span>
            </label>
            {error && <p className="mt-3 text-sm text-red-600" role="alert">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-accent-500 py-3.5 font-semibold text-white shadow-lg shadow-accent-500/20 transition-all hover:bg-accent-600 active:scale-[0.98] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {submitting ? "Placing order…" : `Place order · ${formatPrice(total, currency)}`}
            </button>
            <p className="mt-2 text-center text-xs text-slate-400">The final total is confirmed when you place the order.</p>
          </section>
        </aside>
      </form>
    </main>
  );
}

function CardPaymentForm({ onSuccess }: { onSuccess: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setError(null);
    const { error: confirmError, paymentIntent } = await stripe.confirmPayment({ elements, redirect: "if_required" });
    if (confirmError) {
      setError(confirmError.message ?? "Payment failed.");
      setSubmitting(false);
      return;
    }
    if (paymentIntent?.status === "succeeded" || paymentIntent?.status === "processing") onSuccess();
    else setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={!stripe || submitting} className="w-full rounded-lg bg-accent-500 py-3 font-semibold text-white hover:bg-accent-600 disabled:opacity-50">
        {submitting ? "Processing…" : "Pay now"}
      </button>
    </form>
  );
}

/** "Have a voucher?" input. Previews the discount; the server re-checks it when the order is placed. */
function VoucherField({ subtotal, voucher, onChange }: { subtotal: number; voucher: VoucherQuote | null; onChange: (v: VoucherQuote | null) => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The discount depends on the subtotal (percent, minimum spend), so re-check when the cart changes.
  useEffect(() => {
    if (!voucher) return;
    checkVoucher(voucher.code, subtotal)
      .then((quote) => quote.discount !== voucher.discount && onChange(quote))
      .catch((err) => {
        onChange(null);
        setError(apiErrorMessage(err, "voucher_code") ?? "That voucher no longer applies.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  async function apply() {
    if (!code.trim()) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await checkVoucher(code.trim(), subtotal));
      setCode("");
    } catch (err) {
      setError(apiErrorMessage(err, "voucher_code") ?? "Couldn't check that code. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (voucher) {
    return (
      <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm">
        <span className="flex min-w-0 items-center gap-2 text-emerald-800">
          <Tag className="h-4 w-4 shrink-0" aria-hidden />
          <span className="truncate"><span className="font-semibold">{voucher.code}</span>{voucher.description ? ` · ${voucher.description}` : " applied"}</span>
        </span>
        <button type="button" onClick={() => onChange(null)} className="rounded p-1 text-emerald-700 hover:bg-emerald-100" aria-label="Remove voucher">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <label htmlFor="voucher" className="mb-1 block text-xs font-medium text-slate-600">Have a voucher?</label>
      <div className="flex gap-2">
        <input
          id="voucher"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault(); // don't place the order
              apply();
            }
          }}
          maxLength={32}
          placeholder="Enter code"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase placeholder:normal-case focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        />
        <button
          type="button"
          onClick={apply}
          disabled={busy || !code.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-brand-600 px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Apply
        </button>
      </div>
      {error && <p className="mt-1.5 text-xs text-red-600" role="alert">{error}</p>}
    </div>
  );
}
