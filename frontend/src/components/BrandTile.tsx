import Link from "next/link";
import type { Brand } from "@/lib/types";

export function BrandTile({ brand }: { brand: Brand }) {
  return (
    <Link
      href={`/?brand=${brand.slug}`}
      className="flex items-center justify-center aspect-square rounded-lg border border-gray-200 text-center px-2 transition-all duration-200 hover:border-indigo-300 hover:bg-indigo-50 hover:-translate-y-0.5 hover:shadow-soft"
    >
      <span className="text-sm font-medium text-gray-700">{brand.name}</span>
    </Link>
  );
}
