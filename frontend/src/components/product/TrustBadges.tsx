import { BadgeCheck, RotateCcw, ShieldCheck, Truck, type LucideIcon } from "lucide-react";

const BADGES: { title: string; detail: string; Icon: LucideIcon; tint: string }[] = [
  { title: "Fast delivery", detail: "Across Uganda", Icon: Truck, tint: "bg-sky-50 text-sky-600" },
  { title: "Secure payment", detail: "Encrypted card checkout", Icon: ShieldCheck, tint: "bg-emerald-50 text-emerald-700" },
  { title: "7-day returns", detail: "On unused items", Icon: RotateCcw, tint: "bg-amber-50 text-amber-600" },
  { title: "Genuine products", detail: "Quality-checked stock", Icon: BadgeCheck, tint: "bg-brand-50 text-brand-600" },
];

export function TrustBadges({ className = "" }: { className?: string }) {
  return (
    <div className={`grid grid-cols-2 gap-3 lg:grid-cols-4 ${className}`}>
      {BADGES.map(({ title, detail, Icon, tint }) => (
        <div key={title} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tint}`}>
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-800">{title}</p>
            <p className="truncate text-xs text-slate-500">{detail}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
