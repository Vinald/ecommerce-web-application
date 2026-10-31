"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ImagePlus, Loader2, RotateCcw, X } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { apiErrorMessage, clientFetch } from "@/lib/client-api";
import { formatPrice } from "@/lib/format";
import type { Order, Paginated, ReturnReason, ReturnRequest, ReturnStatus } from "@/lib/types";

const REASONS: { value: ReturnReason; label: string }[] = [
  { value: "damaged", label: "Arrived damaged or faulty" },
  { value: "wrong_item", label: "Wrong item sent" },
  { value: "not_as_described", label: "Not as described" },
  { value: "changed_mind", label: "Changed my mind" },
  { value: "other", label: "Other" },
];

export const RETURN_STATUS_STYLES: Record<ReturnStatus, string> = {
  requested: "bg-amber-50 text-amber-700 ring-amber-200",
  approved: "bg-sky-50 text-sky-700 ring-sky-200",
  received: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  refunded: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  rejected: "bg-slate-100 text-slate-600 ring-slate-200",
};

const MAX_PHOTOS = 3;

function ReturnForm({ order, onDone, onCancel }: { order: Order; onDone: () => void; onCancel: () => void }) {
  const { showToast } = useToast();
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [reason, setReason] = useState<ReturnReason | "">("");
  const [details, setDetails] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const items = Object.entries(quantities)
      .filter(([, q]) => q > 0)
      .map(([id, q]) => ({ order_item: Number(id), quantity: q }));
    if (!items.length) return setError("Choose at least one item to return.");
    if (!reason) return setError("Tell us why you're returning it.");
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.append("order", order.id);
    body.append("reason", reason);
    body.append("details", details);
    body.append("items", JSON.stringify(items));
    photos.forEach((p) => body.append("photos", p));
    try {
      await clientFetch("/returns/", { method: "POST", body });
      showToast("Return requested. We'll reply within 1 business day.");
      onDone();
    } catch (err) {
      setError(apiErrorMessage(err) ?? "Couldn't send your request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 animate-fade-in">
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">What are you returning?</p>
        <ul className="space-y-2">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 line-clamp-1">{item.product.name}</span>
              <select
                value={quantities[item.id] ?? 0}
                onChange={(e) => setQuantities((q) => ({ ...q, [item.id]: Number(e.target.value) }))}
                className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                aria-label={`How many ${item.product.name} to return`}
              >
                {Array.from({ length: item.quantity + 1 }, (_, n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      </div>
      <select value={reason} onChange={(e) => setReason(e.target.value as ReturnReason)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" aria-label="Reason">
        <option value="">Reason for return</option>
        {REASONS.map((r) => (
          <option key={r.value} value={r.value}>{r.label}</option>
        ))}
      </select>
      <textarea
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        maxLength={2000}
        rows={3}
        placeholder="Anything we should know? (optional)"
        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
      />
      <div>
        <div className="flex flex-wrap gap-2">
          {photos.map((p, i) => (
            <span key={i} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs">
              <span className="max-w-[120px] truncate">{p.name}</span>
              <button type="button" onClick={() => setPhotos((ps) => ps.filter((_, j) => j !== i))} aria-label={`Remove ${p.name}`}>
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </span>
          ))}
          {photos.length < MAX_PHOTOS && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50">
              <ImagePlus className="h-4 w-4" aria-hidden /> Add photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setPhotos((ps) => [...ps, file].slice(0, MAX_PHOTOS));
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>
        <p className="mt-1 text-xs text-slate-500">Photos help if something arrived damaged (up to 3, 5 MB each).</p>
      </div>
      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Send request
        </button>
        <button type="button" onClick={onCancel} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Return requests for an order, and the form to start one while the 7-day window is open. */
export function ReturnsSection({ order, className }: { order: Order; className: string }) {
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => {
    clientFetch<Paginated<ReturnRequest>>(`/returns/?order=${order.id}`)
      .then((d) => setReturns(d.results))
      .catch(() => {});
  }, [order.id]);
  useEffect(() => load(), [load]);

  const windowOpen = !!order.returnable_until && new Date(order.returnable_until) > new Date();
  if (!windowOpen && returns.length === 0) return null;

  return (
    <section className={className}>
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
        <RotateCcw className="h-5 w-5 text-slate-400" aria-hidden /> Returns
      </h2>
      {returns.length > 0 && (
        <ul className="mb-4 space-y-3">
          {returns.map((r) => (
            <li key={r.id} className="rounded-xl border border-slate-200 p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{r.reason_label}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${RETURN_STATUS_STYLES[r.status]}`}>{r.status_label}</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">{r.items.map((i) => `${i.quantity} × ${i.product}`).join(", ")}</p>
              {r.staff_note && <p className="mt-2 text-slate-700">{r.staff_note}</p>}
              {r.status === "refunded" && r.refund_amount != null && (
                <p className="mt-1 font-semibold text-emerald-700">Refunded {formatPrice(r.refund_amount, order.currency)}</p>
              )}
            </li>
          ))}
        </ul>
      )}
      {windowOpen &&
        (open ? (
          <ReturnForm order={order} onDone={() => { setOpen(false); load(); }} onCancel={() => setOpen(false)} />
        ) : (
          <>
            <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-brand-600 hover:text-brand-800">
              Request a return
            </button>
            <p className="mt-1 text-xs text-slate-500">
              Until {new Date(order.returnable_until!).toLocaleDateString("en-UG", { day: "numeric", month: "short" })}. Unused items in their original packaging.
            </p>
          </>
        ))}
    </section>
  );
}
