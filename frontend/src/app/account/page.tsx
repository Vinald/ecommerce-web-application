"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { clientFetch } from "@/lib/client-api";
import type { Address, Paginated, User } from "@/lib/types";

const inputClass =
  "border rounded-lg px-3 py-2 transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500";
const buttonClass =
  "px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-all duration-150 active:scale-[0.98] hover:shadow-soft disabled:opacity-50";
const linkButtonClass = "text-gray-500 underline hover:text-indigo-600 transition-colors";

export default function AccountPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login?next=/account");
  }, [loading, user, router]);

  if (loading || !user) return null;

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 space-y-10 animate-fade-in-up">
      <h1 className="text-3xl font-bold tracking-tight">Your account</h1>
      <ProfileForm user={user} />
      <AddressBook />
    </main>
  );
}

function ProfileForm({ user }: { user: User }) {
  const { showToast } = useToast();
  const [firstName, setFirstName] = useState(user.first_name);
  const [lastName, setLastName] = useState(user.last_name);
  const [phone, setPhone] = useState(user.phone_number);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSaved(false);
    try {
      await clientFetch("/users/me/", {
        method: "PATCH",
        body: JSON.stringify({ first_name: firstName, last_name: lastName, phone_number: phone }),
      });
      setSaved(true);
      showToast("Profile saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <h2 className="text-xl font-semibold tracking-tight mb-4">Profile</h2>
      <form onSubmit={handleSubmit} className="space-y-3 max-w-sm">
        <div className="grid grid-cols-2 gap-3">
          <input
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="First name"
            className={inputClass}
          />
          <input
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Last name"
            className={inputClass}
          />
        </div>
        <input value={user.email} disabled className={`w-full ${inputClass} bg-gray-50 text-gray-500`} />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone number"
          className={`w-full ${inputClass}`}
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        {saved && <p className="text-sm text-green-600">Saved.</p>}
        <button type="submit" disabled={submitting} className={buttonClass}>
          {submitting ? "Saving..." : "Save changes"}
        </button>
      </form>
    </section>
  );
}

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

function AddressBook() {
  const { showToast } = useToast();
  const [addresses, setAddresses] = useState<Address[]>([]);
  // null = no form shown, "new" = adding, a number = editing that address's id
  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const [form, setForm] = useState<AddressFormValues>(emptyAddressForm);
  const [error, setError] = useState<string | null>(null);

  async function loadAddresses() {
    const data = await clientFetch<Paginated<Address>>("/users/addresses/");
    setAddresses(data.results);
  }

  useEffect(() => {
    loadAddresses().catch(() => {});
  }, []);

  function startAdd() {
    setForm(emptyAddressForm);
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
    if (editingId === id) setEditingId(null);
    await loadAddresses();
    showToast("Address removed");
  }

  return (
    <section>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold tracking-tight">Addresses</h2>
        <button onClick={() => (editingId === "new" ? setEditingId(null) : startAdd())} className={linkButtonClass}>
          {editingId === "new" ? "Cancel" : "Add address"}
        </button>
      </div>

      <ul className="space-y-3 mb-4">
        {addresses.map((a) => (
          <li
            key={a.id}
            className="border rounded-lg px-4 py-3 text-sm transition-all duration-200 hover:shadow-soft"
          >
            <div className="flex items-center justify-between">
              <span>
                {a.line1}, {a.city}, {a.country} {a.is_default && <span className="text-gray-400">(default)</span>}
              </span>
              <div className="flex items-center gap-3">
                <button onClick={() => (editingId === a.id ? setEditingId(null) : startEdit(a))} className={linkButtonClass}>
                  {editingId === a.id ? "Cancel" : "Edit"}
                </button>
                <button onClick={() => handleDelete(a.id)} className={`${linkButtonClass} hover:text-red-600`}>
                  Remove
                </button>
              </div>
            </div>
            {editingId === a.id && (
              <div className="mt-3 animate-fade-in-up">
                <AddressForm form={form} setForm={setForm} error={error} onSubmit={handleSubmit} submitLabel="Save changes" />
              </div>
            )}
          </li>
        ))}
        {addresses.length === 0 && <p className="text-sm text-gray-500">No saved addresses.</p>}
      </ul>

      {editingId === "new" && (
        <div className="animate-fade-in-up">
          <AddressForm form={form} setForm={setForm} error={error} onSubmit={handleSubmit} submitLabel="Save address" />
        </div>
      )}
    </section>
  );
}

function AddressForm({
  form,
  setForm,
  error,
  onSubmit,
  submitLabel,
}: {
  form: AddressFormValues;
  setForm: (form: AddressFormValues) => void;
  error: string | null;
  onSubmit: (e: FormEvent) => void;
  submitLabel: string;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-3 max-w-sm">
      <input
        required
        placeholder="Address line 1"
        value={form.line1}
        onChange={(e) => setForm({ ...form, line1: e.target.value })}
        className={`w-full ${inputClass}`}
      />
      <input
        placeholder="Address line 2 (optional)"
        value={form.line2}
        onChange={(e) => setForm({ ...form, line2: e.target.value })}
        className={`w-full ${inputClass}`}
      />
      <div className="grid grid-cols-2 gap-3">
        <input
          required
          placeholder="City"
          value={form.city}
          onChange={(e) => setForm({ ...form, city: e.target.value })}
          className={inputClass}
        />
        <input
          placeholder="Region/State"
          value={form.region}
          onChange={(e) => setForm({ ...form, region: e.target.value })}
          className={inputClass}
        />
        <input
          required
          placeholder="Postal code"
          value={form.postal_code}
          onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
          className={inputClass}
        />
        <input
          required
          placeholder="Country (e.g. UG)"
          maxLength={2}
          value={form.country}
          onChange={(e) => setForm({ ...form, country: e.target.value.toUpperCase() })}
          className={inputClass}
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.is_default}
          onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
          className="accent-indigo-600"
        />
        Set as default
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" className={buttonClass}>
        {submitLabel}
      </button>
    </form>
  );
}
