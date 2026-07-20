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
    <header className="print:hidden sticky top-0 z-20 bg-white border-b">
      <div className="mx-auto max-w-6xl px-4 py-4 flex items-center gap-6">
        <Link href="/" className="text-lg font-semibold text-indigo-600">
          {BUSINESS_SHORT_NAME}
        </Link>

        <form onSubmit={handleSearch} className="flex-1">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search products..."
            className="w-full max-w-md border rounded-lg px-3 py-1.5 text-sm"
          />
        </form>

        <nav className="flex items-center gap-4 text-sm">
          <Link href="/cart" className="relative">
            Cart
            {itemCount > 0 && (
              <span className="ml-1 text-xs bg-indigo-600 text-white rounded-full px-1.5">{itemCount}</span>
            )}
          </Link>

          {!loading &&
            (user ? (
              <>
                <Link href="/orders">Orders</Link>
                {user.is_staff && <Link href="/pos">POS</Link>}
                <Link href="/account">{user.email}</Link>
                <button onClick={handleLogout} className="text-gray-500">
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link href="/login">Log in</Link>
                <Link href="/register">Sign up</Link>
              </>
            ))}
        </nav>
      </div>
    </header>
  );
}
