"use client";

import { useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { RevenueChart } from "@/components/dashboard/RevenueChart";
import { apiErrorMessage, downloadFile } from "@/lib/client-api";
import { PAYMENT_METHOD_LABELS, fetchSalesReport, type SalesReport } from "@/lib/dashboard";
import { formatPrice } from "@/lib/format";

/** Local YYYY-MM-DD (toISOString would shift to UTC). */
function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return iso(d);
}

const PRESETS = [
  { label: "7 days", from: () => daysAgo(6) },
  { label: "30 days", from: () => daysAgo(29) },
  { label: "90 days", from: () => daysAgo(89) },
  { label: "This month", from: () => iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1)) },
];

const ugx = (n: number) => formatPrice(n, "UGX");

function Breakdown({ title, rows }: { title: string; rows: { label: string; detail: string; revenue: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.revenue));
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="mb-3 font-bold text-slate-900">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-500">No sales in this period.</p>
      ) : (
        <ul className="space-y-3 text-sm">
          {rows.map((r) => (
            <li key={r.label}>
              <div className="flex justify-between gap-3">
                <span className="font-medium text-slate-800">{r.label}</span>
                <span className="shrink-0 font-semibold">{ugx(r.revenue)}</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <span className="block h-full rounded-full bg-brand-500" style={{ width: `${(r.revenue / max) * 100}%` }} />
                </span>
                <span className="w-24 shrink-0 text-right text-xs text-slate-500">{r.detail}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function ReportsPage() {
  const { showToast } = useToast();
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(iso(new Date()));
  const [report, setReport] = useState<SalesReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    // Changing From then To fires two requests; drop the older one if it lands last.
    let stale = false;
    setError(null);
    fetchSalesReport(from, to)
      .then((r) => !stale && setReport(r))
      .catch((err) => !stale && setError(apiErrorMessage(err) ?? "Couldn't load the report."));
    return () => {
      stale = true;
    };
  }, [from, to]);

  async function download() {
    setDownloading(true);
    try {
      await downloadFile(`/dashboard/reports/orders.csv?from=${from}&to=${to}`, `orders-${from}-to-${to}.csv`);
    } catch {
      showToast("Couldn't download the CSV. Please try again.", "error");
    } finally {
      setDownloading(false);
    }
  }

  const t = report?.totals;
  const input = "rounded-lg border border-slate-300 px-3 py-2 text-sm";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
        <button
          type="button"
          onClick={download}
          disabled={downloading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
        >
          {downloading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
          Download orders (CSV)
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => { setFrom(p.from()); setTo(iso(new Date())); }}
            className={`rounded-lg px-3 py-2 text-sm font-medium ${from === p.from() && to === iso(new Date()) ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}
          >
            {p.label}
          </button>
        ))}
        <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
        <label className="flex items-center gap-2 text-sm text-slate-600">
          From <input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} className={input} />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          To <input type="date" value={to} min={from} max={iso(new Date())} onChange={(e) => e.target.value && setTo(e.target.value)} className={input} />
        </label>
      </div>

      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      {!report || !t ? (
        !error && <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-slate-500" aria-label="Loading" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Revenue", value: ugx(t.revenue), hint: `${t.orders} orders` },
              { label: "Average order", value: ugx(t.average_order), hint: `${t.units} items sold` },
              { label: "Discounts given", value: ugx(t.discounts), hint: `Delivery fees ${ugx(t.delivery_fees)}` },
              { label: "Refunds", value: ugx(t.refunds), hint: `${t.cancelled} cancelled order(s)` },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-sm font-medium text-slate-500">{s.label}</p>
                <p className="mt-2 text-2xl font-extrabold text-slate-900">{s.value}</p>
                <p className="mt-1 text-xs text-slate-500">{s.hint}</p>
              </div>
            ))}
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 font-bold text-slate-900">Revenue by day</h2>
            <RevenueChart days={report.by_day} />
          </section>

          <div className="grid gap-6 lg:grid-cols-3">
            <Breakdown
              title="By category"
              rows={report.by_category.map((c) => ({ label: c.category, detail: `${c.units} sold`, revenue: c.revenue }))}
            />
            <Breakdown
              title="By payment method"
              rows={report.by_payment_method.map((p) => ({
                label: p.method === "none" ? "Not started" : PAYMENT_METHOD_LABELS[p.method],
                detail: `${p.orders} orders`,
                revenue: p.revenue,
              }))}
            />
            <Breakdown
              title="Online vs in store"
              rows={report.by_channel.map((c) => ({ label: c.channel === "pos" ? "In store (POS)" : "Online", detail: `${c.orders} orders`, revenue: c.revenue }))}
            />
          </div>
          <p className="text-xs text-slate-500">
            Revenue counts orders placed in the period, excluding cancelled ones. Category revenue is item value before delivery and vouchers.
          </p>
        </>
      )}
    </div>
  );
}
