"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { clientFetch } from "@/lib/client-api";
import type { Address, Paginated } from "@/lib/types";
import { Card, Field, inputClass, primaryButton, secondaryButton } from "@/components/account/ui";

const emptyAddressForm = {
  line1: "",
  line2: "",
  city: "",
  region: "",
  postal_code: "",
  country: "UG",
  is_default: false,
};

type AddressFormValues = typeof emptyAddressForm;

export function AddressBook({ onCountChange }: { onCountChange?: (count: number) => void }) {
  const { showToast } = useToast();
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  // null = no form shown, "new" = adding, a number = editing that address's id
  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState<AddressFormValues>(emptyAddressForm);
  const [error, setError] = useState<string | null>(null);

  const loadAddresses = useCallback(async () => {
    const data = await clientFetch<Paginated<Address>>("/users/addresses/");
    setAddresses(data.results);
    onCountChange?.(data.count);
  }, [onCountChange]);

  useEffect(() => {
    loadAddresses().catch(() => setAddresses([]));
  }, [loadAddresses]);

  function startAdd() {
    setForm({ ...emptyAddressForm, is_default: (addresses ?? []).length === 0 });
    setError(null);
    setEditingId("new");
  }

  function startEdit(address: Address) {
    setForm({
      line1: address.line1,
      line2: address.line2,
      city: address.city,
      region: address.region,
      postal_code: address.postal_code,
      country: address.country,
      is_default: address.is_default,
    });
    setError(null);
    setEditingId(address.id);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (editingId === "new") {
        await clientFetch("/users/addresses/", { method: "POST", body: JSON.stringify(form) });
      } else {
        await clientFetch(`/users/addresses/${editingId}/`, { method: "PATCH", body: JSON.stringify(form) });
      }
      setEditingId(null);
      await loadAddresses();
      showToast("Address saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save address.");
    }
  }

  async function handleDelete(id: number) {
    await clientFetch(`/users/addresses/${id}/`, { method: "DELETE" });
    setConfirmDeleteId(null);
    if (editingId === id) setEditingId(null);
    await loadAddresses();
    showToast("Address removed");
  }

  async function makeDefault(address: Address) {
    await clientFetch(`/users/addresses/${address.id}/`, { method: "PATCH", body: JSON.stringify({ is_default: true }) });
    await loadAddresses();
    showToast("Default address updated");
  }

  return (
    <Card
      id="addresses"
      title="Address book"
      action={
        editingId !== "new" && (
          <button type="button" onClick={startAdd} className={`${secondaryButton} py-2`}>
            <Plus className="h-4 w-4" aria-hidden /> Add address
          </button>
        )
      }
    >
      {editingId === "new" && (
        <div className="mb-6 rounded-xl border border-brand-200 bg-brand-50/40 p-4 sm:p-5 animate-fade-in-up">
          <p className="mb-4 font-semibold text-slate-900">New address</p>
          <AddressForm
            form={form}
            setForm={setForm}
            error={error}
            onSubmit={handleSubmit}
            onCancel={() => setEditingId(null)}
            submitLabel="Save address"
          />
        </div>
      )}

      {addresses === null ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : addresses.length === 0 && editingId !== "new" ? (
        <div className="flex flex-col items-center py-6 text-center">
          <MapPin className="h-10 w-10 text-slate-300" aria-hidden />
          <p className="mt-2 font-medium text-slate-700">No saved addresses yet</p>
          <p className="mt-1 text-sm text-slate-500">Add one to check out faster.</p>
          <button type="button" onClick={startAdd} className={`${primaryButton} mt-4`}>
            <Plus className="h-4 w-4" aria-hidden /> Add your first address
          </button>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {addresses.map((a) =>
            editingId === a.id ? (
              <li key={a.id} className="rounded-xl border border-brand-200 bg-brand-50/40 p-4 md:col-span-2">
                <p className="mb-4 font-semibold text-slate-900">Edit address</p>
                <AddressForm
                  form={form}
                  setForm={setForm}
                  error={error}
                  onSubmit={handleSubmit}
                  onCancel={() => setEditingId(null)}
                  submitLabel="Save changes"
                />
              </li>
            ) : (
              <li
                key={a.id}
                className={`flex flex-col rounded-xl border p-4 ${a.is_default ? "border-brand-300 ring-1 ring-brand-200" : "border-slate-200"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                  <address className="flex-1 text-sm not-italic leading-relaxed text-slate-700">
                    {a.line1}
                    {a.line2 && <>, {a.line2}</>}
                    <br />
                    {[a.city, a.region, a.postal_code].filter(Boolean).join(", ")}
                    <br />
                    {a.country}
                  </address>
                  {a.is_default && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                      <Star className="h-3 w-3" aria-hidden /> Default
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-sm">
                  {confirmDeleteId === a.id ? (
                    <>
                      <span className="text-slate-600">Remove this address?</span>
                      <button
                        type="button"
                        onClick={() => handleDelete(a.id)}
                        className="rounded-md bg-red-600 px-3 py-1 font-semibold text-white hover:bg-red-700"
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-md px-3 py-1 font-medium text-slate-600 hover:bg-slate-100"
                      >
                        Keep
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => startEdit(a)}
                        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(a.id)}
                        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-slate-500 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove
                      </button>
                      {!a.is_default && (
                        <button
                          type="button"
                          onClick={() => makeDefault(a)}
                          className="ml-auto rounded-md px-2 py-1 font-medium text-brand-600 hover:bg-brand-50"
                        >
                          Set as default
                        </button>
                      )}
                    </>
                  )}
                </div>
              </li>
            )
          )}
        </ul>
      )}
    </Card>
  );
}

function AddressForm({
  form,
  setForm,
  error,
  onSubmit,
  onCancel,
  submitLabel,
}: {
  form: AddressFormValues;
  setForm: (form: AddressFormValues) => void;
  error: string | null;
  onSubmit: (e: FormEvent) => void;
  onCancel: () => void;
  submitLabel: string;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Street address">
        <input
          required
          placeholder="e.g. Plot 22 Bombo Road"
          value={form.line1}
          onChange={(e) => setForm({ ...form, line1: e.target.value })}
          autoComplete="address-line1"
          className={inputClass}
        />
      </Field>
      <Field label="Apartment, building, landmark (optional)">
        <input
          value={form.line2}
          onChange={(e) => setForm({ ...form, line2: e.target.value })}
          autoComplete="address-line2"
          className={inputClass}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="City / town">
          <input
            required
            placeholder="e.g. Kampala"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            autoComplete="address-level2"
            className={inputClass}
          />
        </Field>
        <Field label="Region (optional)">
          <input
            placeholder="e.g. Central Region"
            value={form.region}
            onChange={(e) => setForm({ ...form, region: e.target.value })}
            autoComplete="address-level1"
            className={inputClass}
          />
        </Field>
        <Field label="Postal code (optional)">
          <input
            value={form.postal_code}
            onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
            autoComplete="postal-code"
            className={inputClass}
          />
        </Field>
        <Field label="Country code" hint="Two letters, e.g. UG">
          <input
            required
            maxLength={2}
            value={form.country}
            onChange={(e) => setForm({ ...form, country: e.target.value.toUpperCase() })}
            autoComplete="country"
            className={inputClass}
          />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={form.is_default}
          onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
          className="h-4 w-4 accent-brand-600"
        />
        Use as my default delivery address
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Cancel
        </button>
        <button type="submit" className={primaryButton}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
