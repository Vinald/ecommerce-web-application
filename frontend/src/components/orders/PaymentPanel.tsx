"use client";

import { useEffect, useRef, useState } from "react";
import { Building2, CheckCircle2, Loader2, PartyPopper, Smartphone, XCircle } from "lucide-react";
import { fetchPaymentStatus, startPayment } from "@/lib/client-api";
import { formatPrice } from "@/lib/format";
import type { Order } from "@/lib/types";

const POLL_MS = 4000;
const POLL_LIMIT_MS = 3 * 60 * 1000;

/**
 * What the customer should do next about paying for this order: a thank-you
 * note right after checkout, bank details for transfers, a live "approve on
 * your phone" state for mobile money (polls until confirmed), and retry.
 */
export function PaymentPanel({ order, justPlaced, onPaid }: { order: Order; justPlaced: boolean; onPaid: () => void }) {
  const payment = order.payment;
  const unpaid = order.payment_status !== "paid" && order.status !== "cancelled";
  const momoPending = unpaid && payment?.method === "mobile_money" && payment.status === "requires_action";
  const momoFailed = unpaid && payment?.method === "mobile_money" && payment.status === "failed";

  const [polling, setPolling] = useState(momoPending);
  const [timedOut, setTimedOut] = useState(false);
  const started = useRef(Date.now());

  // Poll while a mobile money payment is waiting for the customer's approval.
  useEffect(() => {
    if (!polling) return;
    const timer = setInterval(async () => {
      if (Date.now() - started.current > POLL_LIMIT_MS) {
        setPolling(false);
        setTimedOut(true);
        return;
      }
      try {
        const s = await fetchPaymentStatus(order.id);
        if (s.payment_status === "paid") {
          setPolling(false);
          onPaid();
        } else if (s.payment?.status === "failed") {
          setPolling(false);
          onPaid(); // refetch so the failure reason shows
        }
      } catch {
        // transient; keep polling
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [polling, order.id, onPaid]);

  const box = "rounded-2xl border p-5 sm:p-6";

  return (
    <div className="space-y-4">
      {justPlaced && order.payment_status !== "paid" && !momoPending && (
        <div className={`${box} border-emerald-200 bg-emerald-50`}>
          <p className="flex items-center gap-2 text-lg font-bold text-emerald-800">
            <PartyPopper className="h-5 w-5" aria-hidden /> Thank you! Your order is placed.
          </p>
          <p className="mt-1 text-sm text-emerald-900">
            {payment?.method === "cash_on_delivery" &&
              `We'll call ${order.contact_phone || "you"} to confirm, then deliver. Pay the rider in cash or mobile money when it arrives.`}
            {payment?.method === "pay_at_pickup" &&
              `We'll let you know when it's ready at ${order.pickup_station_detail?.name ?? "your pickup station"}. Pay when you collect it.`}
            {payment?.method === "bank_transfer" && "Transfer the total using the details below. We'll confirm your order once the money arrives."}
            {!payment && "We've received your order."}
          </p>
        </div>
      )}
      {justPlaced && order.payment_status === "paid" && (
        <div className={`${box} border-emerald-200 bg-emerald-50`}>
          <p className="flex items-center gap-2 text-lg font-bold text-emerald-800">
            <CheckCircle2 className="h-5 w-5" aria-hidden /> Payment received. Thank you!
          </p>
          <p className="mt-1 text-sm text-emerald-900">We&apos;re preparing your order. Track it below.</p>
        </div>
      )}

      {unpaid && payment?.instructions && (
        <div className={`${box} border-brand-200 bg-white`}>
          <p className="flex items-center gap-2 font-bold text-slate-900">
            <Building2 className="h-5 w-5 text-brand-600" aria-hidden /> Bank transfer details
          </p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            {[
              ["Bank", payment.instructions.bank_name],
              ["Account name", payment.instructions.account_name],
              ["Account number", payment.instructions.account_number],
              ["Branch", payment.instructions.branch],
              ["SWIFT", payment.instructions.swift_code],
              ["Amount", formatPrice(Number(payment.instructions.amount), order.currency)],
              ["Reference", payment.instructions.reference],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className={`font-semibold text-slate-900 ${label === "Reference" ? "font-mono text-brand-700" : ""}`}>{value}</dd>
                </div>
              ))}
          </dl>
          <p className="mt-3 text-xs text-slate-500">Use the reference so we can match your payment to this order.</p>
        </div>
      )}

      {momoPending && polling && (
        <div className={`${box} border-brand-200 bg-brand-50`}>
          <p className="flex items-center gap-2 font-bold text-brand-800">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Waiting for your mobile money approval
          </p>
          <p className="mt-1 text-sm text-brand-900">
            Approve the {payment?.network === "AIRTEL" ? "Airtel Money" : "MTN MoMo"} prompt on your phone. This page updates
            automatically once the payment is confirmed.
          </p>
        </div>
      )}

      {(momoFailed || (momoPending && timedOut)) && <MobileMoneyRetry order={order} failed={momoFailed} onStarted={onPaid} />}
    </div>
  );
}

function MobileMoneyRetry({ order, failed, onStarted }: { order: Order; failed: boolean; onStarted: () => void }) {
  const [phone, setPhone] = useState(order.contact_phone || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function retry() {
    setBusy(true);
    setError(null);
    try {
      const result = await startPayment({ order_id: order.id, method: "mobile_money", phone_number: phone });
      if (result.redirect_url) {
        window.location.href = result.redirect_url;
        return;
      }
      onStarted();
    } catch {
      setError("Couldn't start the payment. Check the number and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-6">
      <p className="flex items-center gap-2 font-bold text-amber-900">
        {failed ? <XCircle className="h-5 w-5" aria-hidden /> : <Smartphone className="h-5 w-5" aria-hidden />}
        {failed ? "The mobile money payment didn't go through" : "We haven't received the payment yet"}
      </p>
      {failed && order.payment?.failure_reason && <p className="mt-1 text-sm text-amber-900">{order.payment.failure_reason}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="0772 123456"
          className="min-w-0 flex-1 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={retry}
          disabled={busy || !phone}
          className="inline-flex items-center gap-2 rounded-lg bg-accent-500 px-4 py-2 text-sm font-semibold text-white hover:bg-accent-600 disabled:opacity-50"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Try again
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
