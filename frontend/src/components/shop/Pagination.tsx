import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { shopHref, type ShopParams } from "@/lib/shop";

export function Pagination({ params, page, totalPages }: { params: ShopParams; page: number; totalPages: number }) {
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1
  );
  const href = (p: number) => shopHref(params, { page: p > 1 ? String(p) : undefined });
  const navClass = "flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm hover:bg-slate-50";

  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-1.5">
      {page > 1 && (
        <Link href={href(page - 1)} className={navClass}>
          <ChevronLeft className="h-4 w-4" aria-hidden /> Prev
        </Link>
      )}
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-1.5">
          {i > 0 && p - pages[i - 1] > 1 && <span className="px-1 text-slate-400">…</span>}
          <Link
            href={href(p)}
            aria-current={p === page ? "page" : undefined}
            className={`flex h-9 min-w-[2.25rem] items-center justify-center rounded-lg px-3 text-sm ${
              p === page ? "bg-brand-600 font-semibold text-white" : "border border-slate-300 bg-white hover:bg-slate-50"
            }`}
          >
            {p}
          </Link>
        </span>
      ))}
      {page < totalPages && (
        <Link href={href(page + 1)} className={navClass}>
          Next <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
    </nav>
  );
}
