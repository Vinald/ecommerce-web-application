import Image from "next/image";
import type { ReactNode } from "react";

const CATEGORY_STYLES: Record<string, { bg: string; icon: ReactNode }> = {
  "development-boards": {
    bg: "bg-indigo-500",
    icon: (
      <>
        <rect x="6" y="6" width="12" height="12" rx="1.5" />
        <circle cx="12" cy="12" r="2.5" />
        <line x1="9" y1="2" x2="9" y2="6" />
        <line x1="15" y1="2" x2="15" y2="6" />
        <line x1="9" y1="18" x2="9" y2="22" />
        <line x1="15" y1="18" x2="15" y2="22" />
        <line x1="2" y1="9" x2="6" y2="9" />
        <line x1="2" y1="15" x2="6" y2="15" />
        <line x1="18" y1="9" x2="22" y2="9" />
        <line x1="18" y1="15" x2="22" y2="15" />
      </>
    ),
  },
  "sensors-modules": {
    bg: "bg-emerald-500",
    icon: (
      <>
        <circle cx="12" cy="16" r="1.5" fill="currentColor" stroke="none" />
        <path d="M8.5 12.5a5 5 0 0 1 7 0" />
        <path d="M5.5 9.5a9 9 0 0 1 13 0" />
      </>
    ),
  },
  "communication-modules": {
    bg: "bg-sky-500",
    icon: (
      <>
        <rect x="4" y="14" width="3" height="6" rx="0.5" fill="currentColor" stroke="none" />
        <rect x="10.5" y="10" width="3" height="10" rx="0.5" fill="currentColor" stroke="none" />
        <rect x="17" y="5" width="3" height="15" rx="0.5" fill="currentColor" stroke="none" />
      </>
    ),
  },
  "components-tools": {
    bg: "bg-orange-500",
    icon: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
      </>
    ),
  },
};

const FALLBACK = { bg: "bg-gray-400", icon: <rect x="5" y="5" width="14" height="14" rx="1.5" /> };

export function ProductImage({
  categorySlug,
  imageUrl,
  alt,
  className,
}: {
  categorySlug?: string | null;
  imageUrl?: string | null;
  alt?: string;
  className?: string;
}) {
  if (imageUrl) {
    return (
      <div className={`relative rounded-lg overflow-hidden ${className ?? ""}`}>
        <Image src={imageUrl} alt={alt ?? ""} fill sizes="(min-width: 640px) 25vw, 50vw" className="object-cover" />
      </div>
    );
  }

  const style = CATEGORY_STYLES[categorySlug ?? ""] ?? FALLBACK;

  return (
    <div className={`flex items-center justify-center rounded-lg ${style.bg} ${className ?? ""}`}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-1/2 h-1/2 text-white"
      >
        {style.icon}
      </svg>
    </div>
  );
}
