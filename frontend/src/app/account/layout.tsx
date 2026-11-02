"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { ChevronRight, Heart, KeyRound, LogOut, MapPin, Package, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";

const SECTIONS = [
  {
    items: [
      { href: "/account", label: "Personal details", Icon: UserRound },
      { href: "/account/saved", label: "Saved items", Icon: Heart },
      { href: "/account/addresses", label: "Delivery addresses", Icon: MapPin },
      { href: "/orders", label: "My orders", Icon: Package },
    ],
  },
  {
    items: [
      { href: "/account/password", label: "Change password", Icon: KeyRound },
      { href: "/account/two-step", label: "Two-step login", Icon: ShieldCheck },
      { href: "/account/delete", label: "Delete my account", Icon: Trash2 },
    ],
  },
];

/** Settings shell for /account/*: sign-in gate plus a Jiji-style settings menu. */
export default function AccountLayout({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const { clear: clearCart } = useCart();
  const router = useRouter();
  const pathname = usePathname();
  // Signed out from here (log out / delete account): go home, not to the login page.
  const wasSignedIn = useRef(false);
  if (user) wasSignedIn.current = true;

  useEffect(() => {
    if (!loading && !user) {
      router.replace(wasSignedIn.current ? "/" : `/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, user, router, pathname]);

  if (loading || !user) return null;

  function handleLogout() {
    logout();
    clearCart();
    router.push("/");
  }

  const row = "flex items-center gap-3 px-5 py-4 text-[15px] transition-colors";

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 animate-fade-in-up sm:py-8">
      <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="overflow-hidden rounded-2xl border border-slate-200 bg-white lg:sticky lg:top-36">
          <p className="border-b border-slate-100 bg-slate-50 px-5 py-4 text-base font-bold text-slate-900">Settings</p>
          <nav aria-label="Account settings">
            {SECTIONS.map((section, i) => (
              <ul key={i} className={i > 0 ? "border-t-8 border-slate-50" : ""}>
                {section.items.map(({ href, label, Icon }) => {
                  const active = pathname === href;
                  return (
                    <li key={href} className="border-b border-slate-100 last:border-b-0">
                      <Link
                        href={href}
                        aria-current={active ? "page" : undefined}
                        className={`${row} ${active ? "font-semibold text-brand-700" : "text-slate-700 hover:bg-slate-50"}`}
                      >
                        <Icon className={`h-5 w-5 ${active ? "text-brand-600" : "text-slate-500"}`} aria-hidden />
                        <span className="flex-1">{label}</span>
                        <ChevronRight className="h-4 w-4 text-slate-300" aria-hidden />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ))}
            <div className="border-t-8 border-slate-50">
              <button type="button" onClick={handleLogout} className={`${row} w-full text-left text-red-600 hover:bg-red-50`}>
                <LogOut className="h-5 w-5" aria-hidden />
                Log out
              </button>
            </div>
          </nav>
        </aside>

        <div className="min-w-0">{children}</div>
      </div>
    </main>
  );
}
