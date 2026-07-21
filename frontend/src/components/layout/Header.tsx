"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { BUSINESS_SHORT_NAME } from "@/lib/constants";

export function Header() {
  const { user, loading, logout } = useAuth();
  const { itemCount, clear: clearCart } = useCart();
  const router = useRouter();
  const [q, setQ] = useState("");

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    router.push(q ? `/?q=${encodeURIComponent(q)}` : "/");
  }

  function handleLogout() {
    logout();
    clearCart();
  }

  return (
    <header className="print:hidden sticky top-0 z-20 bg-white/80 backdrop-blur-md border-b shadow-sm">
      <div className="mx-auto max-w-6xl px-4 py-4 flex items-center gap-6">
        <Link
          href="/"
          className="text-lg font-semibold text-indigo-600 transition-colors hover:text-indigo-700"
        >
          {BUSINESS_SHORT_NAME}
        </Link>

        <form onSubmit={handleSearch} className="flex-1">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search products..."
            className="w-full max-w-md border rounded-lg px-3 py-1.5 text-sm transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </form>

        <nav className="flex items-center gap-4 text-sm">
          <Link href="/cart" className="relative transition-colors hover:text-indigo-600">
            Cart
            {itemCount > 0 && (
              <span className="ml-1 text-xs bg-indigo-600 text-white rounded-full px-1.5 animate-scale-in inline-block">
                {itemCount}
              </span>
            )}
          </Link>

          {!loading &&
            (user ? (
              <>
                <Link href="/orders" className="transition-colors hover:text-indigo-600">
                  Orders
                </Link>
                {user.is_staff && (
                  <Link href="/pos" className="transition-colors hover:text-indigo-600">
                    POS
                  </Link>
                )}
                <Link href="/account" className="transition-colors hover:text-indigo-600">
                  {user.email}
                </Link>
                <button
                  onClick={handleLogout}
                  className="text-gray-500 transition-colors hover:text-gray-900"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="transition-colors hover:text-indigo-600">
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-lg transition-all duration-150 active:scale-[0.98]"
                >
                  Sign up
                </Link>
              </>
            ))}
        </nav>
      </div>
    </header>
  );
}
