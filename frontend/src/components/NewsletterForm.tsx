"use client";

import { useState, type FormEvent } from "react";
import { subscribeNewsletter } from "@/lib/client-api";

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error">("idle");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    try {
      await subscribeNewsletter(email);
      setStatus("done");
      setEmail("");
    } catch {
      setStatus("error");
    }
  }

  if (status === "done") {
    return <p className="text-sm text-gray-400">Thanks for subscribing!</p>;
  }

  return (
    <div>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email address"
          className="min-w-0 flex-1 border rounded-lg px-3 py-1.5 text-sm"
        />
        <button
          type="submit"
          disabled={status === "submitting"}
          className="px-4 py-1.5 text-sm bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg disabled:opacity-50 flex-shrink-0"
        >
          Subscribe
        </button>
      </form>
      {status === "error" && <p className="text-sm text-red-600 mt-1">Something went wrong.</p>}
    </div>
  );
}
