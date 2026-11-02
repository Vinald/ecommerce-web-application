"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { BadgeCheck, Heart, LayoutDashboard, LogOut, Menu, MessageCircle, Package, RotateCcw, ShoppingCart, Truck, User, X, Zap } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { WhatsAppLink } from "@/components/marketing/WhatsAppLink";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { SearchBox } from "@/components/layout/SearchBox";
import { BUSINESS_SHORT_NAME } from "@/lib/constants";
import { departments } from "@/lib/categories";
import type { Category } from "@/lib/types";

function Logo() {
  return (
    <Link href="/" className="flex shrink-0 items-center" aria-label={`${BUSINESS_SHORT_NAME} home`}>
      <BrandLogo className="h-9 sm:h-11" priority />
    </Link>
  );
}

export function Header({ categories }: { categories: Category[] }) {
  const { user, loading, logout } = useAuth();
  const { itemCount, clear: clearCart } = useCart();
  const { count: savedCount } = useWishlist();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const depts = departments(categories);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => setMenuOpen(false), [pathname]);

  function handleLogout() {
    logout();
    clearCart();
  }

  // useSearchParams (inside SearchBox) needs a Suspense boundary on statically rendered pages.
  const searchBox = (
    <Suspense fallback={<div className="h-[42px] w-full rounded-lg border border-slate-300 bg-white" />}>
      <SearchBox />
    </Suspense>
  );

  return (
    <header className="print:hidden sticky top-0 z-30 bg-white shadow-sm">
      {/* Top strip: store promises + contact */}
      <div className="hidden bg-brand-950 text-xs text-brand-100 sm:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2">
          <div className="flex items-center gap-5">
            <span className="flex items-center gap-1.5">
              <BadgeCheck className="h-3.5 w-3.5 text-accent-400" aria-hidden /> Genuine products
            </span>
            <span className="flex items-center gap-1.5">
              <Truck className="h-3.5 w-3.5 text-accent-400" aria-hidden /> Fast delivery across Uganda
            </span>
            <span className="hidden items-center gap-1.5 md:flex">
              <RotateCcw className="h-3.5 w-3.5 text-accent-400" aria-hidden /> 7-day returns
            </span>
          </div>
          <div className="flex items-center gap-5">
            <WhatsAppLink
              message="Hi! I have a question about your products."
              className="flex items-center gap-1.5 transition-colors hover:text-white"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden /> WhatsApp us
            </WhatsAppLink>
            <Link href="/contact" className="transition-colors hover:text-white">
              Contact
            </Link>
            <Link href="/about" className="transition-colors hover:text-white">
              About
            </Link>
          </div>
        </div>
      </div>

      {/* Main row */}
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-6">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="-ml-1 rounded-lg p-1.5 text-slate-700 hover:bg-slate-100 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-6 w-6" aria-hidden />
        </button>

        <Logo />

        <div className="hidden flex-1 sm:block">
          <div className="mx-auto max-w-2xl">{searchBox}</div>
        </div>

        <nav className="ml-auto flex items-center gap-1 text-sm sm:ml-0 sm:gap-2">
          {!loading && user?.is_staff && (
            <Link
              href="/dashboard"
              className="hidden items-center gap-1.5 rounded-lg px-2.5 py-2 text-slate-700 hover:bg-slate-100 md:flex"
            >
              <LayoutDashboard className="h-5 w-5" aria-hidden /> Dashboard
            </Link>
          )}
          {!loading && user && (
            <Link
              href="/orders"
              className="hidden items-center gap-1.5 rounded-lg px-2.5 py-2 text-slate-700 hover:bg-slate-100 md:flex"
            >
              <Package className="h-5 w-5" aria-hidden /> Orders
            </Link>
          )}
          <Link
            href={user ? "/account/saved" : "/login?next=/account/saved"}
            className="relative hidden items-center gap-1.5 rounded-lg px-2.5 py-2 text-slate-700 hover:bg-slate-100 md:flex"
            aria-label={`Saved items, ${savedCount}`}
          >
            <span className="relative">
              <Heart className="h-5 w-5" aria-hidden />
              {savedCount > 0 && (
                <span className="absolute -right-2 -top-2 inline-flex min-w-[1.125rem] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-[1.125rem] text-white">
                  {savedCount}
                </span>
              )}
            </span>
            <span className="hidden lg:inline">Saved</span>
          </Link>
          {!loading && (
            <Link
              href={user ? "/account" : "/login"}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-slate-700 hover:bg-slate-100"
              // The text is hidden on phones, where only the icon shows.
              aria-label={user ? "Account" : "Sign in"}
            >
              <User className="h-5 w-5" aria-hidden />
              <span className="hidden md:inline">{user ? "Account" : "Sign in"}</span>
            </Link>
          )}
          {!loading && user && (
            <button
              type="button"
              onClick={handleLogout}
              className="hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 lg:block"
              aria-label="Log out"
              title="Log out"
            >
              <LogOut className="h-5 w-5" aria-hidden />
            </button>
          )}
          <Link
            href="/cart"
            className="relative flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-slate-700 hover:bg-slate-100"
            aria-label={`Cart, ${itemCount} item${itemCount === 1 ? "" : "s"}`}
          >
            <span className="relative">
              <ShoppingCart className="h-5 w-5" aria-hidden />
              {itemCount > 0 && (
                <span className="absolute -right-2 -top-2 inline-flex min-w-[1.125rem] animate-scale-in items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold leading-[1.125rem] text-white">
                  {itemCount}
                </span>
              )}
            </span>
            <span className="hidden md:inline">Cart</span>
          </Link>
        </nav>
      </div>

      {/* Mobile search */}
      <div className="px-4 pb-3 sm:hidden">{searchBox}</div>

      {/* Category bar */}
      <nav className="hidden border-t border-slate-100 lg:block" aria-label="Categories">
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto whitespace-nowrap px-4 text-sm">
          <Link
            href="/shop"
            className="flex shrink-0 items-center gap-1.5 py-2.5 pr-3 font-semibold text-brand-700 hover:text-brand-900"
          >
            <Menu className="h-4 w-4" aria-hidden /> All products
          </Link>
          {depts.map((c) => (
            <Link
              key={c.id}
              href={`/shop?category=${c.slug}`}
              className="shrink-0 rounded-md px-2.5 py-2.5 text-slate-600 transition-colors hover:text-brand-600"
            >
              {c.name}
            </Link>
          ))}
          <Link
            href="/flash-sales"
            className="ml-auto inline-flex shrink-0 items-center gap-1 py-2.5 pl-3 font-semibold text-accent-600 hover:text-accent-700"
          >
            <Zap className="h-3.5 w-3.5 fill-current" aria-hidden /> Flash sales
          </Link>
          <Link
            href="/shop?on_sale=true"
            className="shrink-0 py-2.5 pl-3 font-semibold text-accent-600 hover:text-accent-700"
          >
            Top deals
          </Link>
        </div>
      </nav>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-slate-900/40 animate-fade-in" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-80 max-w-[85vw] flex-col bg-white shadow-xl animate-fade-in">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <Logo />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-2 py-3 text-sm">
              <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Shop</p>
              <Link href="/shop" className="block rounded-lg px-3 py-2.5 font-medium hover:bg-slate-50">
                All products
              </Link>
              <Link href="/flash-sales" className="block rounded-lg px-3 py-2.5 font-medium text-accent-600 hover:bg-slate-50">
                Flash sales
              </Link>
              <Link
                href="/shop?on_sale=true"
                className="block rounded-lg px-3 py-2.5 font-medium text-accent-600 hover:bg-slate-50"
              >
                Top deals
              </Link>
              {depts.map((c) => (
                <Link
                  key={c.id}
                  href={`/shop?category=${c.slug}`}
                  className="block rounded-lg px-3 py-2.5 hover:bg-slate-50"
                >
                  {c.name}
                </Link>
              ))}
              <p className="mt-4 px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Account</p>
              {user ? (
                <>
                  <Link href="/account" className="block rounded-lg px-3 py-2.5 hover:bg-slate-50">
                    {user.email}
                  </Link>
                  <Link href="/orders" className="block rounded-lg px-3 py-2.5 hover:bg-slate-50">
                    Orders
                  </Link>
                  {user.is_staff && (
                    <>
                      <Link href="/dashboard" className="block rounded-lg px-3 py-2.5 hover:bg-slate-50">
                        Dashboard
                      </Link>
                      <Link href="/pos" className="block rounded-lg px-3 py-2.5 hover:bg-slate-50">
                        POS
                      </Link>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-slate-500 hover:bg-slate-50"
                  >
                    <LogOut className="h-4 w-4" aria-hidden /> Log out
                  </button>
                </>
              ) : (
                <>
                  <Link href="/login" className="block rounded-lg px-3 py-2.5 hover:bg-slate-50">
                    Sign in
                  </Link>
                  <Link href="/register" className="block rounded-lg px-3 py-2.5 hover:bg-slate-50">
                    Create account
                  </Link>
                </>
              )}
              <p className="mt-4 px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Help</p>
              <Link href="/contact" className="block rounded-lg px-3 py-2.5 hover:bg-slate-50">
                Contact us
              </Link>
              <Link href="/about" className="block rounded-lg px-3 py-2.5 hover:bg-slate-50">
                About
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
