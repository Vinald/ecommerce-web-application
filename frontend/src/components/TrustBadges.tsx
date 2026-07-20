import type { ReactNode } from "react";

const BADGES: { label: string; icon: ReactNode; color: string }[] = [
  {
    label: "Fast delivery",
    color: "text-sky-600",
    icon: (
      <>
        <path d="M3 7h10v9H3z" />
        <path d="M13 10h4l3 3v3h-7v-6z" />
        <circle cx="7" cy="18" r="1.5" />
        <circle cx="17" cy="18" r="1.5" />
      </>
    ),
  },
  {
    label: "Secure payment",
    color: "text-emerald-600",
    icon: (
      <>
        <path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" />
        <path d="M9 12l2 2 4-4" />
      </>
    ),
  },
  {
    label: "7-day returns",
    color: "text-amber-500",
    icon: (
      <>
        <path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3" />
        <path d="M18 3v4h-4M6 21v-4h4" />
      </>
    ),
  },
  {
    label: "Genuine parts",
    color: "text-purple-600",
    icon: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M9 12l2 2 4-4" />
      </>
    ),
  },
];

export function TrustBadges() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6 border-y">
      {BADGES.map((badge) => (
        <div key={badge.label} className="flex items-center gap-2 group">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`w-6 h-6 flex-shrink-0 transition-transform duration-200 group-hover:scale-110 ${badge.color}`}
          >
            {badge.icon}
          </svg>
          <span className="text-sm text-gray-600">{badge.label}</span>
        </div>
      ))}
    </div>
  );
}
