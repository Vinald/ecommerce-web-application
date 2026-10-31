"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShieldCheck, ShoppingCart, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/format";
import { ProductImage } from "@/components/product/ProductImage";
import { QuantityStepper } from "@/components/cart/QuantityStepper";

export default function CartPage() {
  const { items, itemCount, subtotalCents, updateQuantity, remove } = useCart();
  const { user, loading } = useAuth();
  const router = useRouter();

  function handleCheckout() {
    router.push(user ? "/checkout" : "/login?next=/checkout");
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-20 text-center animate-fade-in-up">
        <span className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-brand-50">
          <ShoppingCart className="h-9 w-9 text-brand-400" aria-hidden />
        </span>
        <h1 className="mb-2 text-2xl font-bold tracking-tight">Your cart is empty</h1>
        <p className="mb-6 text-slate-500">Browse thousands of deals on phones, fashion, home essentials and more.</p>
        <Link
          href="/shop"
          className="inline-flex rounded-lg bg-accent-500 px-6 py-3 font-semibold text-white transition-colors hover:bg-accent-600"
        >
          Start shopping
        </Link>
      </main>
    );
  }

  const currency = items[0]?.currency ?? "UGX";

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 animate-fade-in-up">
      <h1 className="mb-6 text-2xl font-bold tracking-tight sm:text-3xl">
        Shopping cart <span className="text-base font-normal text-slate-500">({itemCount} items)</span>
      </h1>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="rounded-2xl border border-slate-200 bg-white">
          <ul className="divide-y">
            {items.map((item) => (
              <li key={item.variantId} className="flex gap-4 p-4 sm:p-5">
                <Link
                  href={`/products/${item.productSlug}`}
                  className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200"
                >
                  <ProductImage
                    categorySlug={item.categorySlug}
                    imageUrl={item.image}
                    alt={item.productName}
                    sizes="96px"
                    className="h-full w-full"
                  />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-start sm:gap-4">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/products/${item.productSlug}`}
                      className="font-medium text-slate-800 hover:text-brand-600"
                    >
                      {item.productName}
                    </Link>
                    {Object.keys(item.attributes).length > 0 && (
                      <p className="text-sm text-slate-500">
                        {Object.entries(item.attributes)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(", ")}
                      </p>
                    )}
                    <p className="text-sm text-slate-500">{formatPrice(item.unitPriceCents, item.currency)} each</p>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-4 sm:mt-0">
                    <QuantityStepper value={item.quantity} onChange={(q) => updateQuantity(item.variantId, q)} />
                    <p className="w-28 text-right font-semibold">
                      {formatPrice(item.unitPriceCents * item.quantity, item.currency)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => remove(item.variantId)}
                  className="self-start rounded p-1 text-slate-400 transition-colors hover:text-red-600"
                  aria-label={`Remove ${item.productName}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <div className="border-t p-4 sm:px-5">
            <Link href="/shop" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-800">
              <ArrowLeft className="h-4 w-4" aria-hidden /> Continue shopping
            </Link>
          </div>
        </div>

        <aside className="rounded-2xl border border-slate-200 bg-white p-5 lg:sticky lg:top-36">
          <h2 className="mb-4 text-lg font-bold">Order summary</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600">Subtotal ({itemCount} items)</dt>
              <dd className="font-medium">{formatPrice(subtotalCents, currency)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Delivery</dt>
              <dd className="text-slate-500">Calculated at checkout</dd>
            </div>
          </dl>
          <div className="my-4 flex items-center justify-between border-t pt-4">
            <span className="font-semibold">Total</span>
            <span className="text-xl font-extrabold">{formatPrice(subtotalCents, currency)}</span>
          </div>
          <button
            type="button"
            onClick={handleCheckout}
            disabled={loading}
            className="w-full rounded-lg bg-accent-500 py-3.5 font-semibold text-white shadow-lg shadow-accent-500/20 transition-all hover:bg-accent-600 active:scale-[0.98] disabled:opacity-50"
          >
            Proceed to checkout
          </button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden /> Secure, encrypted checkout
          </p>
        </aside>
      </div>
    </main>
  );
}
