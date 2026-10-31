import type { FlashSale } from "@/lib/types";

/** "% sold" progress bar for a flash sale. */
export function SoldBar({ sale, className = "" }: { sale: FlashSale; className?: string }) {
  const pct = sale.quantity ? Math.min(100, Math.round((sale.sold / sale.quantity) * 100)) : 0;
  const left = Math.max(0, sale.quantity - sale.sold);
  return (
    <div className={className}>
      <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-600">
        <span>{pct}% sold</span>
        <span className={left <= 5 ? "font-semibold text-accent-600" : ""}>{left} left</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-accent-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Sold so far">
        <div className="h-full rounded-full bg-gradient-to-r from-accent-400 to-accent-600" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
