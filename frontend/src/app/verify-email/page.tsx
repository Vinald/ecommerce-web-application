"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { useAuth } from "@/context/AuthContext";
import { apiErrorMessage, clientFetch } from "@/lib/client-api";

function VerifyEmail() {
  const token = useSearchParams().get("token");
  const { user, updateUser } = useAuth();
  const [state, setState] = useState<"working" | "done" | "failed">(token ? "working" : "failed");
  const [message, setMessage] = useState(token ? "" : "This link is missing its code.");
  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true; // the link is single-purpose; don't post it twice (React dev double-runs effects)
    clientFetch<{ email: string }>("/auth/verify-email/", { method: "POST", body: JSON.stringify({ token }) })
      .then(() => setState("done"))
      .catch((err) => {
        setState("failed");
        setMessage(apiErrorMessage(err) ?? "This link is invalid or has expired.");
      });
  }, [token]);

  // Signed in on this device: reflect the confirmed email straight away.
  useEffect(() => {
    if (state === "done" && user && !user.email_verified) updateUser({ ...user, email_verified: true });
  }, [state, user, updateUser]);

  return (
    <AuthLayout>
      <div className="text-center">
        {state === "working" && <Loader2 className="mx-auto h-10 w-10 animate-spin text-brand-600" aria-label="Confirming" />}
        {state === "done" && (
          <>
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" aria-hidden />
            <h1 className="mt-4 text-2xl font-bold tracking-tight">Email confirmed</h1>
            <p className="mt-2 text-slate-500">Thanks! You&apos;ll get order updates and receipts at this address.</p>
            <Link href={user ? "/shop" : "/login"} className="mt-6 inline-block rounded-lg bg-brand-600 px-5 py-2.5 font-semibold text-white hover:bg-brand-700">
              {user ? "Continue shopping" : "Sign in"}
            </Link>
          </>
        )}
        {state === "failed" && (
          <>
            <XCircle className="mx-auto h-12 w-12 text-red-500" aria-hidden />
            <h1 className="mt-4 text-2xl font-bold tracking-tight">We couldn&apos;t confirm your email</h1>
            <p className="mt-2 text-slate-500">{message}</p>
            <Link href={user ? "/account" : "/login"} className="mt-6 inline-block rounded-lg bg-brand-600 px-5 py-2.5 font-semibold text-white hover:bg-brand-700">
              {user ? "Send a new link from your account" : "Sign in to get a new link"}
            </Link>
          </>
        )}
      </div>
    </AuthLayout>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmail />
    </Suspense>
  );
}
