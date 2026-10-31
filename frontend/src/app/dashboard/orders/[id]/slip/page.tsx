"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { fetchStaffOrder, shortId, type StaffOrder } from "@/lib/dashboard";
import { BUSINESS_NAME, CONTACT_PHONE } from "@/lib/constants";
import { formatPrice } from "@/lib/format";

/** Printable packing slip: what to pick, where it's going, and what to collect. */
export default function PackingSlipPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<StaffOrder | null>(null);

  useEffect(() => {
    fetchStaffOrder(id).then(setOrder).catch(() => {});
  }, [id]);

  if (!order) return null;
  const address = order.shipping_address ?? {};
  const station = order.pickup_station_detail;
  const due = order.payment_status === "paid" ? 0 : order.total_cents;

  return (
    <main className="mx-auto max-w-2xl bg-white p-8 text-sm text-slate-900 print:max-w-none print:p-0">
      <button
        type="button"
        onClick={() => window.print()}
        className="mb-6 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white print:hidden"
      >
        <Printer className="h-4 w-4" aria-hidden /> Print
      </button>

      <header className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
        <div>
          <p className="text-xl font-extrabold">{BUSINESS_NAME}</p>
          <p className="text-xs">{CONTACT_PHONE}</p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide">Packing slip</p>
          <p className="font-mono text-lg font-bold">{shortId(order.id)}</p>
          <p className="text-xs">{new Date(order.created_at).toLocaleDateString("en-UG", { day: "numeric", month: "short", year: "numeric" })}</p>
        </div>
      </header>

      <section className="mt-4 grid grid-cols-2 gap-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            {order.delivery_method === "pickup" ? "Collect at" : "Deliver to"}
          </p>
          <p className="mt-1 font-semibold">{order.customer.name || order.customer.email}</p>
          <p>{order.contact_phone}</p>
          {order.delivery_method === "pickup" && station ? (
            <p>{station.name}, {station.address}</p>
          ) : (
            <p>{[address.line1, address.line2, address.city, address.region].filter(Boolean).join(", ")}</p>
          )}
          {order.delivery_zone_detail && <p className="text-xs">Zone: {order.delivery_zone_detail.name}</p>}
        </div>
        <div className="text-right">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">To collect from customer</p>
          <p className="mt-1 text-2xl font-extrabold">{due ? formatPrice(due, order.currency) : "Nothing, paid"}</p>
        </div>
      </section>

      <table className="mt-6 w-full border-collapse">
        <thead>
          <tr className="border-b border-slate-900 text-left text-xs uppercase">
            <th className="w-8 py-2">✓</th>
            <th className="py-2">Item</th>
            <th className="py-2">SKU</th>
            <th className="py-2 text-right">Qty</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id} className="border-b border-slate-200">
              <td className="py-2"><span className="inline-block h-4 w-4 border border-slate-900" /></td>
              <td className="py-2">
                {item.product.name}
                {Object.values(item.product.attributes ?? {}).length > 0 && (
                  <span className="block text-xs text-slate-600">{Object.values(item.product.attributes).join(", ")}</span>
                )}
              </td>
              <td className="py-2 font-mono text-xs">{item.product.sku}</td>
              <td className="py-2 text-right text-base font-bold">{item.quantity}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-8 text-xs text-slate-500">Packed by: ____________________ &nbsp;&nbsp; Received by: ____________________</p>
    </main>
  );
}
