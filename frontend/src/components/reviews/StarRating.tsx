import { Star } from "lucide-react";

/** Read-only stars with partial fill (e.g. 4.3 -> four full stars and a third). */
export function StarRating({ value, size = "sm", className = "" }: { value: number; size?: "xs" | "sm" | "lg"; className?: string }) {
  const px = size === "lg" ? "h-6 w-6" : size === "sm" ? "h-4 w-4" : "h-3.5 w-3.5";
  return (
    <span className={`relative inline-flex ${className}`} role="img" aria-label={`Rated ${value.toFixed(1)} out of 5`}>
      <span className="flex text-slate-200" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} className={`${px} fill-current`} />
        ))}
      </span>
      <span className="absolute inset-0 flex overflow-hidden text-amber-400" style={{ width: `${(value / 5) * 100}%` }} aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} className={`${px} shrink-0 fill-current`} />
        ))}
      </span>
    </span>
  );
}
