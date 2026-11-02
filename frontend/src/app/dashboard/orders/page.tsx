"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { ACTION_LABELS, PAYMENT_METHOD_LABELS, fetchStaffOrders, moveOrder, shortId, type StaffOrderRow } from "@/lib/dashboard";
import { formatPrice } from "@/lib/format";
import { PAYMENT_LABELS, STATUS_LABELS, STATUS_STYLES } from "@/lib/orders";
import type { OrderStatus, Paginated } from "@/lib/types";

const TABS = [
  { value: "open", label: "Open" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "packed", label: "Packed" },
  { value: "out_for_delivery", label: "Out for delivery" },
  { value: "ready_for_pickup", label: "Ready for pickup" },
  { value: "unpaid", label: "Awaiting payment" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "", label: "All" },
];

function OrderQueue() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { showToast } = useToast();
  const status = params.get("status") ?? "open";
  const page = Number(params.get("page") ?? 1);
  const [q, setQ] = useState(params.get("q") ?? "");
  const [data, setData] = useState<Paginated<StaffOrderRow> | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const setParams = useCallback(
    (next: Record<string, string>) => {
      const merged = new URLSearchParams(params);
      Object.entries(next).forEach(([k, v]) => (v ? merged.set(k, v) : merged.delete(k)));
      if (!("page" in next)) merged.delete("page");
      router.replace(`${pathname}?${merged}`);
    },
    [params, pathname, router]
  );

  const load = useCallback(() => {
    fetchStaffOrders({ status: status === "all" ? "" : status, q: params.get("q") ?? "", page })
      .then(setData)
      .catch(() => setData({ count: 0, next: null, previous: null, results: [] }));
  }, [status, params, page]);

  useEffect(() => load(), [load]);

  // Search as you type, a moment after typing stops.
  useEffect(() => {
    if (q === (params.get("q") ?? "")) return;
    const timer = setTimeout(() => setParams({ q }), 300);
    return () => clearTimeout(timer);
  }, [q, params, setParams]);

  async function move(order: StaffOrderRow, next: OrderStatus) {
    setBusy(order.id);
    try {
      await moveOrder(order.id, next);
      showToast(`${shortId(order.id)}: ${STATUS_LABELS[next]}`);
      load();
    } catch {
      showToast("Couldn't update that order. Refresh and try again.", "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Orders</h1>
        <label className="relative w-full sm:w-80">
          <span className="sr-only">Search orders</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Order number, name, email or phone"
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          />
        </label>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.value || "all"}
            type="button"
            onClick={() => setParams({ status: t.value || "all" })}
            className={`shrink-0 border-b-2 px-3 py-2 text-sm font-medium ${
              (status === "all" ? "" : status) === t.value ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!data ? (
        <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-slate-500" aria-label="Loading" />
      ) : data.results.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">No orders here.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Payment</th>
                <th className="px-4 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Next step</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.results.map((o) => {
                const forward = o.next_statuses.filter((s) => s !== "cancelled");
                return (
                  <tr key={o.id} className="align-top hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <Link href={`/dashboard/orders/${o.id}`} className="font-mono font-semibold text-brand-700 hover:underline">
                        {shortId(o.id)}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {new Date(o.created_at).toLocaleString("en-UG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </p>
                      <p className="text-xs text-slate-500">
                        {o.channel === "pos" ? "In store" : o.delivery_method === "pickup" ? "Pickup" : "Delivery"} · {o.item_count ?? 0} item(s)
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{o.customer.name || o.customer.email}</p>
                      <p className="text-xs text-slate-500">{o.contact_phone || o.customer.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${STATUS_STYLES[o.status]}`}>
                        {STATUS_LABELS[o.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className={o.payment_status === "paid" ? "font-medium text-emerald-700" : "font-medium text-amber-700"}>
                        {PAYMENT_LABELS[o.payment_status]}
                      </p>
                      <p className="text-xs text-slate-500">{o.payment_method ? PAYMENT_METHOD_LABELS[o.payment_method] : "None"}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{formatPrice(o.total_cents, o.currency)}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {forward.map((s) => (
                          <button
                            key={s}
                            type="button"
                            disabled={busy === o.id}
                            onClick={() => move(o, s)}
                            className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                          >
                            {ACTION_LABELS[s]}
                          </button>
                        ))}
                        {forward.length === 0 && <span className="text-xs text-slate-500">Done</span>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {data && (data.next || data.previous) && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-500">{data.count} orders</span>
          <div className="flex gap-2">
            <button type="button" disabled={!data.previous} onClick={() => setParams({ page: String(page - 1) })} className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-40">
              Previous
            </button>
            <button type="button" disabled={!data.next} onClick={() => setParams({ page: String(page + 1) })} className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-40">
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardOrdersPage() {
  return (
    <Suspense fallback={null}>
      <OrderQueue />
    </Suspense>
  );
}
