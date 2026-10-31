"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AlertTriangle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";
import { clientFetch } from "@/lib/client-api";
import { OutlinedField } from "@/components/account/ui";

export default function DeleteAccountPage() {
  const { user, logout } = useAuth();
  const { clear: clearCart } = useCart();
  const { showToast } = useToast();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;
  const needsPassword = user.has_password;
  const ready = needsPassword ? password.length > 0 : confirm === "DELETE";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await clientFetch("/users/me/delete/", { method: "POST", body: JSON.stringify({ password, confirm }) });
      logout();
      clearCart();
      showToast("Your account has been deleted");
      router.push("/");
    } catch {
      setError(needsPassword ? "That password is incorrect." : 'Type "DELETE" to confirm.');
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white px-5 py-8 sm:px-10">
      <div className="mx-auto max-w-md">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <AlertTriangle className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-xl font-bold text-slate-900">Delete my account permanently</h1>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
          <li>Your name, phone number, saved addresses, and sign-in methods are removed.</li>
          <li>You won&apos;t be able to sign in again with this account.</li>
          <li>Past orders are kept without your personal details, for our accounting records.</li>
        </ul>
        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          {needsPassword ? (
            <OutlinedField
              label="Enter your password to confirm"
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          ) : (
            <OutlinedField
              label='Type "DELETE" to confirm'
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="off"
            />
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={!ready || submitting}
            className="w-full rounded-lg bg-red-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-40"
          >
            {submitting ? "Deleting…" : "Delete my account"}
          </button>
        </form>
      </div>
    </section>
  );
}
