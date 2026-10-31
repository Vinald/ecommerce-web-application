"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function parts(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return { days: Math.floor(total / 86400), h: Math.floor((total % 86400) / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Live "ends in" timer. Refreshes the page when it hits zero so the normal price comes back. */
export function Countdown({ endsAt, className = "" }: { endsAt: string; className?: string }) {
  const router = useRouter();
  const end = new Date(endsAt).getTime();
  // Start as null so server and client render the same markup, then tick on the client.
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= end) {
        clearInterval(timer);
        router.refresh();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [end, router]);

  const { days, h, m, s } = parts(end - (now ?? end));
  const box = "inline-flex min-w-[2ch] justify-center rounded bg-slate-900 px-1.5 py-0.5 font-mono font-bold tabular-nums text-white";
  return (
    <span className={`inline-flex items-center gap-1 text-sm ${className}`} role="timer" aria-label="Time left in the sale">
      {now === null ? (
        <span className={box}>--:--:--</span>
      ) : (
        <>
          {days > 0 && <span className={box}>{days}d</span>}
          <span className={box}>{pad(h)}</span>:<span className={box}>{pad(m)}</span>:<span className={box}>{pad(s)}</span>
        </>
      )}
    </span>
  );
}
