import { formatPrice } from "@/lib/format";

/** Daily revenue bars with a hover tooltip. Labels every day for short ranges, fewer for long ones. */
export function RevenueChart({ days }: { days: { date: string; orders: number; revenue: number }[] }) {
  const labelEvery = Math.ceil(days.length / 16);
  const max = Math.max(1, ...days.map((d) => d.revenue));
  return (
    <div className={`flex h-40 items-end ${days.length > 45 ? "gap-px" : "gap-1.5"}`} role="img" aria-label={`Revenue for ${days.length} days`}>
      {days.map((d, i) => {
        const date = new Date(`${d.date}T00:00:00`);
        return (
          <div key={d.date} className="group relative flex h-full flex-1 flex-col justify-end">
            <div
              className="rounded-t bg-brand-500 transition-colors group-hover:bg-brand-700"
              style={{ height: `${Math.max(2, (d.revenue / max) * 100)}%` }}
            />
            <span className="mt-1 h-3 text-center text-[10px] text-slate-500">{i % labelEvery === 0 ? date.getDate() : ""}</span>
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-xs text-white group-hover:block">
              {date.toLocaleDateString("en-UG", { day: "numeric", month: "short" })}: {formatPrice(d.revenue, "UGX")} · {d.orders} order{d.orders === 1 ? "" : "s"}
            </span>
          </div>
        );
      })}
    </div>
  );
}
