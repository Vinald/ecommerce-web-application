"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BarChart3, LayoutDashboard, Package, RotateCcw, ShoppingBasket, Store } from "lucide-react";
import { StaffGate } from "@/components/staff/StaffGate";

const NAV = [
  { href: "/dashboard", label: "Overview", Icon: LayoutDashboard },
  { href: "/dashboard/orders", label: "Orders", Icon: Package },
  { href: "/dashboard/returns", label: "Returns", Icon: RotateCcw },
  { href: "/dashboard/reports", label: "Reports", Icon: BarChart3 },
  { href: "/pos", label: "Point of sale", Icon: ShoppingBasket },
  { href: "/", label: "View store", Icon: Store },
];

/** Staff-only shell for /dashboard/*. */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <StaffGate>
      <DashboardShell>{children}</DashboardShell>
    </StaffGate>
  );
}

function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // The packing slip prints on its own, without the dashboard chrome.
  if (pathname.endsWith("/slip")) return <>{children}</>;

  const active = (href: string) => (href === "/dashboard" ? pathname === href : pathname.startsWith(href));

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 animate-fade-in-up sm:py-8">
      <nav aria-label="Dashboard" className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
        {NAV.map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            className={`flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              active(href) ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden /> {label}
          </Link>
        ))}
      </nav>
      {children}
    </main>
  );
}
