"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { clientFetch } from "@/lib/client-api";
import { BUSINESS_NAME } from "@/lib/constants";
import { formatPrice } from "@/lib/format";
import type { Order, Paginated, Product, ProductVariant } from "@/lib/types";

type SaleItem = {
  variantId: string;
  productName: string;
  sku: string;
  attributes: Record<string, string>;
  unitPriceCents: number;
  currency: string;
  quantity: number;
};

type PaymentMethod = "cash" | "card";

type Receipt = {
  order: Order;
  items: SaleItem[];
  paymentMethod: PaymentMethod;
  cashReceivedCents: number | null;
  customerEmail: string;
};

function receiptText(receipt: Receipt): string {
  const { order, items, paymentMethod, cashReceivedCents } = receipt;
  const currency = items[0]?.currency ?? order.currency;
  const lines = items.map(
    (item) => `${item.productName} x${item.quantity} - ${formatPrice(item.unitPriceCents * item.quantity, item.currency)}`
  );
  const parts = [
    BUSINESS_NAME,
    `Receipt #${order.id.slice(0, 8)}`,
    ...lines,
    `Total: ${formatPrice(order.total_cents, currency)}`,
    `Payment: ${paymentMethod}`,
  ];
  if (paymentMethod === "cash" && cashReceivedCents !== null) {
    parts.push(`Cash received: ${formatPrice(cashReceivedCents, currency)}`);
    parts.push(`Change: ${formatPrice(cashReceivedCents - order.total_cents, currency)}`);
  }
  parts.push("Thank you for shopping with us!");
  return parts.join("\n");
}

export default function PosPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login?next=/pos");
      return;
    }
    if (!user.is_staff) router.replace("/");
  }, [loading, user, router]);

  if (loading || !user?.is_staff) return null;

  return <PosSale />;
}

