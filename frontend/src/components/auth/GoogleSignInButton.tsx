"use client";

import { useEffect, useRef } from "react";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

/** False until NEXT_PUBLIC_GOOGLE_CLIENT_ID is set (see README: Google Sign-In setup). */
export const googleSignInConfigured = Boolean(GOOGLE_CLIENT_ID);
const SCRIPT_ID = "google-identity-services";

type GoogleCredentialResponse = { credential: string };

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: GoogleCredentialResponse) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: { theme?: string; size?: string; width?: number }
          ) => void;
        };
      };
    };
  }
}

/**
 * Renders nothing if NEXT_PUBLIC_GOOGLE_CLIENT_ID isn't set, mirroring how
 * checkout degrades gracefully without a Stripe key configured.
 */
export function GoogleSignInButton({ onCredential }: { onCredential: (idToken: string) => void }) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const onCredentialRef = useRef(onCredential);
  onCredentialRef.current = onCredential;

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    function render() {
      if (!window.google || !buttonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID!,
        callback: (response) => onCredentialRef.current(response.credential),
      });
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: "outline",
        size: "large",
        width: 320,
      });
    }

    if (window.google) {
      render();
      return;
    }

    const existing = document.getElementById(SCRIPT_ID);
    if (existing) {
      existing.addEventListener("load", render);
      return () => existing.removeEventListener("load", render);
    }

    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = render;
    document.body.appendChild(script);
  }, []);

  if (!GOOGLE_CLIENT_ID) {
    // Dev-only hint so a missing button doesn't look like a bug; production stays clean.
    if (process.env.NODE_ENV !== "development") return null;
    return (
      <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2 text-center text-xs text-slate-500">
        Google sign-in is off. Set <code>NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_ID</code> to enable it
        (see README).
      </p>
    );
  }

  return <div ref={buttonRef} className="flex justify-center" />;
}
