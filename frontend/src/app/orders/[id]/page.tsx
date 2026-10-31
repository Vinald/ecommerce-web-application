"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Check, Clock, MapPin, Phone, Store, XCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { clientFetch } from "@/lib/client-api";
import { formatPrice } from "@/lib/format";
import { PAYMENT_LABELS, STATUS_STYLES, canCancel, statusLabel, timeline } from "@/lib/orders";
import { ProductImage } from "@/components/product/ProductImage";
import { PaymentPanel } from "@/components/orders/PaymentPanel";
import { ReturnsSection } from "@/components/returns/ReturnsSection";
import type { Order } from "@/lib/types";

function when(iso?: string) {
  return iso
    ? new Date(iso).toLocaleString("en-UG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
    : null;
}

function Timeline({ order }: { order: Order }) {
  if (order.status === "cancelled") {
    const cancelled = order.events.find((e) => e.status === "cancelled");
    return (
      <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-4">
        <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden />
        <div>
          <p className="font-semibold text-slate-800">This order was cancelled</p>
          <p className="text-sm text-slate-500">
            {when(cancelled?.created_at)}
            {cancelled?.note ? ` · ${cancelled.note}` : ""}
          </p>
        </div>
      </div>
    );
  }

  const steps = timeline(order);
  return (
    <ol className="relative">
      {steps.map((step, i) => (
        <li key={step.key} className="relative flex gap-4 pb-6 last:pb-0">
          {i < steps.length - 1 && (
            <span
              className={`absolute left-[13px] top-7 h-[calc(100%-1.25rem)] w-0.5 ${step.state === "done" ? "bg-emerald-500" : "bg-slate-200"}`}
              aria-hidden
            />
          )}
          <span
            className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
              step.state === "done"
                ? "bg-emerald-500 text-white"
                : step.state === "current"
                  ? "bg-brand-600 text-white ring-4 ring-brand-100"
                  : "border-2 border-slate-200 bg-white"
            }`}
          >
            {step.state === "done" ? <Check className="h-4 w-4" aria-hidden /> : step.state === "current" ? <Clock className="h-4 w-4" aria-hidden /> : null}
          </span>
          <div className="pt-0.5">
            <p className={`font-semibold ${step.state === "upcoming" ? "text-slate-400" : "text-slate-900"}`}>{step.label}</p>
            {step.at && step.state !== "upcoming" && <p className="text-sm text-slate-500">{when(step.at)}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const justPlaced = searchParams.get("placed") === "1" || searchParams.get("payment") === "return";
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=/orders/${id}`);
  }, [loading, user, id, router]);

  const loadOrder = useCallback(() => {
    clientFetch<Order>(`/orders/${id}/`)
      .then(setOrder)
      .catch(() => setError("Order not found."));
  }, [id]);

  useEffect(() => {
    if (user) loadOrder();
  }, [user, loadOrder]);

  if (loading || !user) return null;
  if (error) {
    return <main className="mx-auto max-w-2xl px-4 py-16 text-center text-slate-500">{error}</main>;
  }
  if (!order) return null;

  async function handleCancel() {
    setCancelling(true);
    setCancelError(null);
    try {
      const updated = await clientFetch<Order>(`/orders/${id}/cancel/`, { method: "POST" });
      setOrder(updated);
      setConfirmingCancel(false);
      showToast("Order cancelled");
    } catch {
      setCancelError("This order can no longer be cancelled online. Please contact us.");
    } finally {
      setCancelling(false);
    }
  }

  const address = order.shipping_address;
  const station = order.pickup_station_detail;
  const card = "rounded-2xl border border-slate-200 bg-white p-5 sm:p-6";

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 animate-fade-in-up">
      <Link href="/orders" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-800">
        <ArrowLeft className="h-4 w-4" aria-hidden /> My orders
      </Link>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Order #{order.id.slice(0, 8)}</h1>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 ${STATUS_STYLES[order.status]}`}>{statusLabel(order)}</span>
        <span
          className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 ${
            order.payment_status === "paid" ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-amber-50 text-amber-700 ring-amber-200"
          }`}
        >
          {PAYMENT_LABELS[order.payment_status]}
        </span>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <PaymentPanel order={order} justPlaced={justPlaced} onPaid={loadOrder} />
          <section className={card}>
            <h2 className="mb-5 text-lg font-bold">Tracking</h2>
            <Timeline order={order} />
          </section>

          <section className={card}>
            <h2 className="mb-4 text-lg font-bold">Items</h2>
            <ul className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <li key={item.id} className="flex gap-4 py-3 first:pt-0 last:pb-0">
                  <Link href={`/products/${item.product.slug}`} className="shrink-0">
                    <ProductImage imageUrl={item.product.image} alt={item.product.name} sizes="64px" unoptimized className="h-16 w-16 rounded-xl border border-slate-200" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/products/${item.product.slug}`} className="line-clamp-2 text-sm font-medium text-slate-800 hover:text-brand-600">
                      {item.product.name}
                    </Link>
                    {Object.keys(item.product.attributes).length > 0 && (
                      <p className="text-xs text-slate-500">{Object.values(item.product.attributes).join(" / ")}</p>
                    )}
                    <p className="text-xs text-slate-500">
                      {item.quantity} × {formatPrice(item.unit_price, order.currency)}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold">{formatPrice(item.unit_price * item.quantity, order.currency)}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="space-y-5">
          <section className={card}>
            <h2 className="mb-3 text-lg font-bold">Summary</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">Subtotal</dt>
                <dd>{formatPrice(order.subtotal_cents, order.currency)}</dd>
              </div>
              {order.delivery_method !== "in_store" && (
                <div className="flex justify-between">
                  <dt className="text-slate-600">Delivery</dt>
                  <dd>{order.delivery_fee_cents ? formatPrice(order.delivery_fee_cents, order.currency) : "Free"}</dd>
                </div>
              )}
              {order.discount_cents > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Voucher{order.voucher ? ` (${order.voucher.code})` : ""}</dt>
                  <dd>-{formatPrice(order.discount_cents, order.currency)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-bold">
                <dt>Total</dt>
                <dd>{formatPrice(order.total_cents, order.currency)}</dd>
              </div>
            </dl>
            {order.payment && (
              <p className="mt-3 text-sm text-slate-700">
                Payment: <span className="font-medium">{order.payment.network ? `${order.payment.network} ${order.payment.method_label.toLowerCase()}` : order.payment.method_label}</span>
                {order.payment.status === "failed" && <span className="block text-xs text-red-600">{order.payment.failure_reason || "Payment failed"}</span>}
              </p>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Placed {new Date(order.created_at).toLocaleString("en-UG", { dateStyle: "medium", timeStyle: "short" })}
            </p>
          </section>

          {order.delivery_method !== "in_store" && (
            <section className={card}>
              <h2 className="mb-3 text-lg font-bold">{order.delivery_method === "pickup" ? "Pickup station" : "Delivery address"}</h2>
              {order.delivery_method === "pickup" && station ? (
                <div className="space-y-1 text-sm text-slate-700">
                  <p className="flex items-center gap-2 font-semibold"><Store className="h-4 w-4 text-slate-400" aria-hidden />{station.name}</p>
                  <p>{station.address}, {station.city}</p>
                  {station.opening_hours && <p className="text-slate-500">{station.opening_hours}</p>}
                  {station.phone && <p className="text-slate-500">{station.phone}</p>}
                </div>
              ) : (
                <div className="space-y-1 text-sm text-slate-700">
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                    <span>
                      {[address.line1, address.line2, address.city, address.region, address.country].filter(Boolean).join(", ")}
                    </span>
                  </p>
                  {order.delivery_zone_detail && (
                    <p className="pl-6 text-slate-500">
                      {order.delivery_zone_detail.name} · {order.delivery_zone_detail.eta_min_days}–{order.delivery_zone_detail.eta_max_days} days
                    </p>
                  )}
                </div>
              )}
              {order.contact_phone && (
                <p className="mt-2 flex items-center gap-2 text-sm text-slate-700">
                  <Phone className="h-4 w-4 text-slate-400" aria-hidden /> {order.contact_phone}
                </p>
              )}
            </section>
          )}

          <ReturnsSection order={order} className={card} />

          {canCancel(order) && (
            <section className={card}>
              {confirmingCancel ? (
                <div className="space-y-3 text-sm animate-fade-in">
                  <p className="font-medium">Cancel this order?</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={cancelling}
                      className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      {cancelling ? "Cancelling…" : "Yes, cancel"}
                    </button>
                    <button type="button" onClick={() => setConfirmingCancel(false)} className="rounded-lg px-4 py-2 font-medium text-slate-600 hover:bg-slate-100">
                      Keep order
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmingCancel(true)} className="text-sm font-semibold text-red-600 hover:text-red-700">
                  Cancel order
                </button>
              )}
              {cancelError && <p className="mt-2 text-sm text-red-600">{cancelError}</p>}
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}
