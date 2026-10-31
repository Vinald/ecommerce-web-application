"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, Banknote, Loader2, Package, RotateCcw, TrendingUp } from "lucide-react";
import { fetchSummary, type DashboardSummary } from "@/lib/dashboard";
import { formatPrice } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/orders";

function Stat({ label, value, hint, Icon }: { label: string; value: string; hint?: string; Icon: typeof Package }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="flex items-center gap-2 text-sm font-medium text-slate-500">
        <Icon className="h-4 w-4" aria-hidden /> {label}
      </p>
      <p className="mt-2 text-2xl font-extrabold text-slate-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function RevenueChart({ days }: { days: DashboardSummary["last_14_days"] }) {
  const max = Math.max(1, ...days.map((d) => d.revenue));
  return (
    <div className="flex h-40 items-end gap-1.5" role="img" aria-label="Revenue for the last 14 days">
      {days.map((d) => {
        const date = new Date(`${d.date}T00:00:00`);
        return (
          <div key={d.date} className="group relative flex h-full flex-1 flex-col justify-end">
            <div
              className="rounded-t bg-brand-500 transition-colors group-hover:bg-brand-700"
              style={{ height: `${Math.max(2, (d.revenue / max) * 100)}%` }}
            />
            <span className="mt-1 text-center text-[10px] text-slate-400">{date.getDate()}</span>
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-xs text-white group-hover:block">
              {date.toLocaleDateString("en-UG", { day: "numeric", month: "short" })}: {formatPrice(d.revenue, "UGX")} · {d.orders} order{d.orders === 1 ? "" : "s"}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetchSummary().then(setData).catch(() => setError(true));
  }, []);

  if (error) return <p className="text-sm text-red-600">Couldn&apos;t load the dashboard. Refresh to try again.</p>;
  if (!data) return <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-slate-400" aria-label="Loading" />;

  const open = Object.values(data.queue).reduce((a, b) => a + b, 0);
  const week = data.last_14_days.slice(-7).reduce((sum, d) => sum + d.revenue, 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Overview</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Sales today" value={formatPrice(data.today.revenue, "UGX")} hint={`${data.today.orders} order(s)`} Icon={TrendingUp} />
        <Stat label="Last 7 days" value={formatPrice(week, "UGX")} Icon={TrendingUp} />
        <Stat label="Open orders" value={String(open)} hint="Waiting on the shop" Icon={Package} />
        <Stat label="Awaiting payment" value={String(data.awaiting_payment)} hint="Cash, pickup and bank transfer" Icon={Banknote} />
      </div>
      {data.open_returns > 0 && (
        <Link href="/dashboard/returns" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 hover:bg-amber-100">
          <RotateCcw className="h-4 w-4" aria-hidden /> {data.open_returns} return request(s) need attention
        </Link>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 font-bold text-slate-900">Revenue, last 14 days</h2>
          <RevenueChart days={data.last_14_days} />
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 font-bold text-slate-900">Order queue</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {(Object.keys(data.queue) as (keyof DashboardSummary["queue"])[]).map((status) => (
              <li key={status}>
                <Link href={`/dashboard/orders?status=${status}`} className="flex justify-between py-2.5 hover:text-brand-700">
                  <span>{STATUS_LABELS[status]}</span>
                  <span className={`font-semibold ${data.queue[status] ? "text-slate-900" : "text-slate-400"}`}>{data.queue[status]}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/dashboard/orders?status=open" className="mt-3 inline-block text-sm font-semibold text-brand-600 hover:underline">
            Work the queue
          </Link>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 flex items-center gap-2 font-bold text-slate-900">
            <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden /> Low stock
          </h2>
          {data.low_stock.length === 0 ? (
            <p className="text-sm text-slate-500">Everything is well stocked.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {data.low_stock.map((v) => (
                <li key={v.sku} className="flex items-center justify-between gap-3 py-2.5">
                  <Link href={`/products/${v.slug}`} className="min-w-0 hover:text-brand-700">
                    <span className="line-clamp-1 font-medium">{v.product}</span>
                    <span className="text-xs text-slate-500">
                      {v.sku}
                      {Object.values(v.attributes).length > 0 && ` · ${Object.values(v.attributes).join(", ")}`}
                    </span>
                  </Link>
                  <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-semibold ${v.stock === 0 ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
                    {v.stock === 0 ? "Out of stock" : `${v.stock} left`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 font-bold text-slate-900">Best sellers, last 30 days</h2>
          {data.best_sellers.length === 0 ? (
            <p className="text-sm text-slate-500">No sales yet.</p>
          ) : (
            <ol className="divide-y divide-slate-100 text-sm">
              {data.best_sellers.map((b, i) => (
                <li key={b.slug} className="flex items-center gap-3 py-2.5">
                  <span className="w-5 text-slate-400">{i + 1}</span>
                  <Link href={`/products/${b.slug}`} className="line-clamp-1 flex-1 font-medium hover:text-brand-700">{b.product}</Link>
                  <span className="text-slate-600">{b.units} sold</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
