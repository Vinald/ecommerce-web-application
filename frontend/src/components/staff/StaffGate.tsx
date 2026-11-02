"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

/**
 * Staff-only pages (dashboard, point of sale). Customers are sent home; staff
 * who haven't signed in with two-step login are told how. The API enforces
 * all of this too; this just shows the right screen.
 */
export function StaffGate({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (!user.is_staff) router.replace("/");
  }, [loading, user, router, pathname]);

  if (loading || !user?.is_staff) return null;
  if (user.staff_access === "granted") return <>{children}</>;

  const setup = user.staff_access === "setup_two_factor";
  return (
    <main className="mx-auto max-w-lg px-4 py-16 text-center animate-fade-in-up">
      <ShieldCheck className="mx-auto h-12 w-12 text-brand-600" aria-hidden />
      <h1 className="mt-4 text-2xl font-bold text-slate-900">
        {setup ? "Set up two-step login" : "Sign in with your code"}
      </h1>
      <p className="mt-2 text-slate-600">
        {setup
          ? "Staff tools need two-step login: after your password you'll also enter a code from an authenticator app. It takes a minute to set up."
          : "Your two-step login is on, but this sign-in didn't include a code. Sign in again to use staff tools."}
      </p>
      {setup ? (
        <Link
          href="/account/two-step"
          className="mt-6 inline-block rounded-lg bg-brand-600 px-6 py-3 font-semibold text-white hover:bg-brand-700"
        >
          Set it up
        </Link>
      ) : (
        <button
          type="button"
          onClick={() => {
            logout();
            router.replace(`/login?next=${encodeURIComponent(pathname)}`);
          }}
          className="mt-6 rounded-lg bg-brand-600 px-6 py-3 font-semibold text-white hover:bg-brand-700"
        >
          Sign in again
        </button>
      )}
    </main>
  );
}
