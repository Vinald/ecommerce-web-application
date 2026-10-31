import type { ReactNode } from "react";
import { BrandLogo } from "@/components/layout/BrandLogo";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen flex">
      <div className="hidden md:flex md:w-5/12 relative overflow-hidden bg-gradient-to-br from-brand-600 via-brand-600 to-sky-500 items-center justify-center p-12">
        <div className="absolute -top-16 -right-16 w-72 h-72 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -left-12 w-80 h-80 bg-white/10 rounded-full blur-3xl" />
        <div className="relative z-10 text-white max-w-sm animate-fade-in-up">
          <BrandLogo tone="light" className="h-24 mb-8" />
          <p className="text-brand-100 leading-relaxed">
            Phones, electronics, fashion, and everyday essentials, delivered anywhere in Uganda.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-sm animate-fade-in-up">{children}</div>
      </div>
    </main>
  );
}
