"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { confirmPasswordReset } from "@/lib/client-api";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const uid = searchParams.get("uid");
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!uid || !token) return;
    setError(null);
    setSubmitting(true);
    try {
      await confirmPasswordReset(uid, token, password);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "This reset link is invalid or has expired.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!uid || !token) {
    return (
      <main className="mx-auto max-w-sm px-4 py-16 text-center animate-fade-in-up">
        <h1 className="text-2xl font-bold tracking-tight mb-4">Invalid reset link</h1>
        <p className="text-gray-500 mb-6">
          This password reset link is missing required information. Request a new one below.
        </p>
        <Link href="/forgot-password" className="underline hover:text-indigo-600 transition-colors">
          Request a new link
        </Link>
      </main>
    );
  }

  if (done) {
    return (
      <main className="mx-auto max-w-sm px-4 py-16 text-center animate-fade-in-up">
        <h1 className="text-2xl font-bold tracking-tight mb-4">Password reset</h1>
        <p className="text-gray-500 mb-6">You can now log in with your new password.</p>
        <Link href="/login" className="underline hover:text-indigo-600 transition-colors">
          Log in
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-sm px-4 py-16 animate-fade-in-up">
      <div className="border rounded-xl p-8 shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight mb-6">Reset your password</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">New password</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg disabled:opacity-50 transition-all duration-150 active:scale-[0.98] hover:shadow-soft"
          >
            {submitting ? "Resetting..." : "Reset password"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
