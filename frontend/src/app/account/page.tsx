"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  ChevronRight,
  Lock,
  LogOut,
  MapPin,
  Package,
  Pencil,
  Plus,
  ShoppingCart,
  Star,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";
import { clientFetch } from "@/lib/client-api";
import { formatPrice } from "@/lib/format";
import type { Address, Order, OrderStatus, Paginated, User } from "@/lib/types";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm transition-shadow focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:bg-slate-50 disabled:text-slate-500";
const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-brand-700 active:scale-[0.98] disabled:opacity-50";
const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50";

const STATUS_STYLES: Record<OrderStatus, string> = {
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  paid: "bg-sky-50 text-sky-700 ring-sky-200",
  fulfilled: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  cancelled: "bg-slate-100 text-slate-600 ring-slate-200",
  refunded: "bg-violet-50 text-violet-700 ring-violet-200",
};

function initials(user: User) {
  const fromName = `${user.first_name?.[0] ?? ""}${user.last_name?.[0] ?? ""}`.trim();
  return (fromName || user.email[0]).toUpperCase();
}

function displayName(user: User) {
  return [user.first_name, user.last_name].filter(Boolean).join(" ") || user.email;
}

function Card({ id, title, action, children }: { id?: string; title: string; action?: ReactNode; children: ReactNode }) {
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

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export default function AccountPage() {
  const { user, loading, logout } = useAuth();
  const { itemCount, clear: clearCart } = useCart();
  const router = useRouter();
  const [orders, setOrders] = useState<Paginated<Order> | null>(null);
  const [addressCount, setAddressCount] = useState(0);

  useEffect(() => {
    if (!loading && !user) router.replace("/login?next=/account");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    clientFetch<Paginated<Order>>("/orders/").then(setOrders).catch(() => {});
  }, [user]);

  if (loading || !user) return null;

  function handleLogout() {
    logout();
    clearCart();
    router.push("/");
  }

  const navItem = "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50";

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 animate-fade-in-up sm:py-8">
      <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Sidebar */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-4 lg:sticky lg:top-36">
          <div className="flex items-center gap-3 border-b border-slate-100 px-1 pb-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-600 text-lg font-bold text-white">
              {initials(user)}
            </span>
            <div className="min-w-0">
              <p className="truncate font-bold text-slate-900">{displayName(user)}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>
          <nav className="mt-3 grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-1" aria-label="Account">
            <a href="#overview" className={navItem}>
              <UserIcon className="h-4 w-4 text-slate-400" aria-hidden /> Overview
            </a>
            <Link href="/orders" className={navItem}>
              <Package className="h-4 w-4 text-slate-400" aria-hidden /> Orders
            </Link>
            <a href="#addresses" className={navItem}>
              <MapPin className="h-4 w-4 text-slate-400" aria-hidden /> Addresses
            </a>
            <button type="button" onClick={handleLogout} className={`${navItem} text-red-600 hover:bg-red-50`}>
              <LogOut className="h-4 w-4" aria-hidden /> Log out
            </button>
          </nav>
        </aside>

        <div className="min-w-0 space-y-6">
          {/* Overview */}
          <section id="overview" className="scroll-mt-40">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Hi, {user.first_name || "there"}
            </h1>
            <p className="mt-1 text-sm text-slate-500">Manage your details, addresses, and orders.</p>
            <div className="mt-5 grid grid-cols-3 gap-3">
              {[
                { label: "Orders", value: orders?.count ?? "–", href: "/orders", Icon: Package },
                { label: "Saved addresses", value: addressCount, href: "#addresses", Icon: MapPin },
                { label: "Items in cart", value: itemCount, href: "/cart", Icon: ShoppingCart },
              ].map(({ label, value, href, Icon }) => (
                <Link
                  key={label}
                  href={href}
                  className="rounded-2xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-soft"
                >
                  <Icon className="h-5 w-5 text-brand-500" aria-hidden />
                  <p className="mt-2 text-2xl font-extrabold text-slate-900">{value}</p>
                  <p className="text-xs text-slate-500">{label}</p>
                </Link>
              ))}
            </div>
          </section>

          <RecentOrders orders={orders?.results ?? null} />
          <ProfileForm user={user} />
          <AddressBook onCountChange={setAddressCount} />
        </div>
      </div>
    </main>
  );
}

function RecentOrders({ orders }: { orders: Order[] | null }) {
  return (
    <Card
      title="Recent orders"
      action={
        <Link href="/orders" className="inline-flex items-center gap-0.5 text-sm font-medium text-brand-600 hover:text-brand-800">
          View all <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      }
    >
      {orders === null ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center py-4 text-center">
          <Package className="h-10 w-10 text-slate-300" aria-hidden />
          <p className="mt-2 font-medium text-slate-700">No orders yet</p>
          <Link href="/shop" className="mt-3 text-sm font-semibold text-brand-600 hover:underline">
            Start shopping
          </Link>
        </div>
      ) : (
        <ul className="-my-2 divide-y divide-slate-100">
          {orders.slice(0, 3).map((o) => (
            <li key={o.id}>
              <Link href={`/orders/${o.id}`} className="flex items-center justify-between gap-4 py-3 hover:opacity-80">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">Order #{o.id.slice(0, 8)}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(o.created_at).toLocaleDateString("en-UG", { day: "numeric", month: "short", year: "numeric" })}
                    {" · "}
                    {o.items.reduce((n, i) => n + i.quantity, 0)} item(s)
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ${STATUS_STYLES[o.status]}`}>
                    {o.status}
                  </span>
                  <span className="hidden text-sm font-bold text-slate-900 sm:inline">
                    {formatPrice(o.total_cents, o.currency)}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function ProfileForm({ user }: { user: User }) {
  const { showToast } = useToast();
  const { updateUser } = useAuth();
  const [firstName, setFirstName] = useState(user.first_name);
  const [lastName, setLastName] = useState(user.last_name);
  const [phone, setPhone] = useState(user.phone_number);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = firstName !== user.first_name || lastName !== user.last_name || phone !== user.phone_number;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const updated = await clientFetch<User>("/users/me/", {
        method: "PATCH",
        body: JSON.stringify({ first_name: firstName, last_name: lastName, phone_number: phone }),
      });
      updateUser(updated);
      showToast("Profile saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card id="profile" title="Personal details">
      <form onSubmit={handleSubmit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name">
            <input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" className={inputClass} />
          </Field>
          <Field label="Last name">
            <input value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" className={inputClass} />
          </Field>
          <Field
            label="Email"
            hint={
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3" aria-hidden /> Your sign-in email can&apos;t be changed here.
              </span>
            }
          >
            <input value={user.email} disabled className={inputClass} />
          </Field>
          <Field label="Phone number" hint="Used by our delivery rider to reach you.">
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 0772 123456"
              autoComplete="tel"
              className={inputClass}
            />
          </Field>
        </div>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
          <button type="submit" disabled={submitting || !dirty} className={primaryButton}>
            {submitting ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </Card>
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

function AddressBook({ onCountChange }: { onCountChange: (count: number) => void }) {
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
    onCountChange(data.count);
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
