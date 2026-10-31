"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { RETURN_STATUS_STYLES } from "@/components/returns/ReturnsSection";
import { apiErrorMessage } from "@/lib/client-api";
import { RETURN_ACTION_LABELS, fetchStaffReturns, moveReturn, shortId, type StaffReturn } from "@/lib/dashboard";
import { formatPrice } from "@/lib/format";
import type { ReturnStatus } from "@/lib/types";

const TABS = [
  { value: "open", label: "Needs attention" },
  { value: "requested", label: "Requested" },
  { value: "approved", label: "Approved" },
  { value: "received", label: "Received" },
  { value: "refunded", label: "Refunded" },
  { value: "rejected", label: "Rejected" },
  { value: "", label: "All" },
];

function ReturnCard({ r, onChanged }: { r: StaffReturn; onChanged: () => void }) {
  const { showToast } = useToast();
  const [note, setNote] = useState("");
  const [refund, setRefund] = useState(String(r.items_value));
  const [busy, setBusy] = useState(false);

  async function move(status: ReturnStatus) {
    setBusy(true);
    try {
      await moveReturn(r.id, {
        status,
        note,
        ...(status === "refunded" ? { refund_amount: Number(refund) || 0 } : {}),
      });
      showToast(`Return ${RETURN_ACTION_LABELS[status].toLowerCase()}`);
      onChanged();
    } catch (err) {
      showToast(apiErrorMessage(err) ?? "That didn't work. Refresh and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/dashboard/orders/${r.order}`} className="font-mono font-semibold text-brand-700 hover:underline">{shortId(r.order)}</Link>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${RETURN_STATUS_STYLES[r.status]}`}>{r.status_label}</span>
        <span className="text-sm text-slate-500">{new Date(r.created_at).toLocaleDateString("en-UG", { day: "numeric", month: "short" })}</span>
        <span className="ml-auto text-sm text-slate-600">{r.customer.name || r.customer.email}</span>
      </div>
      <p className="mt-3 text-sm font-medium text-slate-800">{r.reason_label}</p>
      {r.details && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{r.details}</p>}
      <ul className="mt-2 text-sm text-slate-700">
        {r.items.map((i) => (
          <li key={i.order_item}>{i.quantity} × {i.product} <span className="text-slate-500">({formatPrice(i.unit_price, "UGX")} each)</span></li>
        ))}
      </ul>
      {r.photos.length > 0 && (
        <div className="mt-3 flex gap-2">
          {r.photos.map((src) => (
            <a key={src} href={src} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="Customer photo" className="h-20 w-20 rounded-lg border border-slate-200 object-cover" />
            </a>
          ))}
        </div>
      )}
      {r.staff_note && <p className="mt-3 text-sm text-slate-500">Note to customer: {r.staff_note}</p>}
      {r.refund_amount != null && <p className="mt-1 text-sm font-semibold text-emerald-700">Refunded {formatPrice(r.refund_amount, "UGX")}</p>}

      {r.next_statuses.length > 0 && (
        <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} placeholder="Note to the customer (optional, emailed)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          {r.next_statuses.includes("refunded") && (
            <label className="flex items-center gap-2 text-sm">
              Refund amount (UGX)
              <input type="number" min={0} value={refund} onChange={(e) => setRefund(e.target.value)} className="w-40 rounded-lg border border-slate-300 px-3 py-1.5" />
              <span className="text-xs text-slate-500">Send the money first (mobile money, cash or card dashboard), then record it.</span>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            {r.next_statuses.map((s) => (
              <button
                key={s}
                type="button"
                disabled={busy}
                onClick={() => move(s)}
                className={
                  s === "rejected"
                    ? "rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                    : "rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                }
              >
                {RETURN_ACTION_LABELS[s]}
              </button>
            ))}
          </div>
        </div>
      )}
    </li>
  );
}

export default function DashboardReturnsPage() {
  const [status, setStatus] = useState("open");
  const [returns, setReturns] = useState<StaffReturn[] | null>(null);

  const load = useCallback(() => {
    fetchStaffReturns(status).then((d) => setReturns(d.results)).catch(() => setReturns([]));
  }, [status]);
  useEffect(() => load(), [load]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Returns</h1>
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.value || "all"}
            type="button"
            onClick={() => { setReturns(null); setStatus(t.value); }}
            className={`shrink-0 border-b-2 px-3 py-2 text-sm font-medium ${status === t.value ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {!returns ? (
        <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-slate-400" aria-label="Loading" />
      ) : returns.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">No returns here.</p>
      ) : (
        <ul className="space-y-4">
          {returns.map((r) => (
            <ReturnCard key={r.id} r={r} onChanged={load} />
          ))}
        </ul>
      )}
    </div>
  );
}
