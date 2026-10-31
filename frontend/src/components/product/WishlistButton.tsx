"use client";

import { Heart } from "lucide-react";
import { useWishlist } from "@/context/WishlistContext";
import { useToast } from "@/context/ToastContext";

/** Heart toggle for saving a product. `icon` floats on cards; `button` is a labelled button for the product page. */
export function WishlistButton({ productId, variant = "icon" }: { productId: string; variant?: "icon" | "button" }) {
  const { has, toggle } = useWishlist();
  const { showToast } = useToast();
  const saved = has(productId);

  async function onClick(e: React.MouseEvent) {
    e.preventDefault(); // cards wrap images in links
    e.stopPropagation();
    const nowSaved = await toggle(productId);
    showToast(nowSaved ? "Saved for later" : "Removed from saved items");
  }

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors ${
          saved ? "border-rose-200 bg-rose-50 text-rose-600" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
        }`}
      >
        <Heart className={`h-4 w-4 ${saved ? "fill-current" : ""}`} aria-hidden />
        {saved ? "Saved" : "Save for later"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved items" : "Save for later"}
      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-600 shadow-sm backdrop-blur transition hover:scale-110 hover:text-rose-500"
    >
      <Heart className={`h-[18px] w-[18px] ${saved ? "fill-rose-500 text-rose-500" : ""}`} aria-hidden />
    </button>
  );
}
