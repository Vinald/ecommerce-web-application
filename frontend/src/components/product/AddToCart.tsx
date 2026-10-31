"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Check, ShoppingCart, Zap } from "lucide-react";
import { QuantityStepper } from "@/components/cart/QuantityStepper";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/format";
import { LOW_STOCK_THRESHOLD } from "@/lib/product";
import type { Product } from "@/lib/types";

export function AddToCart({ product }: { product: Product }) {
  const { add } = useCart();
  const router = useRouter();

  const attributeKeys = useMemo(() => {
    const keys = new Set<string>();
    product.variants.forEach((v) => Object.keys(v.attributes).forEach((k) => keys.add(k)));
    return Array.from(keys);
  }, [product.variants]);

  // Preselect the first in-stock variant so price, stock and the buy buttons
  // are meaningful immediately instead of waiting for a choice.
  const [selected, setSelected] = useState<Record<string, string>>(() => {
    const initial = product.variants.find((v) => v.stock_quantity > 0) ?? product.variants[0];
    return initial ? { ...initial.attributes } : {};
  });
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const variant = product.variants.find((v) => attributeKeys.every((key) => v.attributes[key] === selected[key]));
  const unitPrice = variant?.price_override_cents ?? product.price;
  const stock = variant?.stock_quantity ?? 0;
  // The "was" price is set against the base price, so only show it when the
  // selected variant actually sells at a discount from it.
  const wasPrice = product.compare_at_price && product.compare_at_price > unitPrice ? product.compare_at_price : null;

  function selectAttribute(key: string, value: string) {
    setSelected((prev) => ({ ...prev, [key]: value }));
    setQuantity(1);
    setAdded(false);
  }

  function addToCart() {
    if (!variant) return false;
    add(
      {
        variantId: variant.id,
        productSlug: product.slug,
        productName: product.name,
        image: product.images[0]?.image,
        categorySlug: product.category?.slug,
        unitPriceCents: unitPrice,
        currency: product.currency,
        attributes: variant.attributes,
      },
      quantity
    );
    return true;
  }

  function handleAdd() {
    if (!addToCart()) return;
    setAdded(true);
  }

  function handleBuyNow() {
    if (addToCart()) router.push("/checkout");
  }

  if (product.variants.length === 0) {
    return <p className="text-sm text-slate-500">Currently unavailable.</p>;
  }

  const canBuy = !!variant && stock > 0;

  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="text-3xl font-extrabold tracking-tight text-slate-900">{formatPrice(unitPrice, product.currency)}</p>
          {wasPrice && (
            <>
              <p className="text-lg text-slate-400 line-through">{formatPrice(wasPrice, product.currency)}</p>
              <span className="rounded-md bg-accent-100 px-2 py-0.5 text-sm font-semibold text-accent-700">
                Save {formatPrice(wasPrice - unitPrice, product.currency)} (-{Math.round(((wasPrice - unitPrice) / wasPrice) * 100)}%)
              </span>
            </>
          )}
        </div>
        <p className="mt-1.5 flex items-center gap-1.5 text-sm">
          {!variant ? (
            <span className="text-slate-500">Select options to see availability</span>
          ) : stock === 0 ? (
            <span className="font-medium text-red-600">Out of stock</span>
          ) : stock <= LOW_STOCK_THRESHOLD ? (
            <span className="font-medium text-amber-600">Only {stock} left in stock</span>
          ) : (
            <span className="flex items-center gap-1 font-medium text-emerald-600">
              <Check className="h-4 w-4" aria-hidden /> In stock
            </span>
          )}
          {variant && <span className="text-slate-400">· SKU {variant.sku}</span>}
        </p>
      </div>

      {attributeKeys.map((key) => {
        const values = Array.from(new Set(product.variants.map((v) => v.attributes[key]).filter(Boolean)));
        return (
          <div key={key}>
            <p className="mb-2 text-sm font-medium capitalize text-slate-700">
              {key}: <span className="font-semibold text-slate-900">{selected[key]}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {values.map((value) => {
                const option = product.variants.find((v) =>
                  attributeKeys.every((k) => (k === key ? v.attributes[k] === value : v.attributes[k] === selected[k]))
                );
                const soldOut = option ? option.stock_quantity === 0 : false;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => selectAttribute(key, value)}
                    className={`rounded-lg border px-4 py-2 text-sm font-medium transition-all duration-150 active:scale-[0.98] ${
                      selected[key] === value
                        ? "border-brand-600 bg-brand-50 text-brand-700 ring-1 ring-brand-600"
                        : "border-slate-300 bg-white text-slate-700 hover:border-brand-300"
                    } ${soldOut ? "text-slate-400 line-through" : ""}`}
                  >
                    {value}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      <div className="flex flex-wrap items-center gap-3">
        <QuantityStepper value={quantity} onChange={setQuantity} max={canBuy ? stock : 1} />
        {canBuy && quantity > 1 && (
          <p className="text-sm text-slate-500">
            Total <span className="font-semibold text-slate-900">{formatPrice(unitPrice * quantity, product.currency)}</span>
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={handleAdd}
          disabled={!canBuy}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-accent-500 px-6 py-3.5 font-semibold text-white shadow-lg shadow-accent-500/20 transition-all duration-150 hover:bg-accent-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
        >
          {added ? <Check className="h-5 w-5" aria-hidden /> : <ShoppingCart className="h-5 w-5" aria-hidden />}
          {added ? "Added to cart" : "Add to cart"}
        </button>
        <button
          type="button"
          onClick={handleBuyNow}
          disabled={!canBuy}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg border-2 border-brand-600 px-6 py-3 font-semibold text-brand-700 transition-all duration-150 hover:bg-brand-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:border-slate-300 disabled:text-slate-400"
        >
          <Zap className="h-5 w-5" aria-hidden />
          Buy now
        </button>
      </div>

      {/* Sticky buy bar on phones, where the main buttons scroll out of view */}
      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:hidden">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-slate-500">{product.name}</p>
          <p className="font-bold text-slate-900">{formatPrice(unitPrice, product.currency)}</p>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          disabled={!canBuy}
          className="flex items-center gap-2 rounded-lg bg-accent-500 px-5 py-2.5 text-sm font-semibold text-white disabled:bg-slate-300"
        >
          <ShoppingCart className="h-4 w-4" aria-hidden />
          {canBuy ? "Add to cart" : "Sold out"}
        </button>
      </div>
    </div>
  );
}
