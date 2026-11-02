"use client";

import { useState, type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

/** Second step of sign-in for accounts with two-step login: a code from the authenticator app, or a recovery code. */
export function TwoFactorStep({ challenge, onDone, onCancel }: { challenge: string; onDone: () => void; onCancel: () => void }) {
  const { completeTwoFactor } = useAuth();
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await completeTwoFactor(challenge, code);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That code didn't work.");
      setCode("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <ShieldCheck className="mb-4 h-10 w-10 text-brand-600" aria-hidden />
      <h1 className="text-2xl font-bold tracking-tight">Two-step login</h1>
      <p className="mt-2 text-sm text-gray-500">
        {useRecovery
          ? "Enter one of the recovery codes you saved when you set up two-step login. Each code works once."
          : "Open your authenticator app and enter the 6-digit code for this store."}
      </p>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="two-factor-code" className="mb-1 block text-sm font-medium">
            {useRecovery ? "Recovery code" : "Code"}
          </label>
          <input
            id="two-factor-code"
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="one-time-code"
            inputMode={useRecovery ? "text" : "numeric"}
            maxLength={useRecovery ? 11 : 6}
            placeholder={useRecovery ? "xxxxx-xxxxx" : "123456"}
            className="w-full rounded-lg border px-3 py-2 text-lg tracking-widest transition-shadow focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-brand-600 px-6 py-3 text-white transition-all duration-150 hover:bg-brand-700 hover:shadow-soft active:scale-[0.98] disabled:opacity-50"
        >
          {submitting ? "Checking..." : "Verify"}
        </button>
      </form>
      <div className="mt-4 flex justify-between text-sm text-gray-500">
        <button
          type="button"
          onClick={() => {
            setUseRecovery((r) => !r);
            setCode("");
            setError(null);
          }}
          className="underline transition-colors hover:text-brand-600"
        >
          {useRecovery ? "Use the authenticator app" : "Lost your phone? Use a recovery code"}
        </button>
        <button type="button" onClick={onCancel} className="underline transition-colors hover:text-brand-600">
          Back
        </button>
      </div>
    </div>
  );
}
