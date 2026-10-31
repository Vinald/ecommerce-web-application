"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MailWarning, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiErrorMessage, clientFetch } from "@/lib/client-api";

const DISMISS_KEY = "verify_email_banner_dismissed";

/** Nudges signed-in customers with an unconfirmed email. Dismissible for the browser session. */
export function VerifyEmailBanner() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const pathname = usePathname();
  const [dismissed, setDismissed] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  if (!user || user.email_verified || dismissed || pathname.startsWith("/verify-email") || pathname.startsWith("/pos")) return null;

  async function resend() {
    setSending(true);
    try {
      const res = await clientFetch<{ detail: string }>("/auth/verify-email/resend/", { method: "POST" });
      showToast(res.detail);
    } catch (err) {
      showToast(apiErrorMessage(err) ?? "Couldn't send the link. Try again in a minute.", "error");
    } finally {
      setSending(false);
    }
  }

  function dismiss() {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // private mode; it just comes back on the next page load
    }
  }

  return (
    <div className="border-b border-amber-200 bg-amber-50 print:hidden">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 text-sm text-amber-900">
        <MailWarning className="h-4 w-4 shrink-0" aria-hidden />
        <p className="flex-1">
          Confirm your email ({user.email}) so order updates and receipts reach you.{" "}
          <button type="button" onClick={resend} disabled={sending} className="font-semibold underline underline-offset-2 hover:text-amber-700 disabled:opacity-50">
            {sending ? "Sending…" : "Resend link"}
          </button>
        </p>
        <button type="button" onClick={dismiss} className="rounded p-1 hover:bg-amber-100" aria-label="Dismiss">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
