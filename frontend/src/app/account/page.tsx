"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { clientFetch } from "@/lib/client-api";
import type { Address, Paginated, User } from "@/lib/types";

export default function AccountPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login?next=/account");
  }, [loading, user, router]);

  if (loading || !user) return null;

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 space-y-10">
      <h1 className="text-2xl font-semibold">Your account</h1>
      <ProfileForm user={user} />
      <AddressBook />
    </main>
  );
}

function ProfileForm({ user }: { user: User }) {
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <h2 className="text-lg font-semibold mb-4">Profile</h2>
      <form onSubmit={handleSubmit} className="space-y-3 max-w-sm">
        <div className="grid grid-cols-2 gap-3">
          <input
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="First name"
            className="border rounded-lg px-3 py-2"
          />
          <input
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Last name"
            className="border rounded-lg px-3 py-2"
          />
        </div>
        <input value={user.email} disabled className="w-full border rounded-lg px-3 py-2 bg-gray-50 text-gray-500" />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone number"
          className="w-full border rounded-lg px-3 py-2"
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        {saved && <p className="text-sm text-green-600">Saved.</p>}
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-2.5 bg-black text-white rounded-lg disabled:opacity-50"
        >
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

function AddressBook() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyAddressForm);
  const [error, setError] = useState<string | null>(null);

  async function loadAddresses() {
    const data = await clientFetch<Paginated<Address>>("/users/addresses/");
    setAddresses(data.results);
  }

  useEffect(() => {
    loadAddresses().catch(() => {});
  }, []);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await clientFetch("/users/addresses/", { method: "POST", body: JSON.stringify(form) });
      setForm(emptyAddressForm);
      setShowForm(false);
      await loadAddresses();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save address.");
    }
  }

  async function handleDelete(id: number) {
    await clientFetch(`/users/addresses/${id}/`, { method: "DELETE" });
    await loadAddresses();
  }

  return (
    <section>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Addresses</h2>
        <button onClick={() => setShowForm((s) => !s)} className="text-sm underline">
          {showForm ? "Cancel" : "Add address"}
        </button>
      </div>

      <ul className="space-y-3 mb-4">
        {addresses.map((a) => (
          <li key={a.id} className="flex items-center justify-between border rounded-lg px-4 py-3 text-sm">
            <span>
              {a.line1}, {a.city}, {a.country} {a.is_default && <span className="text-gray-400">(default)</span>}
            </span>
            <button onClick={() => handleDelete(a.id)} className="text-gray-500 underline">
              Remove
            </button>
          </li>
        ))}
        {addresses.length === 0 && <p className="text-sm text-gray-500">No saved addresses.</p>}
      </ul>

      {showForm && (
        <form onSubmit={handleAdd} className="space-y-3 max-w-sm">
          <input
            required
            placeholder="Address line 1"
            value={form.line1}
            onChange={(e) => setForm({ ...form, line1: e.target.value })}
            className="w-full border rounded-lg px-3 py-2"
          />
          <input
            placeholder="Address line 2 (optional)"
            value={form.line2}
            onChange={(e) => setForm({ ...form, line2: e.target.value })}
            className="w-full border rounded-lg px-3 py-2"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="border rounded-lg px-3 py-2"
            />
            <input
              placeholder="Region/State"
              value={form.region}
              onChange={(e) => setForm({ ...form, region: e.target.value })}
              className="border rounded-lg px-3 py-2"
            />
            <input
              required
              placeholder="Postal code"
              value={form.postal_code}
              onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
              className="border rounded-lg px-3 py-2"
            />
            <input
              required
              placeholder="Country (e.g. UG)"
              maxLength={2}
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value.toUpperCase() })}
              className="border rounded-lg px-3 py-2"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.is_default}
              onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
            />
            Set as default
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" className="px-6 py-2.5 bg-black text-white rounded-lg">
            Save address
          </button>
        </form>
      )}
    </section>
  );
}
