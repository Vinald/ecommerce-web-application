import Image from "next/image";
import { Cable, CircuitBoard, Cpu, Package, Radar, type LucideIcon } from "lucide-react";

// Placeholder for products without an uploaded photo: a soft tinted panel
// rather than a saturated block, so it sits quietly next to real photos.
const CATEGORY_STYLES: Record<string, { bg: string; fg: string; Icon: LucideIcon }> = {
  "development-boards": { bg: "from-brand-50 to-brand-100", fg: "text-brand-400", Icon: Cpu },
  "sensors-modules": { bg: "from-emerald-50 to-emerald-100", fg: "text-emerald-400", Icon: Radar },
  "communication-modules": { bg: "from-sky-50 to-sky-100", fg: "text-sky-400", Icon: CircuitBoard },
  "components-tools": { bg: "from-amber-50 to-amber-100", fg: "text-amber-400", Icon: Cable },
};

const FALLBACK = { bg: "from-slate-50 to-slate-100", fg: "text-slate-300", Icon: Package };

export function ProductImage({
  categorySlug,
  imageUrl,
  alt,
  className,
  sizes = "(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw",
  priority,
}: {
  categorySlug?: string | null;
  imageUrl?: string | null;
  alt?: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  if (imageUrl) {
    return (
      <div className={`relative overflow-hidden bg-white ${className ?? ""}`}>
        <Image src={imageUrl} alt={alt ?? ""} fill sizes={sizes} priority={priority} className="object-contain p-3" />
      </div>
    );
  }

  const { bg, fg, Icon } = CATEGORY_STYLES[categorySlug ?? ""] ?? FALLBACK;

  return (
    <div className={`flex items-center justify-center bg-gradient-to-br ${bg} ${className ?? ""}`}>
      <Icon strokeWidth={1.25} className={`w-2/5 h-2/5 ${fg}`} aria-hidden />
    </div>
  );
}
