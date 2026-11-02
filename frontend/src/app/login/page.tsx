"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { TwoFactorStep } from "@/components/auth/TwoFactorStep";

function LoginForm() {
  const { login, loginWithGoogle } = useAuth();
  const router = useRouter();
  const rawNext = useSearchParams().get("next");
  // Only allow same-origin relative paths. An absolute or protocol-relative
  // URL here would let ?next= redirect a logged-in user off-site (phishing).
  const next = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Set when the account has two-step login: the password was right, now we need a code.
  const [challenge, setChallenge] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { twoFactorChallenge } = await login(email, password);
      if (twoFactorChallenge) setChallenge(twoFactorChallenge);
      else router.push(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleCredential(idToken: string) {
    setError(null);
    try {
      const { twoFactorChallenge } = await loginWithGoogle(idToken);
      if (twoFactorChallenge) setChallenge(twoFactorChallenge);
      else router.push(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
    }
  }

  if (challenge) {
    return (
      <AuthLayout>
        <TwoFactorStep
          challenge={challenge}
          onDone={() => router.push(next)}
          onCancel={() => {
            setChallenge(null);
            setPassword("");
          }}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-bold tracking-tight mb-6">Log in</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-sm font-medium mb-1">Email</label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="login-password" className="block text-sm font-medium">Password</label>
            <Link
              href="/forgot-password"
              className="text-sm text-gray-500 underline hover:text-brand-600 transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={submitting}
          className="w-full px-6 py-3 bg-gradient-to-r from-brand-600 to-brand-600 hover:from-brand-700 hover:to-brand-700 text-white rounded-lg disabled:opacity-50 transition-all duration-150 active:scale-[0.98] hover:shadow-soft"
        >
          {submitting ? "Logging in..." : "Log in"}
        </button>
      </form>
      <div className="mt-4">
        <GoogleSignInButton onCredential={handleGoogleCredential} />
      </div>
      <p className="text-sm text-gray-500 mt-4">
        No account?{" "}
        <Link href="/register" className="underline hover:text-brand-600 transition-colors">
          Sign up
        </Link>
      </p>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
