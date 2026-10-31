"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronRight, Package, Store, Truck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { clientFetch } from "@/lib/client-api";
import { formatPrice } from "@/lib/format";
import { STATUS_STYLES, statusLabel } from "@/lib/orders";
import { ProductImage } from "@/components/product/ProductImage";
import type { Order, Paginated } from "@/lib/types";

const METHOD_ICON = { delivery: Truck, pickup: Store, in_store: Store } as const;
const METHOD_LABEL = { delivery: "Home delivery", pickup: "Pickup station", in_store: "In store" } as const;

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
      <main className="mx-auto max-w-3xl px-4 py-20 text-center animate-fade-in-up">
        <span className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-brand-50">
          <Package className="h-9 w-9 text-brand-400" aria-hidden />
        </span>
        <h1 className="mb-2 text-2xl font-bold tracking-tight">No orders yet</h1>
        <p className="mb-6 text-slate-500">When you place an order, you can track it here.</p>
        <Link href="/shop" className="inline-flex rounded-lg bg-accent-500 px-6 py-3 font-semibold text-white hover:bg-accent-600">
          Start shopping
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 animate-fade-in-up">
      <h1 className="mb-6 text-2xl font-bold tracking-tight sm:text-3xl">My orders</h1>
      <ul className="space-y-3">
        {orders.map((order) => {
          const MethodIcon = METHOD_ICON[order.delivery_method] ?? Truck;
          const count = order.items.reduce((n, i) => n + i.quantity, 0);
          return (
            <li key={order.id}>
              <Link
                href={`/orders/${order.id}`}
                className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-soft sm:p-5"
              >
                <div className="flex shrink-0 -space-x-3">
                  {order.items.slice(0, 3).map((item) => (
                    <ProductImage
                      key={item.id}
                      imageUrl={item.product.image}
                      alt=""
                      sizes="56px"
                      unoptimized
                      className="h-14 w-14 rounded-xl border-2 border-white shadow-sm"
                    />
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-900">Order #{order.id.slice(0, 8)}</p>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${STATUS_STYLES[order.status]}`}>
                      {statusLabel(order)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm text-slate-600">
                    {order.items[0]?.product.name}
                    {order.items.length > 1 && ` + ${order.items.length - 1} more`}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                    <MethodIcon className="h-3.5 w-3.5" aria-hidden />
                    {METHOD_LABEL[order.delivery_method]} ·{" "}
                    {new Date(order.created_at).toLocaleDateString("en-UG", { day: "numeric", month: "short", year: "numeric" })} ·{" "}
                    {count} item{count === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="hidden shrink-0 text-right sm:block">
                  <p className="font-bold text-slate-900">{formatPrice(order.total_cents, order.currency)}</p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-300" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
