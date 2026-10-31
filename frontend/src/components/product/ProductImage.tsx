import Image from "next/image";
import {
  Cable,
  CircuitBoard,
  CookingPot,
  Cpu,
  Dumbbell,
  Laptop,
  Radar,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Tv,
  type LucideIcon,
} from "lucide-react";

// Icons for known category slugs; anything else gets a generic shopping bag.
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  "phones-tablets": Smartphone,
  computing: Laptop,
  electronics: Tv,
  fashion: Shirt,
  "home-kitchen": CookingPot,
  "health-beauty": Sparkles,
  supermarket: ShoppingBasket,
  "sports-fitness": Dumbbell,
  "development-boards": Cpu,
  "sensors-modules": Radar,
  "communication-modules": CircuitBoard,
  "components-tools": Cable,
};

// Soft tints so placeholders sit quietly next to real photos. Picked by slug
// hash, so a given category always gets the same tint, including new ones.
const TINTS = [
  { bg: "from-brand-50 to-brand-100", fg: "text-brand-300" },
  { bg: "from-emerald-50 to-emerald-100", fg: "text-emerald-300" },
  { bg: "from-sky-50 to-sky-100", fg: "text-sky-300" },
  { bg: "from-amber-50 to-amber-100", fg: "text-amber-300" },
  { bg: "from-rose-50 to-rose-100", fg: "text-rose-300" },
  { bg: "from-violet-50 to-violet-100", fg: "text-violet-300" },
];

function tintFor(slug: string) {
  let hash = 0;
  for (const ch of slug) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

export function ProductImage({
  categorySlug,
  imageUrl,
  alt,
  className,
  sizes = "(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw",
  priority,
  fit = "contain",
  unoptimized,
}: {
  categorySlug?: string | null;
  imageUrl?: string | null;
  alt?: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** "cover" fills the frame (listing cards); "contain" shows the whole product. */
  fit?: "cover" | "contain";
  /**
   * Load straight from the media host, skipping Next's optimizer. Needed for
   * URLs fetched in the browser (browser-facing host), which the optimizer
   * running server-side may not be able to reach, e.g. inside Docker.
   */
  unoptimized?: boolean;
}) {
  if (imageUrl) {
    return (
      <div className={`relative overflow-hidden bg-white ${className ?? ""}`}>
        <Image src={imageUrl} alt={alt ?? ""} fill sizes={sizes} priority={priority} unoptimized={unoptimized} className={fit === "cover" ? "object-cover" : "object-contain p-3"} />
      </div>
    );
  }

  const slug = categorySlug ?? "";
  const Icon = CATEGORY_ICONS[slug] ?? ShoppingBag;
  const { bg, fg } = tintFor(slug);

  return (
    <div className={`flex items-center justify-center bg-gradient-to-br ${bg} ${className ?? ""}`}>
      <Icon strokeWidth={1.25} className={`h-2/5 w-2/5 ${fg}`} aria-hidden />
    </div>
  );
}
