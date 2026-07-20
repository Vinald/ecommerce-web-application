"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { clientFetch } from "@/lib/client-api";
import { formatPrice } from "@/lib/format";
import type { Order } from "@/lib/types";

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  paid: "bg-green-100 text-green-700",
  fulfilled: "bg-indigo-100 text-indigo-700",
  cancelled: "bg-red-100 text-red-700",
  refunded: "bg-gray-100 text-gray-700",
};

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=/orders/${id}`);
  }, [loading, user, id, router]);

  useEffect(() => {
    if (!user) return;
    clientFetch<Order>(`/orders/${id}/`)
      .then(setOrder)
      .catch(() => setError("Order not found."));
  }, [user, id]);

  if (loading || !user) return null;
  if (error) {
    return <main className="mx-auto max-w-2xl px-4 py-16 text-center text-gray-500">{error}</main>;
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
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : "Could not cancel order.");
    } finally {
      setCancelling(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 animate-fade-in-up">
      <h1 className="text-3xl font-bold tracking-tight mb-2">Order #{order.id.slice(0, 8)}</h1>
      <div className="flex items-center gap-2 mb-6 text-sm text-gray-500">
        <span
          className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full capitalize ${
            STATUS_STYLES[order.status] ?? "bg-gray-100 text-gray-700"
          }`}
        >
          {order.status}
        </span>
        <span>Placed {new Date(order.created_at).toLocaleString()}</span>
      </div>

      {order.status === "pending" && (
        <div className="mb-6">
          {confirmingCancel ? (
            <div className="flex items-center gap-3 text-sm animate-fade-in">
              <span>Cancel this order?</span>
              <button
                onClick={handleCancel}
                disabled={cancelling}
                className="text-red-600 underline disabled:opacity-50 hover:text-red-700 transition-colors"
              >
                {cancelling ? "Cancelling..." : "Yes, cancel"}
              </button>
              <button
                onClick={() => setConfirmingCancel(false)}
                className="text-gray-500 underline hover:text-gray-700 transition-colors"
              >
                No
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmingCancel(true)}
              className="text-sm text-red-600 underline hover:text-red-700 transition-colors"
            >
              Cancel order
            </button>
          )}
          {cancelError && <p className="text-sm text-red-600 mt-1">{cancelError}</p>}
        </div>
      )}

      <div className="border rounded-lg divide-y mb-6">
        {order.items.map((item) => (
          <div key={item.id} className="flex justify-between px-4 py-3 text-sm">
            <span>Qty {item.quantity}</span>
            <span>{formatPrice(item.unit_price * item.quantity, order.currency)}</span>
          </div>
        ))}
      </div>

      <div className="flex justify-between font-semibold mb-6">
        <span>Total</span>
        <span>{formatPrice(order.total_cents, order.currency)}</span>
      </div>

      <div>
        <p className="font-medium mb-1">Shipping address</p>
        <p className="text-sm text-gray-600">
          {order.shipping_address.line1}
          {order.shipping_address.line2 ? `, ${order.shipping_address.line2}` : ""}, {order.shipping_address.city},{" "}
          {order.shipping_address.country}
        </p>
      </div>
    </main>
  );
}
