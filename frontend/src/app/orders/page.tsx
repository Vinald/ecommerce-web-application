"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { clientFetch } from "@/lib/client-api";
import { formatPrice } from "@/lib/format";
import type { Order, Paginated } from "@/lib/types";

export default function OrdersPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[] | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login?next=/orders");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    clientFetch<Paginated<Order>>("/orders/").then((data) => setOrders(data.results));
  }, [user]);

  if (loading || !user || orders === null) return null;

  if (orders.length === 0) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold mb-4">No orders yet</h1>
        <Link href="/" className="underline">
          Start shopping
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-semibold mb-6">Your orders</h1>
      <ul className="divide-y">
        {orders.map((order) => (
          <li key={order.id}>
            <Link href={`/orders/${order.id}`} className="flex items-center justify-between py-4">
              <div>
                <p className="font-medium">Order #{order.id.slice(0, 8)}</p>
                <p className="text-sm text-gray-500">{new Date(order.created_at).toLocaleDateString()}</p>
              </div>
              <div className="text-right">
                <p className="font-medium">{formatPrice(order.total_cents, order.currency)}</p>
                <p className="text-sm text-gray-500 capitalize">{order.status}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
