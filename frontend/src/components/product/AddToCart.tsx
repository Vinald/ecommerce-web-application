"use client";

import { useMemo, useState } from "react";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";
import { formatPrice } from "@/lib/format";
import type { Product } from "@/lib/types";

const LOW_STOCK_THRESHOLD = 5;

export function AddToCart({ product }: { product: Product }) {
  const { add } = useCart();
  const { showToast } = useToast();

  const attributeKeys = useMemo(() => {
    const keys = new Set<string>();
    product.variants.forEach((v) => Object.keys(v.attributes).forEach((k) => keys.add(k)));
    return Array.from(keys);
  }, [product.variants]);

  const [selected, setSelected] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const variant = product.variants.find((v) =>
    attributeKeys.every((key) => v.attributes[key] === selected[key])
  );

  function selectAttribute(key: string, value: string) {
    setSelected((prev) => ({ ...prev, [key]: value }));
    setAdded(false);
  }

  function handleAdd() {
    if (!variant) return;
    add(
      {
        variantId: variant.id,
        productSlug: product.slug,
        productName: product.name,
        image: product.images[0]?.image,
        categorySlug: product.category?.slug,
        unitPriceCents: variant.price_override_cents ?? product.price,
        currency: product.currency,
        attributes: variant.attributes,
      },
      quantity
    );
    setAdded(true);
    showToast(`Added ${product.name} to cart`);
  }

  if (product.variants.length === 0) {
    return <p className="text-sm text-gray-500 mt-6">Currently unavailable.</p>;
  }

  return (
    <div className="mt-6 space-y-4">
      {attributeKeys.map((key) => {
        const values = Array.from(
          new Set(product.variants.map((v) => v.attributes[key]).filter(Boolean))
        );
        return (
          <div key={key}>
            <p className="text-sm font-medium mb-1 capitalize">{key}</p>
            <div className="flex flex-wrap gap-2">
              {values.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => selectAttribute(key, value)}
                  className={`px-3 py-1.5 text-sm rounded-full border transition-all duration-150 active:scale-[0.98] ${
                    selected[key] === value
                      ? "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600"
                      : "border-gray-300 hover:border-indigo-300 hover:text-indigo-600"
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
        );
      })}

      <div className="flex items-center gap-3">
        <label className="text-sm font-medium">Qty</label>
        <input
          type="number"
          min={1}
          value={quantity}
          onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
          className="w-16 border rounded-lg px-2 py-1 transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
        />
      </div>

      {variant && (
        <p className="text-sm text-gray-600">
          Total price:{" "}
          <span className="font-semibold text-gray-900">
            {formatPrice((variant.price_override_cents ?? product.price) * quantity, product.currency)}
          </span>
        </p>
      )}

      {variant && variant.stock_quantity === 0 ? (
        <p className="text-sm text-red-600">Out of stock.</p>
      ) : (
        <>
          {variant && variant.stock_quantity <= LOW_STOCK_THRESHOLD && (
            <p className="text-sm text-amber-600">Only {variant.stock_quantity} left.</p>
          )}
          <button
            type="button"
            onClick={handleAdd}
            disabled={!variant}
            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg disabled:opacity-50 transition-all duration-150 active:scale-[0.98] hover:shadow-soft"
          >
            {added ? "Added!" : "Add to cart"}
          </button>
        </>
      )}
    </div>
  );
}
