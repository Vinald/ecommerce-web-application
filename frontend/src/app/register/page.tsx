"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { TwoFactorStep } from "@/components/auth/TwoFactorStep";

export default function RegisterPage() {
  const { register, loginWithGoogle } = useAuth();
  const router = useRouter();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // "Sign up with Google" on an existing account that has two-step login.
  const [challenge, setChallenge] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (password !== passwordConfirm) {
      setError("Passwords don't match.");
      return;
    }
    if (!agreed) {
      setError("You must agree to the Terms of Service and Privacy Policy to continue.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await register({ email, password, password_confirm: passwordConfirm, first_name: firstName, last_name: lastName });
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleCredential(idToken: string) {
    if (!agreed) {
      setError("You must agree to the Terms of Service and Privacy Policy to continue.");
      return;
    }
    setError(null);
    try {
      const { twoFactorChallenge } = await loginWithGoogle(idToken);
      if (twoFactorChallenge) setChallenge(twoFactorChallenge);
      else router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
    }
  }

  if (challenge) {
    return (
      <AuthLayout>
        <TwoFactorStep challenge={challenge} onDone={() => router.push("/")} onCancel={() => setChallenge(null)} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-bold tracking-tight mb-6">Create an account</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="register-first-name" className="block text-sm font-medium mb-1">First name</label>
            <input
            id="register-first-name"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
            />
          </div>
          <div>
            <label htmlFor="register-last-name" className="block text-sm font-medium mb-1">Last name</label>
            <input
            id="register-last-name"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
            />
          </div>
        </div>
        <div>
          <label htmlFor="register-email" className="block text-sm font-medium mb-1">Email</label>
          <input
            id="register-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
          />
        </div>
        <div>
          <label htmlFor="register-password" className="block text-sm font-medium mb-1">Password</label>
          <input
            id="register-password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            className="w-full border rounded-lg px-3 py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
          />
          <p className="mt-1 text-xs text-gray-500">At least 8 characters.</p>
        </div>
        <div>
          <label htmlFor="register-password-confirm" className="block text-sm font-medium mb-1">Confirm password</label>
          <input
            id="register-password-confirm"
            type="password"
            required
            value={passwordConfirm}
            onChange={(e) => setPasswordConfirm(e.target.value)}
            autoComplete="new-password"
            aria-invalid={passwordConfirm.length > 0 && passwordConfirm !== password}
            className={`w-full border rounded-lg px-3 py-2 transition-shadow focus:outline-none focus:ring-2 ${
              passwordConfirm && passwordConfirm !== password
                ? "border-red-400 focus:ring-red-400/40"
                : "focus:ring-brand-500 focus:border-brand-500"
            }`}
          />
          {passwordConfirm && passwordConfirm !== password && (
            <p className="mt-1 text-xs text-red-600">Passwords don&apos;t match.</p>
          )}
          {passwordConfirm && passwordConfirm === password && (
            <p className="mt-1 text-xs text-emerald-700">Passwords match.</p>
          )}
        </div>
        <label className="flex items-start gap-2 text-sm text-gray-600">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 accent-brand-600"
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" target="_blank" className="underline hover:text-brand-600 transition-colors">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" target="_blank" className="underline hover:text-brand-600 transition-colors">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={submitting || !agreed}
          className="w-full px-6 py-3 bg-gradient-to-r from-brand-600 to-brand-600 hover:from-brand-700 hover:to-brand-700 text-white rounded-lg disabled:opacity-50 transition-all duration-150 active:scale-[0.98] hover:shadow-soft"
        >
          {submitting ? "Creating account..." : "Create account"}
        </button>
      </form>
      <div className={`mt-4 transition-opacity ${agreed ? "" : "opacity-50 pointer-events-none"}`}>
        <GoogleSignInButton onCredential={handleGoogleCredential} />
      </div>
      <p className="text-sm text-gray-500 mt-4">
        Already have an account?{" "}
        <Link href="/login" className="underline hover:text-brand-600 transition-colors">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
