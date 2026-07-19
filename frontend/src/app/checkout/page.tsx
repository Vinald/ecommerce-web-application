"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";
import { clientFetch } from "@/lib/client-api";
import { formatPrice } from "@/lib/format";
import type { Address, Order, Paginated } from "@/lib/types";

const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
  : null;

type ShippingAddress = {
  line1: string;
  line2: string;
  city: string;
  region: string;
  postal_code: string;
  country: string;
};

const emptyAddress: ShippingAddress = {
  line1: "",
  line2: "",
  city: "",
  region: "",
  postal_code: "",
  country: "UG",
};

export default function CheckoutPage() {
  const { user, loading: authLoading } = useAuth();
  const { items, subtotalCents, clear } = useCart();
  const { showToast } = useToast();
  const router = useRouter();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | "new">("new");
  const [newAddress, setNewAddress] = useState<ShippingAddress>(emptyAddress);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login?next=/checkout");
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    clientFetch<Paginated<Address>>("/users/addresses/")
      .then((data) => {
        setAddresses(data.results);
        const preferred = data.results.find((a) => a.is_default) ?? data.results[0];
        if (preferred) setSelectedAddressId(preferred.id);
      })
      .catch(() => {});
  }, [user]);

  if (!authLoading && items.length === 0 && !order) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold mb-4">Nothing to check out</h1>
        <p className="text-gray-500">Your cart is empty.</p>
      </main>
    );
  }

  async function handleCreateOrder(e: FormEvent) {
    e.preventDefault();
    if (!agreed) {
      setError("You must agree to the Terms of Service and Privacy Policy to continue.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const shipping_address: ShippingAddress =
        selectedAddressId === "new"
          ? newAddress
          : (() => {
              const a = addresses.find((addr) => addr.id === selectedAddressId)!;
              return {
                line1: a.line1,
                line2: a.line2,
                city: a.city,
                region: a.region,
                postal_code: a.postal_code,
                country: a.country,
              };
            })();

      const created = await clientFetch<Order>("/orders/", {
        method: "POST",
        body: JSON.stringify({
          shipping_address,
          items: items.map((i) => ({ variant: i.variantId, quantity: i.quantity })),
        }),
      });
      setOrder(created);

      const { client_secret } = await clientFetch<{ client_secret: string }>(
        "/payments/create-intent/",
        { method: "POST", body: JSON.stringify({ order_id: created.id }) }
      );
      setClientSecret(client_secret);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start checkout.");
    } finally {
      setSubmitting(false);
    }
  }

  if (order && clientSecret && stripePromise) {
    return (
      <main className="mx-auto max-w-lg px-4 py-10">
        <h1 className="text-2xl font-semibold mb-6">Payment</h1>
        <Elements stripe={stripePromise} options={{ clientSecret }}>
          <PaymentForm
            onSuccess={() => {
              clear();
              showToast("Order placed!");
              router.push(`/orders/${order.id}`);
            }}
          />
        </Elements>
      </main>
    );
  }

  if (order && !stripePromise) {
    return (
      <main className="mx-auto max-w-lg px-4 py-10 text-center">
        <h1 className="text-2xl font-semibold mb-4">Order placed</h1>
        <p className="text-gray-500 mb-6">
          Payments aren&apos;t configured for this environment. Your order was created as pending.
        </p>
        <button
          onClick={() => {
            clear();
            showToast("Order placed!");
            router.push(`/orders/${order.id}`);
          }}
          className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg"
        >
          View order
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-2xl font-semibold mb-6">Checkout</h1>

      <div className="mb-6 p-4 border rounded-lg">
        <p className="font-medium mb-2">Order summary</p>
        {items.map((item) => (
          <div key={item.variantId} className="flex justify-between text-sm text-gray-600">
            <span>
              {item.productName} × {item.quantity}
            </span>
            <span>{formatPrice(item.unitPriceCents * item.quantity, item.currency)}</span>
          </div>
        ))}
        <div className="flex justify-between font-semibold mt-2 pt-2 border-t">
          <span>Subtotal</span>
          <span>{formatPrice(subtotalCents, items[0]?.currency ?? "UGX")}</span>
        </div>
      </div>

      <form onSubmit={handleCreateOrder} className="space-y-4">
        <p className="font-medium">Shipping address</p>

        {addresses.length > 0 && (
          <div className="space-y-2">
            {addresses.map((a) => (
              <label key={a.id} className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  checked={selectedAddressId === a.id}
                  onChange={() => setSelectedAddressId(a.id)}
                />
                <span>
                  {a.line1}, {a.city}, {a.country}
                </span>
              </label>
            ))}
            <label className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                checked={selectedAddressId === "new"}
                onChange={() => setSelectedAddressId("new")}
              />
              <span>Use a new address</span>
            </label>
          </div>
        )}

        {selectedAddressId === "new" && (
          <div className="space-y-3">
            <input
              required
              placeholder="Address line 1"
              value={newAddress.line1}
              onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })}
              className="w-full border rounded-lg px-3 py-2"
            />
            <input
              placeholder="Address line 2 (optional)"
              value={newAddress.line2}
              onChange={(e) => setNewAddress({ ...newAddress, line2: e.target.value })}
              className="w-full border rounded-lg px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="City"
                value={newAddress.city}
                onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                className="border rounded-lg px-3 py-2"
              />
              <input
                placeholder="Region/State"
                value={newAddress.region}
                onChange={(e) => setNewAddress({ ...newAddress, region: e.target.value })}
                className="border rounded-lg px-3 py-2"
              />
              <input
                required
                placeholder="Postal code"
                value={newAddress.postal_code}
                onChange={(e) => setNewAddress({ ...newAddress, postal_code: e.target.value })}
                className="border rounded-lg px-3 py-2"
              />
              <input
                required
                placeholder="Country (e.g. UG)"
                maxLength={2}
                value={newAddress.country}
                onChange={(e) =>
                  setNewAddress({ ...newAddress, country: e.target.value.toUpperCase() })
                }
                className="border rounded-lg px-3 py-2"
              />
            </div>
          </div>
        )}

        <label className="flex items-start gap-2 text-sm text-gray-600">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" target="_blank" className="underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" target="_blank" className="underline">
              Privacy Policy
            </Link>
            .
          </span>
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting || !agreed}
          className="w-full px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg disabled:opacity-50"
        >
          {submitting ? "Placing order..." : "Continue to payment"}
        </button>
      </form>
    </main>
  );
}

function PaymentForm({ onSuccess }: { onSuccess: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setError(null);

    const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
    });

    if (confirmError) {
      setError(confirmError.message ?? "Payment failed.");
      setSubmitting(false);
      return;
    }

    if (paymentIntent?.status === "succeeded" || paymentIntent?.status === "processing") {
      onSuccess();
    } else {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={!stripe || submitting}
        className="w-full px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg disabled:opacity-50"
      >
        {submitting ? "Processing..." : "Pay now"}
      </button>
    </form>
  );
}
