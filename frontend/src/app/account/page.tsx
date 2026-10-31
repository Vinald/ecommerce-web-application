"use client";

import { useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { clientFetch } from "@/lib/client-api";
import { GoogleSignInButton, googleSignInConfigured } from "@/components/auth/GoogleSignInButton";
import { OutlinedField, primaryButton } from "@/components/account/ui";
import type { User } from "@/lib/types";

function initials(user: User) {
  const fromName = `${user.first_name?.[0] ?? ""}${user.last_name?.[0] ?? ""}`.trim();
  return (fromName || user.email[0]).toUpperCase();
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.6 10.6 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}

export default function PersonalDetailsPage() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const [firstName, setFirstName] = useState(user?.first_name ?? "");
  const [lastName, setLastName] = useState(user?.last_name ?? "");
  const [phone, setPhone] = useState(user?.phone_number ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [showGoogleConnect, setShowGoogleConnect] = useState(false);

  if (!user) return null; // the layout redirects signed-out visitors

  const dirty = firstName !== user.first_name || lastName !== user.last_name || phone !== user.phone_number;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const updated = await clientFetch<User>("/users/me/", {
        method: "PATCH",
        body: JSON.stringify({ first_name: firstName, last_name: lastName, phone_number: phone }),
      });
      updateUser(updated);
      showToast("Personal details saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your details.");
    } finally {
      setSubmitting(false);
    }
  }

  async function connectGoogle(idToken: string) {
    setGoogleBusy(true);
    try {
      updateUser(await clientFetch<User>("/users/me/google/", { method: "POST", body: JSON.stringify({ id_token: idToken }) }));
      setShowGoogleConnect(false);
      showToast("Google account connected");
    } catch {
      showToast("Couldn't connect that Google account", "error");
    } finally {
      setGoogleBusy(false);
    }
  }

  async function disconnectGoogle() {
    setGoogleBusy(true);
    try {
      updateUser(await clientFetch<User>("/users/me/google/", { method: "DELETE" }));
      showToast("Google account disconnected");
    } catch {
      showToast("Set a password before disconnecting Google", "error");
    } finally {
      setGoogleBusy(false);
    }
  }

  function toggleGoogle() {
    if (user?.google_connected) disconnectGoogle();
    else setShowGoogleConnect((v) => !v);
  }

  const googleOn = user.google_connected;
  const canDisconnect = user.has_password;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white px-5 py-8 sm:px-10">
      <div className="mx-auto max-w-md">
        <div className="mb-8 flex flex-col items-center">
          <span className="flex h-28 w-28 items-center justify-center rounded-full bg-brand-100 text-4xl font-bold text-brand-700 ring-4 ring-brand-50">
            {initials(user)}
          </span>
          <p className="mt-3 text-lg font-bold text-slate-900">
            {[user.first_name, user.last_name].filter(Boolean).join(" ") || "Your profile"}
          </p>
          <p className="text-sm text-slate-500">{user.email}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <OutlinedField label="First name" required maxLength={30} value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" />
          <OutlinedField label="Last name" required maxLength={30} value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" />
          <OutlinedField
            label="Phone number"
            type="tel"
            maxLength={20}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 0772 123456"
            autoComplete="tel"
            hint="Our delivery rider calls this number."
          />
          <OutlinedField
            label="Email"
            value={user.email}
            disabled
            trailing={<Lock className="h-4 w-4" aria-hidden />}
            hint="Your sign-in email can't be changed here."
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={submitting || !dirty} className={`${primaryButton} w-full py-3`}>
            {submitting ? "Saving…" : "Save changes"}
          </button>
        </form>

        <div className="mt-10">
          <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
            👋 Connect your Google account to sign in with one tap.
          </p>
          <div className="mt-3 divide-y divide-slate-100 border-y border-slate-100">
            <div className="flex items-center gap-4 py-4">
              <GoogleMark />
              <div className="min-w-0 flex-1">
                <p className={`font-semibold ${googleOn ? "text-brand-700" : "text-slate-800"}`}>Google</p>
                <p className="text-xs text-slate-500">
                  {!googleSignInConfigured
                    ? "Google sign-in isn't set up on this store yet."
                    : googleOn
                      ? canDisconnect
                        ? "Connected"
                        : "Connected. Set a password before you can disconnect."
                      : "Not connected"}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={googleOn}
                aria-label="Google sign-in"
                onClick={toggleGoogle}
                disabled={googleBusy || !googleSignInConfigured || (googleOn && !canDisconnect)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-40 ${googleOn ? "bg-brand-600" : "bg-slate-300"}`}
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${googleOn ? "left-6" : "left-1"}`}
                />
              </button>
            </div>
            {showGoogleConnect && !googleOn && (
              <div className="flex flex-col items-center gap-2 py-4 animate-fade-in">
                <p className="text-sm text-slate-600">Choose the Google account to connect:</p>
                <GoogleSignInButton onCredential={connectGoogle} />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
