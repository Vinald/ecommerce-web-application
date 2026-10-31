"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { ShoppingCart, Trash2, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/format";
import { ProductImage } from "@/components/product/ProductImage";
import { QuantityStepper } from "@/components/cart/QuantityStepper";

export function CartDrawer() {
  const { items, itemCount, subtotalCents, updateQuantity, remove, drawerOpen, closeDrawer } = useCart();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // Navigating anywhere (e.g. "Buy now" -> /checkout) dismisses the drawer.
  useEffect(() => closeDrawer(), [pathname, closeDrawer]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeDrawer();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen, closeDrawer]);

  if (!drawerOpen) return null;

  const currency = items[0]?.currency ?? "UGX";

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <div className="absolute inset-0 bg-slate-900/40 animate-fade-in" onClick={closeDrawer} />
      <div className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl animate-fade-in">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <p className="text-lg font-bold">
            Your cart <span className="text-sm font-normal text-slate-500">({itemCount})</span>
          </p>
          <button
            type="button"
            onClick={closeDrawer}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close cart"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <ShoppingCart className="h-12 w-12 text-slate-300" aria-hidden />
            <p className="font-medium text-slate-700">Your cart is empty</p>
            <button type="button" onClick={closeDrawer} className="text-sm font-medium text-brand-600 hover:underline">
              Continue shopping
            </button>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y overflow-y-auto px-5">
              {items.map((item) => (
                <li key={item.variantId} className="flex gap-3 py-4">
                  <Link
                    href={`/products/${item.productSlug}`}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200"
                  >
                    <ProductImage
                      categorySlug={item.categorySlug}
                      imageUrl={item.image}
                      alt={item.productName}
                      sizes="80px"
                      className="h-full w-full"
                    />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link
                      href={`/products/${item.productSlug}`}
                      className="line-clamp-2 text-sm font-medium text-slate-800 hover:text-brand-600"
                    >
                      {item.productName}
                    </Link>
                    {Object.keys(item.attributes).length > 0 && (
                      <p className="text-xs text-slate-500">{Object.values(item.attributes).join(" / ")}</p>
                    )}
                    <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                      <QuantityStepper
                        size="sm"
                        value={item.quantity}
                        onChange={(q) => updateQuantity(item.variantId, q)}
                      />
                      <p className="text-sm font-semibold">{formatPrice(item.unitPriceCents * item.quantity, item.currency)}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(item.variantId)}
                    className="self-start rounded p-1 text-slate-400 hover:text-red-600"
                    aria-label={`Remove ${item.productName}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>

            <div className="space-y-3 border-t bg-slate-50 px-5 py-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Subtotal</span>
                <span className="text-lg font-bold">{formatPrice(subtotalCents, currency)}</span>
              </div>
              <p className="text-xs text-slate-500">Delivery is calculated at checkout.</p>
              <button
                type="button"
                onClick={() => router.push(user ? "/checkout" : "/login?next=/checkout")}
                className="w-full rounded-lg bg-accent-500 py-3 font-semibold text-white transition-colors hover:bg-accent-600"
              >
                Checkout
              </button>
              <Link
                href="/cart"
                className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                View cart
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
