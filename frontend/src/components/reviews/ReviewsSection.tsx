"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BadgeCheck, Loader2, Pencil, Star, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { clientFetch } from "@/lib/client-api";
import { StarRating } from "@/components/reviews/StarRating";
import type { Review, ReviewPage } from "@/lib/types";

function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hover, setHover] = useState(0);
  const labels = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
  return (
    <div className="flex items-center gap-3">
      <div className="flex" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} star${star > 1 ? "s" : ""}`}
            onMouseEnter={() => setHover(star)}
            onClick={() => onChange(star)}
            className="p-0.5"
          >
            <Star className={`h-7 w-7 transition-colors ${star <= (hover || value) ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
          </button>
        ))}
      </div>
      <span className="text-sm font-medium text-slate-600">{labels[hover || value]}</span>
    </div>
  );
}

function ReviewForm({ slug, existing, onDone, onCancel }: { slug: string; existing: Review | null; onDone: () => void; onCancel: () => void }) {
  const { showToast } = useToast();
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [title, setTitle] = useState(existing?.title ?? "");
  const [body, setBody] = useState(existing?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!rating) {
      setError("Choose a star rating.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const payload = JSON.stringify({ rating, title, body });
      if (existing) await clientFetch(`/catalog/reviews/${existing.id}/`, { method: "PATCH", body: payload });
      else await clientFetch(`/catalog/products/${slug}/reviews/`, { method: "POST", body: payload });
      showToast(existing ? "Review updated" : "Thanks for your review!");
      onDone();
    } catch {
      setError("Couldn't save your review. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const field = "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";
  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-brand-200 bg-brand-50/40 p-4 sm:p-5 animate-fade-in">
      <StarPicker value={rating} onChange={setRating} />
      <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Headline (optional)" className={field} />
      <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} rows={4} placeholder="What did you like or dislike? (optional)" className={field} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} {existing ? "Save changes" : "Post review"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">
          Cancel
        </button>
      </div>
    </form>
  );
}

function ReviewItem({ review }: { review: Review }) {
  return (
    <li className="py-5 first:pt-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <StarRating value={review.rating} size="sm" />
        {review.title && <p className="font-semibold text-slate-900">{review.title}</p>}
      </div>
      {review.body && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{review.body}</p>}
      <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
        <span className="font-medium text-slate-700">{review.author}</span>
        <span>·</span>
        <span>{new Date(review.created_at).toLocaleDateString("en-UG", { day: "numeric", month: "short", year: "numeric" })}</span>
        {review.verified_purchase && (
          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Verified purchase
          </span>
        )}
      </p>
    </li>
  );
}

/** Ratings summary, review list (paginated), and write/edit for verified buyers. */
export function ReviewsSection({ slug }: { slug: string }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<ReviewPage | null>(null);
  const [extra, setExtra] = useState<Review[]>([]);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = useCallback(() => {
    clientFetch<ReviewPage>(`/catalog/products/${slug}/reviews/`)
      .then((d) => {
        setData(d);
        setExtra([]);
        setPage(1);
      })
      .catch(() => {});
  }, [slug]);

  // Reload when the signed-in user changes (can_review / my_review depend on it).
  useEffect(() => load(), [load, user]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const next = await clientFetch<ReviewPage>(`/catalog/products/${slug}/reviews/?page=${page + 1}`);
      setExtra((prev) => [...prev, ...next.results]);
      setPage((p) => p + 1);
    } finally {
      setLoadingMore(false);
    }
  }

  async function removeMine(review: Review) {
    await clientFetch(`/catalog/reviews/${review.id}/`, { method: "DELETE" });
    showToast("Review deleted");
    load();
  }

  if (!data) return null;
  const { summary } = data;
  const reviews = [...data.results, ...extra];
  const mine = summary.my_review;

  return (
    <section id="reviews" className="scroll-mt-40 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="mb-5 text-lg font-bold text-slate-900">Ratings &amp; reviews</h2>

      <div className="grid gap-6 sm:grid-cols-[180px_minmax(0,1fr)]">
        <div className="flex flex-col items-center justify-center rounded-xl bg-slate-50 p-4 text-center">
          <p className="text-4xl font-extrabold text-slate-900">{summary.count ? summary.average.toFixed(1) : "–"}</p>
          <StarRating value={summary.average} size="sm" className="mt-1" />
          <p className="mt-1 text-xs text-slate-500">
            {summary.count} review{summary.count === 1 ? "" : "s"}
          </p>
        </div>
        <ul className="space-y-1.5 self-center">
          {(["5", "4", "3", "2", "1"] as const).map((star) => {
            const n = summary.breakdown[star];
            const pct = summary.count ? Math.round((n / summary.count) * 100) : 0;
            return (
              <li key={star} className="flex items-center gap-2 text-xs text-slate-600">
                <span className="w-3 text-right">{star}</span>
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden />
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <span className="block h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                </span>
                <span className="w-8 text-right tabular-nums">{n}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-6">
        {mine && !editing ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-1 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Your review</p>
              <div className="flex gap-1">
                <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-700 hover:bg-white">
                  <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                </button>
                <button type="button" onClick={() => removeMine(mine)} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-500 hover:bg-white hover:text-red-600">
                  <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
                </button>
              </div>
            </div>
            <ul><ReviewItem review={mine} /></ul>
          </div>
        ) : editing || summary.can_review ? (
          editing ? (
            <ReviewForm slug={slug} existing={mine} onDone={() => { setEditing(false); load(); }} onCancel={() => setEditing(false)} />
          ) : (
            <button type="button" onClick={() => setEditing(true)} className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
              Write a review
            </button>
          )
        ) : !user ? (
          <p className="text-sm text-slate-500">
            Bought this?{" "}
            <Link href="/login" className="font-medium text-brand-600 hover:underline">Sign in</Link> to review it once it&apos;s delivered.
          </p>
        ) : (
          <p className="text-sm text-slate-500">Only customers who have received this product can review it.</p>
        )}
      </div>

      {reviews.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">No reviews yet.</p>
      ) : (
        <ul className="mt-6 divide-y divide-slate-100">
          {reviews.filter((r) => !r.is_mine).map((r) => (
            <ReviewItem key={r.id} review={r} />
          ))}
        </ul>
      )}
      {data.count > reviews.length && (
        <button
          type="button"
          onClick={loadMore}
          disabled={loadingMore}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {loadingMore && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Show more reviews
        </button>
      )}
    </section>
  );
}
