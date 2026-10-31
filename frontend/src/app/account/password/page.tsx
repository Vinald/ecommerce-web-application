"use client";

import { useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { clientFetch } from "@/lib/client-api";
import { OutlinedField, primaryButton } from "@/components/account/ui";

export default function ChangePasswordPage() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;
  // Google-only accounts have no password yet: this page sets one.
  const settingFirst = !user.has_password;
  const mismatch = confirm.length > 0 && confirm !== next;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (next !== confirm) {
      setError("New passwords don't match.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await clientFetch("/users/me/password/", {
        method: "POST",
        body: JSON.stringify({ current_password: current, new_password: next, new_password_confirm: confirm }),
      });
      if (user && settingFirst) updateUser({ ...user, has_password: true });
      setCurrent("");
      setNext("");
      setConfirm("");
      showToast(settingFirst ? "Password set" : "Password changed");
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(
        message.includes("current_password")
          ? "Your current password is incorrect."
          : message.includes("new_password")
            ? "Choose a stronger password: at least 8 characters, not too common, not all numbers."
            : "Couldn't change your password. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const type = show ? "text" : "password";
  const toggle = (
    <button
      type="button"
      onClick={() => setShow((s) => !s)}
      className="pointer-events-auto rounded p-1 hover:text-slate-700"
      aria-label={show ? "Hide passwords" : "Show passwords"}
    >
      {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
    </button>
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white px-5 py-8 sm:px-10">
      <div className="mx-auto max-w-md">
        <h1 className="text-xl font-bold text-slate-900">{settingFirst ? "Set a password" : "Change password"}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {settingFirst
            ? "You sign in with Google. Add a password so you can also sign in with your email."
            : "Use at least 8 characters. Avoid passwords you use on other sites."}
        </p>
        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          {!settingFirst && (
            <OutlinedField
              label="Current password"
              required
              type={type}
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              autoComplete="current-password"
              trailing={toggle}
            />
          )}
          <OutlinedField
            label="New password"
            required
            minLength={8}
            type={type}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
            trailing={settingFirst ? toggle : undefined}
          />
          <OutlinedField
            label="Confirm new password"
            required
            type={type}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            hint={mismatch ? <span className="text-red-600">Passwords don&apos;t match.</span> : undefined}
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={submitting || mismatch} className={`${primaryButton} w-full py-3`}>
            {submitting ? "Saving…" : settingFirst ? "Set password" : "Change password"}
          </button>
        </form>
      </div>
    </section>
  );
}
