import type { ReactNode } from "react";
import { BUSINESS_SHORT_NAME } from "@/lib/constants";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen flex">
      <div className="hidden md:flex md:w-5/12 relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-sky-500 items-center justify-center p-12">
        <div className="absolute -top-16 -right-16 w-72 h-72 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -left-12 w-80 h-80 bg-white/10 rounded-full blur-3xl" />
        <div className="relative z-10 text-white max-w-sm animate-fade-in-up">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-10 h-10 mb-6 text-white/90"
          >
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
          </svg>
          <p className="text-3xl font-bold tracking-tight mb-4">{BUSINESS_SHORT_NAME}</p>
          <p className="text-indigo-100 leading-relaxed">
            Development boards, sensors, and embedded electronics — delivered anywhere in Uganda.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-sm animate-fade-in-up">{children}</div>
      </div>
    </main>
  );
}
