"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Banknote, Loader2, Printer } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import {
  ACTION_LABELS,
  PAYMENT_METHOD_LABELS,
  fetchStaffOrder,
  markOrderPaid,
  moveOrder,
  shortId,
  type StaffOrder,
} from "@/lib/dashboard";
import { formatPrice } from "@/lib/format";
import { PAYMENT_LABELS, STATUS_LABELS, STATUS_STYLES } from "@/lib/orders";
import { apiErrorMessage } from "@/lib/client-api";
import type { OrderStatus } from "@/lib/types";

const EVENT_LABELS: Record<string, string> = { placed: "Order placed", paid: "Payment received", refunded: "Refunded", ...STATUS_LABELS };

export default function StaffOrderPage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();
  const [order, setOrder] = useState<StaffOrder | null>(null);
  const [missing, setMissing] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetchStaffOrder(id).then(setOrder).catch(() => setMissing(true));
  }, [id]);
  useEffect(() => load(), [load]);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await action();
      showToast(done);
      setNote("");
      load();
    } catch (err) {
      showToast(apiErrorMessage(err) ?? "That didn't work. Refresh and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  if (missing) return <p className="text-sm text-slate-500">Order not found.</p>;
  if (!order) return <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-slate-400" aria-label="Loading" />;

  const card = "rounded-2xl border border-slate-200 bg-white p-5";
  const address = order.shipping_address ?? {};
  const station = order.pickup_station_detail;
  const canMarkPaid = order.payment_status !== "paid" && order.status !== "cancelled";

  return (
    <div className="space-y-6">
      <Link href="/dashboard/orders" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-800">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Orders
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-2xl font-bold text-slate-900">{shortId(order.id)}</h1>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 ${STATUS_STYLES[order.status]}`}>{STATUS_LABELS[order.status]}</span>
        <span className={`text-sm font-semibold ${order.payment_status === "paid" ? "text-emerald-700" : "text-amber-700"}`}>
          {PAYMENT_LABELS[order.payment_status]}
          {order.payment && ` · ${PAYMENT_METHOD_LABELS[order.payment.method]}`}
        </span>
        <Link
          href={`/dashboard/orders/${order.id}/slip`}
          target="_blank"
          className="ml-auto inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50"
        >
          <Printer className="h-4 w-4" aria-hidden /> Packing slip
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className={card}>
            <h2 className="mb-3 font-bold text-slate-900">Items</h2>
            <ul className="divide-y divide-slate-100 text-sm">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <Link href={`/products/${item.product.slug}`} className="font-medium hover:text-brand-700">{item.product.name}</Link>
                    <p className="text-xs text-slate-500">
                      {item.product.sku}
                      {Object.values(item.product.attributes ?? {}).length > 0 && ` · ${Object.values(item.product.attributes).join(", ")}`}
                    </p>
                  </div>
                  <p className="shrink-0 text-right">
                    {item.quantity} × {formatPrice(item.unit_price, order.currency)}
                    <span className="block font-semibold">{formatPrice(item.unit_price * item.quantity, order.currency)}</span>
                  </p>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{formatPrice(order.subtotal_cents, order.currency)}</dd></div>
              {order.delivery_method !== "in_store" && (
                <div className="flex justify-between"><dt className="text-slate-500">Delivery</dt><dd>{formatPrice(order.delivery_fee_cents, order.currency)}</dd></div>
              )}
              {order.discount_cents > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Voucher{order.voucher ? ` (${order.voucher.code})` : ""}</dt><dd>-{formatPrice(order.discount_cents, order.currency)}</dd>
                </div>
              )}
              <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{formatPrice(order.total_cents, order.currency)}</dd></div>
            </dl>
          </section>

          <section className={card}>
            <h2 className="mb-3 font-bold text-slate-900">Timeline</h2>
            <ol className="space-y-3 border-l-2 border-slate-100 pl-4 text-sm">
              {order.events.map((e, i) => (
                <li key={i}>
                  <p className="font-medium text-slate-800">{EVENT_LABELS[e.status] ?? e.status}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(e.created_at).toLocaleString("en-UG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    {e.note && ` · ${e.note}`}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-6">
          <section className={card}>
            <h2 className="mb-3 font-bold text-slate-900">Actions</h2>
            <label htmlFor="note" className="mb-1 block text-xs font-medium text-slate-500">Note for the timeline (optional)</label>
            <input
              id="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={255}
              placeholder="e.g. Rider: Moses, 0772..."
              className="mb-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex flex-col gap-2">
              {order.next_statuses
                .filter((s) => s !== "cancelled")
                .map((s: OrderStatus) => (
                  <button
                    key={s}
                    type="button"
                    disabled={busy}
                    onClick={() => run(() => moveOrder(order.id, s, note), STATUS_LABELS[s])}
                    className="rounded-lg bg-brand-600 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                  >
                    {ACTION_LABELS[s]}
                  </button>
                ))}
              {canMarkPaid && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => markOrderPaid(order.id, note), "Marked paid")}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-600 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                >
                  <Banknote className="h-4 w-4" aria-hidden /> Mark paid
                </button>
              )}
              {order.next_statuses.includes("cancelled") && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => moveOrder(order.id, "cancelled", note || "Cancelled by staff"), "Order cancelled")}
                  className="rounded-lg py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  Cancel order (restocks items)
                </button>
              )}
              {order.next_statuses.length === 0 && !canMarkPaid && <p className="text-sm text-slate-500">Nothing left to do.</p>}
            </div>
          </section>

          <section className={card}>
            <h2 className="mb-3 font-bold text-slate-900">Customer</h2>
            <p className="text-sm font-medium">{order.customer.name || "No name"}</p>
            <p className="text-sm text-slate-600">{order.customer.email}</p>
            {order.contact_phone && (
              <a href={`tel:${order.contact_phone}`} className="text-sm font-medium text-brand-600 hover:underline">{order.contact_phone}</a>
            )}
          </section>

          <section className={card}>
            <h2 className="mb-3 font-bold text-slate-900">
              {order.delivery_method === "pickup" ? "Pickup" : order.delivery_method === "in_store" ? "In store" : "Delivery"}
            </h2>
            {order.delivery_method === "pickup" && station ? (
              <p className="text-sm text-slate-600">{station.name}<br />{station.address}</p>
            ) : order.delivery_method === "delivery" ? (
              <p className="text-sm text-slate-600">
                {[address.line1, address.line2, address.city, address.region].filter(Boolean).join(", ")}
                {order.delivery_zone_detail && <span className="block text-xs text-slate-500">Zone: {order.delivery_zone_detail.name}</span>}
              </p>
            ) : (
              <p className="text-sm text-slate-600">Sold at the counter.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
