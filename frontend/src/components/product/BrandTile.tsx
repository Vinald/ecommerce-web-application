import Link from "next/link";
import type { Brand } from "@/lib/types";

export function BrandTile({ brand }: { brand: Brand }) {
  return (
    <Link
      href={`/shop?brand=${brand.slug}`}
      className="flex h-20 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-soft"
    >
      <span className="text-base font-bold tracking-tight text-slate-700">{brand.name}</span>
    </Link>
  );
}
