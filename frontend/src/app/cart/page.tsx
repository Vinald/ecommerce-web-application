"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/format";
import { ProductImage } from "@/components/product/ProductImage";

export default function CartPage() {
  const { items, subtotalCents, updateQuantity, remove } = useCart();
  const { user, loading } = useAuth();
  const router = useRouter();

  function handleCheckout() {
    router.push(user ? "/checkout" : "/login?next=/checkout");
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center animate-fade-in-up">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-16 h-16 mx-auto text-gray-300 mb-4"
        >
          <circle cx="9" cy="21" r="1" />
          <circle cx="19" cy="21" r="1" />
          <path d="M2.5 3h2l2.4 12.4a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.6L21 8H6" />
        </svg>
        <h1 className="text-2xl font-bold tracking-tight mb-4">Your cart is empty</h1>
        <Link href="/" className="text-indigo-600 hover:text-indigo-700 underline transition-colors">
          Continue shopping
        </Link>
      </main>
    );
  }

  const currency = items[0]?.currency ?? "UGX";

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 animate-fade-in-up">
      <h1 className="text-3xl font-bold tracking-tight mb-6">Your cart</h1>
      <ul className="divide-y">
        {items.map((item) => (
          <li
            key={item.variantId}
            className="flex items-center gap-4 py-4 transition-colors hover:bg-gray-50 rounded-lg px-2 -mx-2"
          >
            <div className="w-16 h-16 flex-shrink-0 rounded-lg overflow-hidden">
              <ProductImage categorySlug={item.categorySlug} className="w-16 h-16" />
            </div>
            <div className="flex-1">
              <p className="font-medium">{item.productName}</p>
              <p className="text-sm text-gray-500">
                {Object.entries(item.attributes)
                  .map(([k, v]) => `${k}: ${v}`)
                  .join(", ")}
              </p>
              <p className="text-sm text-gray-500">{formatPrice(item.unitPriceCents, item.currency)}</p>
            </div>
            <input
              type="number"
              min={1}
              value={item.quantity}
              onChange={(e) => updateQuantity(item.variantId, Math.max(1, Number(e.target.value)))}
              className="w-16 border rounded-lg px-2 py-1 transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
            <button
              onClick={() => remove(item.variantId)}
              className="text-sm text-gray-500 underline hover:text-red-600 transition-colors"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between mt-6 pt-6 border-t">
        <p className="text-lg font-semibold">Subtotal: {formatPrice(subtotalCents, currency)}</p>
        <button
          onClick={handleCheckout}
          disabled={loading}
          className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg disabled:opacity-50 transition-all duration-150 active:scale-[0.98] hover:shadow-soft"
        >
          Checkout
        </button>
      </div>
    </main>
  );
}
