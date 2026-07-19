"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { clientFetch } from "@/lib/client-api";
import { formatPrice } from "@/lib/format";
import type { Order } from "@/lib/types";

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading } = useAuth();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold mb-1">Order #{order.id.slice(0, 8)}</h1>
      <p className="text-sm text-gray-500 mb-6 capitalize">
        Status: {order.status} · Placed {new Date(order.created_at).toLocaleString()}
      </p>

      <div className="border rounded-lg divide-y mb-6">
        {order.items.map((item) => (
          <div key={item.id} className="flex justify-between px-4 py-3 text-sm">
            <span>Qty {item.quantity}</span>
            <span>{formatPrice(item.unit_price_cents * item.quantity, order.currency)}</span>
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
