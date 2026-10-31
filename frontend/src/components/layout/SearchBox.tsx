"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Loader2, Search, X } from "lucide-react";
import { fetchSuggestions, searchProducts, type SearchSuggestions } from "@/lib/client-api";
import { formatPrice } from "@/lib/format";
import { priceRange } from "@/lib/product";
import { shopHref, type ShopParams } from "@/lib/shop";
import { ProductImage } from "@/components/product/ProductImage";
import type { Product } from "@/lib/types";

const DEBOUNCE_MS = 250;
const MIN_CHARS = 2;
const MAX_SUGGESTIONS = 6;

/** Bold the parts of `text` that match the query, case-insensitively. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-transparent font-semibold text-slate-900">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

/**
 * Search as you type. On /shop it filters the product grid live (by
 * replacing the URL's `q`); everywhere else it shows a suggestions
 * dropdown. Enter always goes to the full results page.
 */
export function SearchBox() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const onShop = pathname === "/shop";
  const urlQuery = onShop ? (searchParams.get("q") ?? "") : "";

  const [q, setQ] = useState(urlQuery);
  const [results, setResults] = useState<Product[]>([]);
  const [suggestions, setSuggestions] = useState<SearchSuggestions>({ categories: [], brands: [] });
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  // Keep the input in sync when the URL query changes (back/forward, chip
  // removal), but don't fight the user over trailing spaces mid-typing.
  useEffect(() => setQ((prev) => (prev.trim() === urlQuery ? prev : urlQuery)), [urlQuery]);

  // Close the dropdown on navigation.
  useEffect(() => setOpen(false), [pathname]);

  // Debounced fetch for the dropdown (not needed on /shop, where the grid is the result).
  useEffect(() => {
    const term = q.trim();
    if (onShop || term.length < MIN_CHARS) {
      setResults([]);
      setSuggestions({ categories: [], brands: [] });
      setTotal(0);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      fetchSuggestions(term, ctrl.signal).then(setSuggestions).catch(() => {});
      searchProducts(term, ctrl.signal)
        .then((page) => {
          setResults(page.results.slice(0, MAX_SUGGESTIONS));
          setTotal(page.count);
          setActive(-1);
        })
        .catch((err) => {
          if (err.name !== "AbortError") setResults([]);
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setLoading(false);
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, onShop]);

  // On /shop, filter the grid live as the user types.
  useEffect(() => {
    if (!onShop || q.trim() === urlQuery) return;
    const timer = setTimeout(() => {
      const current = Object.fromEntries(searchParams.entries()) as ShopParams;
      router.replace(shopHref(current, { q: q.trim() || undefined }), { scroll: false });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [q, onShop, urlQuery, searchParams, router]);

  // Click outside closes the dropdown.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const allResultsHref = q.trim() ? `/shop?q=${encodeURIComponent(q.trim())}` : "/shop";

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (active >= 0 && results[active]) {
      router.push(`/products/${results[active].slug}`);
    } else {
      router.push(allResultsHref);
    }
    setOpen(false);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!open || results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? results.length - 1 : i - 1));
    }
  }

  const showDropdown = open && !onShop && q.trim().length >= MIN_CHARS;

  return (
    <div ref={boxRef} className="relative w-full">
      <form onSubmit={handleSubmit} role="search" className="flex w-full">
        <div className="relative min-w-0 flex-1">
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKeyDown}
            placeholder="Search products, brands and categories..."
            aria-label="Search products"
            role="combobox"
            aria-expanded={showDropdown}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            autoComplete="off"
            className="w-full rounded-l-lg border border-r-0 border-slate-300 bg-white py-2.5 pl-4 pr-9 text-sm transition-shadow focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                setOpen(false);
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
              aria-label="Clear search"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <X className="h-4 w-4" aria-hidden />}
            </button>
          )}
        </div>
        <button
          type="submit"
          aria-label="Search"
          className="flex items-center gap-2 rounded-r-lg bg-brand-600 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-700"
        >
          <Search className="h-4 w-4" aria-hidden />
          <span className="hidden md:inline">Search</span>
        </button>
      </form>

      {showDropdown && (
        <div className="absolute inset-x-0 top-full z-40 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl animate-fade-in">
          {(suggestions.categories.length > 0 || suggestions.brands.length > 0) && (
            <div className="flex flex-wrap gap-1.5 border-b border-slate-100 px-3 py-2.5">
              {suggestions.categories.map((c) => (
                <Link
                  key={`c-${c.slug}`}
                  href={`/shop?category=${c.slug}`}
                  className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                >
                  {c.name}
                </Link>
              ))}
              {suggestions.brands.map((b) => (
                <Link
                  key={`b-${b.slug}`}
                  href={`/shop?brand=${b.slug}`}
                  className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {b.name}
                </Link>
              ))}
            </div>
          )}
          {loading && results.length === 0 ? (
            <p className="flex items-center gap-2 px-4 py-3 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Searching…
            </p>
          ) : results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-slate-500">
              No products match &ldquo;{q.trim()}&rdquo;.
            </p>
          ) : (
            <ul id={listId} role="listbox" className="max-h-[60vh] overflow-y-auto py-1">
              {results.map((p, i) => (
                <li key={p.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                  <Link
                    href={`/products/${p.slug}`}
                    onMouseEnter={() => setActive(i)}
                    className={`flex items-center gap-3 px-3 py-2 ${i === active ? "bg-brand-50" : "hover:bg-slate-50"}`}
                  >
                    <ProductImage
                      categorySlug={p.category?.slug}
                      imageUrl={p.images[0]?.image}
                      alt=""
                      sizes="48px"
                      unoptimized
                      className="h-12 w-12 shrink-0 rounded-lg border border-slate-100"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-slate-600">
                        <Highlight text={p.name} query={q} />
                      </p>
                      <p className="truncate text-xs text-slate-400">{p.category?.name}</p>
                    </div>
                    <p className="shrink-0 text-sm font-bold text-brand-700">
                      {formatPrice(priceRange(p).min, p.currency)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {total > 0 && (
            <Link
              href={allResultsHref}
              className="block border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-sm font-medium text-brand-700 hover:bg-slate-100"
            >
              See all {total} result{total === 1 ? "" : "s"} for &ldquo;{q.trim()}&rdquo;
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
