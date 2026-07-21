"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { requestPasswordReset } from "@/lib/client-api";
import { AuthLayout } from "@/components/layout/AuthLayout";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await requestPasswordReset(email);
    } finally {
      // Always show the same confirmation, whether or not the email matched
      // an account — the backend responds identically either way.
      setSubmitted(true);
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <AuthLayout>
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight mb-4">Check your email</h1>
          <p className="text-gray-500">
            If an account exists for <span className="font-medium">{email}</span>, we&apos;ve sent a
            password reset link.
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-bold tracking-tight mb-6">Forgot your password?</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full px-6 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-lg disabled:opacity-50 transition-all duration-150 active:scale-[0.98] hover:shadow-soft"
        >
          {submitting ? "Sending..." : "Send reset link"}
        </button>
      </form>
      <p className="text-sm text-gray-500 mt-4">
        <Link href="/login" className="underline hover:text-indigo-600 transition-colors">
          Back to log in
        </Link>
      </p>
    </AuthLayout>
  );
}
