"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { clientFetch } from "@/lib/client-api";
import { formatPrice } from "@/lib/format";
import type { Order, Paginated } from "@/lib/types";

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  paid: "bg-green-100 text-green-700",
  fulfilled: "bg-indigo-100 text-indigo-700",
  cancelled: "bg-red-100 text-red-700",
  refunded: "bg-gray-100 text-gray-700",
};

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
      <main className="mx-auto max-w-3xl px-4 py-16 text-center animate-fade-in-up">
        <h1 className="text-2xl font-bold tracking-tight mb-4">No orders yet</h1>
        <Link href="/" className="text-indigo-600 hover:text-indigo-700 underline transition-colors">
          Start shopping
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 animate-fade-in-up">
      <h1 className="text-3xl font-bold tracking-tight mb-6">Your orders</h1>
      <ul className="divide-y">
        {orders.map((order) => (
          <li key={order.id}>
            <Link
              href={`/orders/${order.id}`}
              className="flex items-center justify-between py-4 px-2 -mx-2 rounded-lg transition-colors hover:bg-gray-50"
            >
              <div>
                <p className="font-medium">Order #{order.id.slice(0, 8)}</p>
                <p className="text-sm text-gray-500">{new Date(order.created_at).toLocaleDateString()}</p>
              </div>
              <div className="text-right">
                <p className="font-medium">{formatPrice(order.total_cents, order.currency)}</p>
                <span
                  className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full capitalize mt-1 ${
                    STATUS_STYLES[order.status] ?? "bg-gray-100 text-gray-700"
                  }`}
                >
                  {order.status}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
