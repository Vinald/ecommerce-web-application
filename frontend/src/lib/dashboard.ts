import { clientFetch } from "./client-api";
import type { DeliveryMethod, Order, OrderStatus, Paginated, PaymentMethod, PaymentStatus } from "./types";

export type DashboardSummary = {
  today: { orders: number; revenue: number };
  queue: Record<"pending" | "confirmed" | "packed" | "out_for_delivery" | "ready_for_pickup", number>;
  awaiting_payment: number;
  last_14_days: { date: string; orders: number; revenue: number }[];
  low_stock: { sku: string; product: string; slug: string; attributes: Record<string, string>; stock: number }[];
  best_sellers: { product: string; slug: string; units: number }[];
};

export type Customer = { email: string; name: string };

export type StaffOrderRow = {
  id: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod | null;
  delivery_method: DeliveryMethod;
  channel: "online" | "pos";
  customer: Customer;
  contact_phone: string;
  item_count: number | null;
  total_cents: number;
  currency: string;
  next_statuses: OrderStatus[];
  created_at: string;
};

export type StaffOrder = Order & { customer: Customer; channel: "online" | "pos"; next_statuses: OrderStatus[] };

export const fetchSummary = () => clientFetch<DashboardSummary>("/dashboard/summary/");

export function fetchStaffOrders(params: { status?: string; q?: string; page?: number }) {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.q) qs.set("q", params.q);
  if (params.page && params.page > 1) qs.set("page", String(params.page));
  return clientFetch<Paginated<StaffOrderRow>>(`/dashboard/orders/?${qs}`);
}

export const fetchStaffOrder = (id: string) => clientFetch<StaffOrder>(`/dashboard/orders/${id}/`);

export const moveOrder = (id: string, status: OrderStatus, note = "") =>
  clientFetch<Order>(`/orders/${id}/status/`, { method: "POST", body: JSON.stringify({ status, note }) });

export const markOrderPaid = (id: string, note = "") =>
  clientFetch<StaffOrder>(`/dashboard/orders/${id}/mark-paid/`, { method: "POST", body: JSON.stringify({ note }) });

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  card: "Card",
  mobile_money: "Mobile money",
  cash_on_delivery: "Cash on delivery",
  pay_at_pickup: "Pay at pickup",
  bank_transfer: "Bank transfer",
  cash: "Cash (in store)",
};

/** Button text for moving an order to `status`. */
export const ACTION_LABELS: Record<OrderStatus, string> = {
  pending: "Back to pending",
  confirmed: "Confirm",
  packed: "Mark packed",
  out_for_delivery: "Send out for delivery",
  ready_for_pickup: "Ready for pickup",
  delivered: "Mark delivered",
  cancelled: "Cancel order",
};

export const shortId = (id: string) => `#${id.slice(0, 8)}`;
