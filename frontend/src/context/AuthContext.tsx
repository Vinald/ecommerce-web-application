"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { clearTokens, clientFetch, getStoredTokens, storeTokens } from "@/lib/client-api";
import type { User } from "@/lib/types";

// Runs in the browser, so it needs a browser-reachable URL, not the
// container-internal one Server Components use (see lib/api.ts).
const API_URL = process.env.NEXT_PUBLIC_BROWSER_API_URL || "http://localhost:8000/api/v1";

type RegisterInput = {
  email: string;
  password: string;
  password_confirm: string;
  first_name: string;
  last_name: string;
};

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
  /** Replace the signed-in user after a profile update. */
  updateUser: (user: User) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { access } = getStoredTokens();
    if (!access) {
      setLoading(false);
      return;
    }
    clientFetch<User>("/users/me/")
      .then(setUser)
      .catch(() => clearTokens())
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string) {
    const res = await fetch(`${API_URL}/auth/token/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error("Invalid email or password.");
    const data = await res.json();
    storeTokens({ access: data.access, refresh: data.refresh });
    setUser(await clientFetch<User>("/users/me/"));
  }

  async function loginWithGoogle(idToken: string) {
    const res = await fetch(`${API_URL}/auth/google/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id_token: idToken }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.detail ?? "Google sign-in failed.");
    }
    const data = await res.json();
    storeTokens({ access: data.access, refresh: data.refresh });
    setUser(data.user);
  }

  async function register(input: RegisterInput) {
    const res = await fetch(`${API_URL}/auth/register/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const message = Object.values(body).flat().join(" ");
      throw new Error(message || "Registration failed.");
    }
    const data = await res.json();
    storeTokens({ access: data.access, refresh: data.refresh });
    setUser(data.user);
  }

  function logout() {
    clearTokens();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithGoogle, register, logout, updateUser: setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
