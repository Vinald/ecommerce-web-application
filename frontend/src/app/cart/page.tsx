"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/format";
import { ProductImage } from "@/components/ProductImage";

export default function CartPage() {
  const { items, subtotalCents, updateQuantity, remove } = useCart();
  const { user, loading } = useAuth();
  const router = useRouter();

  function handleCheckout() {
    router.push(user ? "/checkout" : "/login?next=/checkout");
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold mb-4">Your cart is empty</h1>
        <Link href="/" className="underline">
          Continue shopping
        </Link>
      </main>
    );
  }

  const currency = items[0]?.currency ?? "UGX";

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-semibold mb-6">Your cart</h1>
      <ul className="divide-y">
        {items.map((item) => (
          <li key={item.variantId} className="flex items-center gap-4 py-4">
            <ProductImage categorySlug={item.categorySlug} className="w-16 h-16 flex-shrink-0" />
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
              className="w-16 border rounded-lg px-2 py-1"
            />
            <button onClick={() => remove(item.variantId)} className="text-sm text-gray-500 underline">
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
          className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg disabled:opacity-50"
        >
          Checkout
        </button>
      </div>
    </main>
  );
}
