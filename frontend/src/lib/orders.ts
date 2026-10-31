import type { Order, OrderStatus, PaymentStatus } from "./types";

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  packed: "Packed",
  out_for_delivery: "Out for delivery",
  ready_for_pickup: "Ready for pickup",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const STATUS_STYLES: Record<OrderStatus, string> = {
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  confirmed: "bg-sky-50 text-sky-700 ring-sky-200",
  packed: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  out_for_delivery: "bg-brand-50 text-brand-700 ring-brand-200",
  ready_for_pickup: "bg-brand-50 text-brand-700 ring-brand-200",
  delivered: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  cancelled: "bg-slate-100 text-slate-600 ring-slate-200",
};

export const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  unpaid: "Not paid",
  paid: "Paid",
  refunded: "Refunded",
};

/** Label for an order's status, using "Collected" for pickup orders that are done. */
export function statusLabel(order: Order) {
  if (order.status === "delivered" && order.delivery_method === "pickup") return "Collected";
  return STATUS_LABELS[order.status] ?? order.status;
}

export type TimelineStep = { key: string; label: string; at?: string; state: "done" | "current" | "upcoming" };

/**
 * Tracking steps for an order (Jumia-style), filled in from its events.
 * Delivery: placed > confirmed > packed > out for delivery > delivered.
 * Pickup swaps the last two for ready for pickup > collected.
 */
export function timeline(order: Order): TimelineStep[] {
  const at = (status: string) => order.events.find((e) => e.status === status)?.created_at;
  const steps: { key: string; label: string }[] =
    order.delivery_method === "in_store"
      ? [{ key: "delivered", label: "Bought in store" }]
      : [
          { key: "placed", label: "Order placed" },
          { key: "confirmed", label: "Confirmed" },
          { key: "packed", label: "Packed" },
          ...(order.delivery_method === "pickup"
            ? [
                { key: "ready_for_pickup", label: "Ready for pickup" },
                { key: "delivered", label: "Collected" },
              ]
            : [
                { key: "out_for_delivery", label: "Out for delivery" },
                { key: "delivered", label: "Delivered" },
              ]),
        ];

  // Everything up to the order's current status is done, even if an older order has no event for a step.
  const reached = steps.findIndex((s) => s.key === (order.status === "pending" ? "placed" : order.status));
  return steps.map((step, i) => ({
    ...step,
    at: at(step.key) ?? (step.key === "placed" ? order.created_at : undefined),
    state: i < reached ? "done" : i === reached ? (order.status === "delivered" ? "done" : "current") : "upcoming",
  }));
}

/** Customers can cancel online until the order is packed, and only if it isn't paid yet (paid ones need a refund). */
export function canCancel(order: Order) {
  return (order.status === "pending" || order.status === "confirmed") && order.payment_status !== "paid";
}
