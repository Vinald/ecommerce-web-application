"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Copy, Download, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiErrorMessage, clientFetch } from "@/lib/client-api";
import { OutlinedField, primaryButton, secondaryButton } from "@/components/account/ui";
import { BUSINESS_NAME } from "@/lib/constants";
import type { User } from "@/lib/types";

type Status = { enabled: boolean; recovery_codes_left: number; required: boolean };
type Setup = { secret: string; otpauth_url: string; qr_code: string };
type Enabled = { recovery_codes: string[]; access: string; refresh: string; user: User };

function codeError(err: unknown) {
  const text = err instanceof Error ? err.message : "";
  if (text.includes("API error 429")) return "Too many wrong codes. Wait 15 minutes and try again.";
  return apiErrorMessage(err, "code") ?? apiErrorMessage(err) ?? "Something went wrong. Please try again.";
}

export default function TwoStepLoginPage() {
  const { user, startSession, updateUser } = useAuth();
  const { showToast } = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [action, setAction] = useState<"disable" | "new-codes" | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    clientFetch<Status>("/users/me/two-factor/").then(setStatus).catch(() => setError("Couldn't load your settings."));
  }, []);

  if (!user) return null;

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setCode("");
    } catch (err) {
      setError(codeError(err));
    } finally {
      setBusy(false);
    }
  }

  const startSetup = () =>
    run(async () => setSetup(await clientFetch<Setup>("/users/me/two-factor/setup/", { method: "POST" })));

  const confirmSetup = (e: FormEvent) => {
    e.preventDefault();
    return run(async () => {
      const data = await clientFetch<Enabled>("/users/me/two-factor/enable/", {
        method: "POST",
        body: JSON.stringify({ code }),
      });
      // The new tokens count as a two-step sign-in, so staff tools open straight away.
      startSession({ access: data.access, refresh: data.refresh }, data.user);
      setSetup(null);
      setRecoveryCodes(data.recovery_codes);
      setStatus((s) => s && { ...s, enabled: true, recovery_codes_left: data.recovery_codes.length });
      showToast("Two-step login is on");
    });
  };

  const submitAction = (e: FormEvent) => {
    e.preventDefault();
    return run(async () => {
      if (action === "disable") {
        updateUser(await clientFetch<User>("/users/me/two-factor/disable/", { method: "POST", body: JSON.stringify({ code }) }));
        setStatus((s) => s && { ...s, enabled: false, recovery_codes_left: 0 });
        showToast("Two-step login is off");
      } else {
        const data = await clientFetch<{ recovery_codes: string[] }>("/users/me/two-factor/recovery-codes/", {
          method: "POST",
          body: JSON.stringify({ code }),
        });
        setRecoveryCodes(data.recovery_codes);
        setStatus((s) => s && { ...s, recovery_codes_left: data.recovery_codes.length });
      }
      setAction(null);
    });
  };

  const codeField = (label: string, recovery: boolean) => (
    <OutlinedField
      label={label}
      required
      value={code}
      onChange={(e) => setCode(e.target.value)}
      autoComplete="one-time-code"
      inputMode={recovery ? "text" : "numeric"}
      maxLength={recovery ? 11 : 6}
    />
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white px-5 py-8 sm:px-10">
      <div className="mx-auto max-w-lg">
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <ShieldCheck className="h-6 w-6 text-brand-600" aria-hidden /> Two-step login
          {status?.enabled && (
            <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">On</span>
          )}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          After your password (or Google), you also enter a 6-digit code from an authenticator app on your phone. Someone
          who learns your password still can&apos;t get in.
        </p>
        {status?.required && !status.enabled && (
          <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Staff accounts need two-step login to use the dashboard, point of sale and admin.
          </p>
        )}

        {error && (
          <p role="alert" className="mt-4 text-sm text-red-600">
            {error}
          </p>
        )}

        {recoveryCodes && <RecoveryCodes codes={recoveryCodes} onDone={() => setRecoveryCodes(null)} />}

        {!recoveryCodes && status && !status.enabled && !setup && (
          <button type="button" onClick={startSetup} disabled={busy} className={`${primaryButton} mt-8 w-full py-3`}>
            {busy ? "Starting…" : "Turn on two-step login"}
          </button>
        )}

        {setup && (
          <form onSubmit={confirmSetup} className="mt-8 space-y-6">
            <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
              <li>Install an authenticator app, such as Google Authenticator or Microsoft Authenticator.</li>
              <li>In the app, add an account and scan this QR code.</li>
              <li>Enter the 6-digit code the app shows.</li>
            </ol>
            {/* eslint-disable-next-line @next/next/no-img-element -- an inline data: URI, nothing for next/image to optimise */}
            <img
              src={setup.qr_code}
              alt="QR code for your authenticator app"
              className="mx-auto h-48 w-48 rounded-lg border border-slate-200"
            />
            <p className="text-center text-xs text-slate-500">
              Can&apos;t scan it? Type this key instead:
              <br />
              <code className="mt-1 inline-block select-all break-all rounded bg-slate-100 px-2 py-1 text-sm text-slate-800">
                {setup.secret}
              </code>
            </p>
            {codeField("6-digit code", false)}
            <div className="flex gap-3">
              <button type="button" onClick={() => setSetup(null)} className={`${secondaryButton} flex-1`}>
                Cancel
              </button>
              <button type="submit" disabled={busy} className={`${primaryButton} flex-1`}>
                {busy ? "Checking…" : "Turn on"}
              </button>
            </div>
          </form>
        )}

        {!recoveryCodes && status?.enabled && (
          <div className="mt-8 space-y-6">
            <p className="text-sm text-slate-700">
              Recovery codes left: <strong>{status.recovery_codes_left}</strong>
              {status.recovery_codes_left <= 3 && " (make new ones soon)"}
            </p>
            {action ? (
              <form onSubmit={submitAction} className="space-y-4">
                <p className="text-sm text-slate-600">
                  {action === "disable"
                    ? status.required
                      ? "Enter a code to turn it off. You won't be able to use staff tools until you turn it on again."
                      : "Enter a code from your app, or a recovery code, to turn it off."
                    : "Enter a code from your app. Your old recovery codes will stop working."}
                </p>
                {codeField(action === "disable" ? "Code or recovery code" : "6-digit code", action === "disable")}
                <div className="flex gap-3">
                  <button type="button" onClick={() => setAction(null)} className={`${secondaryButton} flex-1`}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className={`${primaryButton} flex-1 ${action === "disable" ? "bg-red-600 hover:bg-red-700" : ""}`}
                  >
                    {busy ? "Checking…" : action === "disable" ? "Turn off" : "Make new codes"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={() => setAction("new-codes")} className={secondaryButton}>
                  New recovery codes
                </button>
                <button
                  type="button"
                  onClick={() => setAction("disable")}
                  className={`${secondaryButton} text-red-600 hover:bg-red-50`}
                >
                  Turn off
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { showToast } = useToast();
  const text = `${BUSINESS_NAME} recovery codes. Each works once.\n\n${codes.join("\n")}\n`;

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "recovery-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mt-8 space-y-4">
      <h2 className="font-semibold text-slate-900">Save your recovery codes</h2>
      <p className="text-sm text-slate-600">
        If you lose your phone, sign in with one of these instead of a code. Each works once. Keep them somewhere safe:
        they won&apos;t be shown again.
      </p>
      <ul className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-4 font-mono text-sm text-slate-800">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(text).then(() => showToast("Copied"))}
          className={secondaryButton}
        >
          <Copy className="h-4 w-4" aria-hidden /> Copy
        </button>
        <button type="button" onClick={download} className={secondaryButton}>
          <Download className="h-4 w-4" aria-hidden /> Download
        </button>
        <button type="button" onClick={onDone} className={`${primaryButton} ml-auto`}>
          I&apos;ve saved them
        </button>
      </div>
    </div>
  );
}
