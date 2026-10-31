import type { InputHTMLAttributes, ReactNode } from "react";

export const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm transition-shadow focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:bg-slate-50 disabled:text-slate-500";
export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-brand-700 active:scale-[0.98] disabled:opacity-50";
export const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50";

export function Card({ id, title, action, children }: { id?: string; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-40 rounded-2xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        {action}
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

/**
 * Outlined input with the label sitting on the border (Jiji/Material style)
 * and an optional character counter.
 */
export function OutlinedField({
  label,
  hint,
  required,
  maxLength,
  value,
  trailing,
  ...input
}: {
  label: string;
  hint?: ReactNode;
  value: string;
  trailing?: ReactNode;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value">) {
  return (
    <div>
      {maxLength && (
        <p className="mb-1 text-right text-[11px] text-slate-400" aria-hidden>
          {value.length} / {maxLength}
        </p>
      )}
      <label className="group relative block">
        <span className="absolute -top-2 left-3 bg-white px-1 text-xs font-medium text-brand-600 group-focus-within:text-brand-700">
          {label}
          {required && <span className="text-red-500"> *</span>}
        </span>
        <input
          {...input}
          value={value}
          required={required}
          maxLength={maxLength}
          className={`w-full rounded-lg border border-slate-300 bg-white px-4 pb-3 pt-3.5 text-[15px] ${trailing ? "pr-11" : ""} text-slate-900 transition-shadow focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/25 disabled:bg-slate-50 disabled:text-slate-500`}
        />
        {trailing && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{trailing}</span>}
      </label>
      {hint && <p className="mt-1 px-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
