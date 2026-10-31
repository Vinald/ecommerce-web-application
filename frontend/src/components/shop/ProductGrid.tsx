"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { fetchProductPage } from "@/lib/client-api";
import { ProductCard } from "@/components/product/ProductCard";
import type { Product } from "@/lib/types";

const SESSION_PREFIX = "shop-grid:";
const MAX_RESTORED = 600; // keep sessionStorage well under its quota

type Saved = { products: Product[]; nextPage: number; scrollY: number };

/**
 * Infinite-scroll product grid. The server renders the first page; more
 * pages load automatically as the shopper nears the bottom. The list and
 * scroll position are kept in sessionStorage so Back from a product page
 * returns to the same place. Remount (via `key`) when the filters change.
 */
export function ProductGrid({
  initialProducts,
  total,
  query,
  startPage,
  pageSize,
}: {
  initialProducts: Product[];
  total: number;
  query: string; // API filter query from productQuery()
  startPage: number;
  pageSize: number;
}) {
  const storageKey = `${SESSION_PREFIX}${query}|${startPage}`;
  const [products, setProducts] = useState(initialProducts);
  const [nextPage, setNextPage] = useState(startPage + 1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const pendingScroll = useRef<number | null>(null);
  const restored = useRef(false);

  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const done = nextPage > lastPage;

  // Restore the list from a previous visit (Back navigation).
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const saved: Saved = JSON.parse(raw);
        if (saved.products.length > initialProducts.length) {
          setProducts(saved.products);
          setNextPage(saved.nextPage);
          pendingScroll.current = saved.scrollY;
        }
      }
    } catch {
      // storage unavailable or corrupt: just start from the first page
    }
    restored.current = true;
    // Only on mount: the component is keyed by the filter query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Scroll back once the restored items are rendered.
  useLayoutEffect(() => {
    if (pendingScroll.current !== null) {
      window.scrollTo(0, pendingScroll.current);
      pendingScroll.current = null;
    }
  }, [products]);

  // Persist the list and scroll position as the shopper browses.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
      if (!restored.current) return;
      try {
        const data: Saved = { products: products.slice(0, MAX_RESTORED), nextPage, scrollY: window.scrollY };
        sessionStorage.setItem(storageKey, JSON.stringify(data));
      } catch {
        // quota exceeded or storage disabled: restoring is a nicety, skip it
      }
    };
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(save, 200);
    };
    save();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      clearTimeout(timer);
      save();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", save);
    };
  }, [products, nextPage, storageKey]);

  const loadMore = useCallback(async () => {
    if (loading || done) return;
    setLoading(true);
    setError(false);
    try {
      const page = await fetchProductPage(query, nextPage);
      setProducts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...page.results.filter((p) => !seen.has(p.id))];
      });
      setNextPage((n) => n + 1);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [loading, done, query, nextPage]);

  // Load the next page as the sentinel approaches the viewport.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || done || error) return;
    const observer = new IntersectionObserver((entries) => entries[0].isIntersecting && loadMore(), {
      rootMargin: "800px 0px",
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadMore, done, error]);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {products.map((p, i) => (
          <ProductCard
            key={p.id}
            product={p}
            priority={i < 3}
            // Server-rendered cards go through the image optimizer; ones loaded in the browser can't (see ProductImage).
            unoptimizedImage={i >= initialProducts.length}
          />
        ))}
      </div>

      <div ref={sentinel} aria-hidden className="h-px" />
      <div className="mt-8 flex flex-col items-center gap-2 text-sm text-slate-500" aria-live="polite">
        {loading && (
          <p className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading more products…
          </p>
        )}
        {error && (
          <button
            type="button"
            onClick={loadMore}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
          >
            Couldn&apos;t load more. Try again
          </button>
        )}
        {done && products.length > pageSize && (
          <p>You&apos;ve seen all {total} products.</p>
        )}
        {!done && !loading && !error && (
          <p>
            Showing {products.length} of {total}
          </p>
        )}
      </div>
    </>
  );
}
