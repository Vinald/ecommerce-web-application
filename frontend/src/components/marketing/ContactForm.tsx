"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { submitContactMessage, type ContactTopic } from "@/lib/client-api";

const TOPICS: { value: ContactTopic; label: string }[] = [
  { value: "order", label: "My order" },
  { value: "delivery", label: "Delivery" },
  { value: "returns", label: "Returns & refunds" },
  { value: "product", label: "A product" },
  { value: "other", label: "Something else" },
];

const field =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm transition-shadow focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

export function ContactForm() {
  const [topic, setTopic] = useState<ContactTopic>("order");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [orderReference, setOrderReference] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error" | "rate_limited">("idle");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    try {
      await submitContactMessage({ topic, name, email, phone, order_reference: orderReference, message });
      setStatus("done");
    } catch (err) {
      setStatus(err instanceof Error && err.message === "rate_limited" ? "rate_limited" : "error");
    }
  }

  if (status === "done") {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50 px-6 py-10 text-center animate-fade-in-up">
        <CheckCircle2 className="h-12 w-12 text-emerald-500" aria-hidden />
        <p className="mt-3 text-lg font-bold text-slate-900">Message sent</p>
        <p className="mt-1 max-w-sm text-sm text-slate-600">
          Thanks, {name.split(" ")[0] || "there"}! We&apos;ll reply to <span className="font-medium">{email}</span> as soon as we can.
        </p>
        <button
          type="button"
          onClick={() => {
            setMessage("");
            setOrderReference("");
            setStatus("idle");
          }}
          className="mt-5 text-sm font-semibold text-brand-600 hover:text-brand-800"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-700">What&apos;s it about?</legend>
        <div className="flex flex-wrap gap-2">
          {TOPICS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setTopic(t.value)}
              aria-pressed={topic === t.value}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                topic === t.value
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:border-brand-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-slate-700">Your name</span>
          <input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={field} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-slate-700">Email</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={field} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-slate-700">
            Phone <span className="font-normal text-slate-400">(optional)</span>
          </span>
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="e.g. 0772 123456" className={field} />
        </label>
        {(topic === "order" || topic === "delivery" || topic === "returns") && (
          <label className="block animate-fade-in">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">
              Order number <span className="font-normal text-slate-400">(optional)</span>
            </span>
            <input value={orderReference} onChange={(e) => setOrderReference(e.target.value)} placeholder="e.g. 1a2b3c4d" maxLength={40} className={field} />
          </label>
        )}
      </div>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-700">Message</span>
        <textarea
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={5}
          maxLength={4000}
          placeholder="How can we help?"
          className={field}
        />
      </label>

      {status === "error" && <p className="text-sm text-red-600">Something went wrong. Please try again, or reach us on WhatsApp.</p>}
      {status === "rate_limited" && (
        <p className="text-sm text-red-600">You&apos;ve sent several messages already. Please wait a while before sending another.</p>
      )}

      <button
        type="submit"
        disabled={status === "submitting"}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-6 py-3 text-sm font-semibold text-white transition-all hover:bg-brand-700 active:scale-[0.98] disabled:opacity-60 sm:w-auto"
      >
        {status === "submitting" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
        {status === "submitting" ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