function PosSale() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);
  const [customerEmail, setCustomerEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [cashReceived, setCashReceived] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await clientFetch<Paginated<Product>>(
          `/catalog/products/?search=${encodeURIComponent(query)}`
        );
        setResults(data.results);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  function addVariant(product: Product, variant: ProductVariant) {
    setSaleItems((prev) => {
      const existing = prev.find((i) => i.variantId === variant.id);
      if (existing) {
        return prev.map((i) => (i.variantId === variant.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          variantId: variant.id,
          productName: product.name,
          sku: variant.sku,
          attributes: variant.attributes,
          unitPriceCents: variant.price_override_cents ?? product.price,
          currency: product.currency,
          quantity: 1,
        },
      ];
    });
  }

  function updateQuantity(variantId: string, quantity: number) {
    setSaleItems((prev) => prev.map((i) => (i.variantId === variantId ? { ...i, quantity } : i)));
  }

  function removeItem(variantId: string) {
    setSaleItems((prev) => prev.filter((i) => i.variantId !== variantId));
  }

  const currency = saleItems[0]?.currency ?? "UGX";
  const subtotalCents = saleItems.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
  const cashReceivedCents = cashReceived ? Math.round(Number(cashReceived)) : 0;
  const changeDueCents = cashReceivedCents - subtotalCents;
  const cashInsufficient = paymentMethod === "cash" && (!cashReceived || changeDueCents < 0);

  async function completeSale() {
    setError(null);
    setSubmitting(true);
    try {
      const order = await clientFetch<Order>("/orders/pos/", {
        method: "POST",
        body: JSON.stringify({
          customer_email: customerEmail || undefined,
          payment_method: paymentMethod,
          items: saleItems.map((i) => ({ variant: i.variantId, quantity: i.quantity })),
        }),
      });
      setReceipt({
        order,
        items: saleItems,
        paymentMethod,
        cashReceivedCents: paymentMethod === "cash" ? cashReceivedCents : null,
        customerEmail,
      });
      setSaleItems([]);
      setCustomerEmail("");
      setCashReceived("");
      setQuery("");
      setResults([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete the sale.");
    } finally {
      setSubmitting(false);
    }
  }

  if (receipt) return <ReceiptView receipt={receipt} onNewSale={() => setReceipt(null)} />;

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 animate-fade-in-up">
      <h1 className="text-3xl font-bold tracking-tight mb-6">Point of Sale</h1>

      <div className="grid md:grid-cols-2 gap-8">
        <section>
          <label className="block text-sm font-medium mb-1">Find product (name or SKU)</label>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Scan or type..."
            className="w-full border rounded-lg px-3 py-2 mb-3 transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            autoFocus
          />
          {searching && <p className="text-sm text-gray-500">Searching...</p>}
          <ul className="divide-y border rounded-lg">
            {results.map((product) => (
              <li key={product.id} className="p-3">
                <p className="font-medium">{product.name}</p>
                <div className="mt-2 space-y-1">
                  {product.variants.map((variant) => (
                    <button
                      key={variant.id}
                      onClick={() => addVariant(product, variant)}
                      disabled={variant.stock_quantity === 0}
                      className="w-full flex items-center justify-between text-sm border rounded-lg px-3 py-2 transition-colors hover:bg-gray-50 hover:border-indigo-300 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <span>
                        {variant.sku}
                        {Object.entries(variant.attributes).length > 0 && (
                          <span className="text-gray-500">
                            {" "}
                            ({Object.entries(variant.attributes).map(([k, v]) => `${k}: ${v}`).join(", ")})
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-3">
                        <span>{formatPrice(variant.price_override_cents ?? product.price, product.currency)}</span>
                        <span className="text-xs text-gray-500">
                          {variant.stock_quantity === 0 ? "Out of stock" : `${variant.stock_quantity} left`}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold tracking-tight mb-2">Sale</h2>
          {saleItems.length === 0 ? (
            <p className="text-sm text-gray-500">No items yet — search and add products.</p>
          ) : (
            <ul className="divide-y border rounded-lg mb-4">
              {saleItems.map((item) => (
                <li
                  key={item.variantId}
                  className="flex items-center gap-3 p-3 transition-colors hover:bg-gray-50 animate-fade-in"
                >
                  <div className="flex-1">
                    <p className="text-sm font-medium">{item.productName}</p>
                    <p className="text-xs text-gray-500">
                      {item.sku} · {formatPrice(item.unitPriceCents, item.currency)}
                    </p>
                  </div>
                  <input
                    type="number"
                    min={1}
                    value={item.quantity}
                    onChange={(e) => updateQuantity(item.variantId, Math.max(1, Number(e.target.value)))}
                    className="w-16 border rounded-lg px-2 py-1 transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                  <button
                    onClick={() => removeItem(item.variantId)}
                    className="text-sm text-gray-500 underline hover:text-red-600 transition-colors"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}

          <p className="text-lg font-semibold mb-4">Total: {formatPrice(subtotalCents, currency)}</p>

          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">Customer email (optional)</label>
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="Leave blank for a walk-in sale"
              className="w-full border rounded-lg px-3 py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">Payment method</label>
            <div className="flex gap-2">
              {(["cash", "card"] as const).map((method) => (
                <button
                  key={method}
                  onClick={() => setPaymentMethod(method)}
                  className={`px-4 py-2 rounded-lg border capitalize transition-all duration-150 active:scale-[0.98] ${
                    paymentMethod === method
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "hover:bg-gray-50 hover:border-indigo-300"
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          {paymentMethod === "cash" && (
            <div className="mb-4">
              <label className="block text-sm font-medium mb-1">Cash received</label>
              <input
                type="number"
                min={0}
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
              {cashReceived && (
                <p className={`text-sm mt-1 ${changeDueCents < 0 ? "text-red-600" : "text-gray-600"}`}>
                  {changeDueCents < 0
                    ? `Short by ${formatPrice(-changeDueCents, currency)}`
                    : `Change due: ${formatPrice(changeDueCents, currency)}`}
                </p>
              )}
            </div>
          )}

          {error && <p className="text-sm text-red-600 mb-4">{error}</p>}

          <button
            onClick={completeSale}
            disabled={saleItems.length === 0 || submitting || cashInsufficient}
            className="w-full px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg disabled:opacity-50 transition-all duration-150 active:scale-[0.98] hover:shadow-soft"
          >
            {submitting ? "Completing sale..." : "Complete sale"}
          </button>
        </section>
      </div>
    </main>
  );
}

function ReceiptView({ receipt, onNewSale }: { receipt: Receipt; onNewSale: () => void }) {
  const { order, items, paymentMethod, cashReceivedCents } = receipt;
  const currency = items[0]?.currency ?? order.currency;

  const [email, setEmail] = useState(receipt.customerEmail);
  const [emailStatus, setEmailStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [phone, setPhone] = useState("");

  async function sendEmailReceipt() {
    setEmailStatus("sending");
    try {
      await clientFetch(`/orders/${order.id}/send_receipt/`, {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setEmailStatus("sent");
    } catch {
      setEmailStatus("error");
    }
  }

  function sendWhatsAppReceipt() {
    const digits = phone.replace(/\D/g, "");
    if (!digits) return;
    const href = `https://wa.me/${digits}?text=${encodeURIComponent(receiptText(receipt))}`;
    window.open(href, "_blank", "noopener,noreferrer");
  }

  return (
    <main className="mx-auto max-w-sm px-4 py-10 animate-fade-in-up">
      <div className="border rounded-lg p-6 shadow-soft">
        <p className="text-sm font-semibold text-indigo-600">{BUSINESS_NAME}</p>
        <h1 className="text-lg font-semibold mb-1">Sale complete</h1>
        <p className="text-sm text-gray-500 mb-4">Order #{order.id.slice(0, 8)}</p>

        <ul className="divide-y mb-4">
          {items.map((item) => (
            <li key={item.variantId} className="py-2 flex justify-between text-sm">
              <span>
                {item.productName} × {item.quantity}
              </span>
              <span>{formatPrice(item.unitPriceCents * item.quantity, item.currency)}</span>
            </li>
          ))}
        </ul>

        <div className="border-t pt-3 space-y-1 text-sm">
          <p className="flex justify-between font-semibold text-base">
            <span>Total</span>
            <span>{formatPrice(order.total_cents, currency)}</span>
          </p>
          <p className="flex justify-between text-gray-500 capitalize">
            <span>Payment</span>
            <span>{paymentMethod}</span>
          </p>
          {paymentMethod === "cash" && cashReceivedCents !== null && (
            <>
              <p className="flex justify-between text-gray-500">
                <span>Cash received</span>
                <span>{formatPrice(cashReceivedCents, currency)}</span>
              </p>
              <p className="flex justify-between text-gray-500">
                <span>Change</span>
                <span>{formatPrice(cashReceivedCents - order.total_cents, currency)}</span>
              </p>
            </>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-3 print:hidden">
        <div>
          <label className="block text-sm font-medium mb-1">Email receipt</label>
          <div className="flex gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailStatus("idle");
              }}
              placeholder="customer@example.com"
              className="flex-1 border rounded-lg px-3 py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
            <button
              onClick={sendEmailReceipt}
              disabled={!email || emailStatus === "sending"}
              className="px-4 py-2 border rounded-lg transition-colors hover:bg-gray-50 disabled:opacity-50"
            >
              {emailStatus === "sending" ? "Sending..." : "Send"}
            </button>
          </div>
          {emailStatus === "sent" && <p className="text-sm text-green-600 mt-1">Receipt emailed.</p>}
          {emailStatus === "error" && (
            <p className="text-sm text-red-600 mt-1">Couldn&apos;t send the receipt. Try again.</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">WhatsApp receipt</label>
          <div className="flex gap-2">
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Customer's WhatsApp number"
              className="flex-1 border rounded-lg px-3 py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
            <button
              onClick={sendWhatsAppReceipt}
              disabled={!phone.replace(/\D/g, "")}
              className="px-4 py-2 border rounded-lg transition-colors hover:bg-gray-50 disabled:opacity-50"
            >
              Send
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Opens a pre-filled WhatsApp chat with the customer for you to send.
          </p>
        </div>
      </div>

      <div className="flex gap-2 mt-4 print:hidden">
        <button
          onClick={() => window.print()}
          className="flex-1 px-4 py-2.5 border rounded-lg transition-colors hover:bg-gray-50"
        >
          Print receipt
        </button>
        <button
          onClick={onNewSale}
          className="flex-1 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-all duration-150 active:scale-[0.98] hover:shadow-soft"
        >
          New sale
        </button>
      </div>
    </main>
  );
}
