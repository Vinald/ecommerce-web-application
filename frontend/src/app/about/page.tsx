import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, MessageCircle, PackageCheck, RotateCcw, ShoppingBag, Truck } from "lucide-react";
import { getBrands, getCategories, getProducts } from "@/lib/api";
import { departments } from "@/lib/categories";
import { CategoryTile } from "@/components/product/CategoryTile";
import { WhatsAppLink } from "@/components/marketing/WhatsAppLink";
import { BUSINESS_NAME, BUSINESS_SHORT_NAME } from "@/lib/constants";

export const metadata = {
  title: `About Us | ${BUSINESS_SHORT_NAME}`,
  description: `${BUSINESS_NAME}: an online store in Kampala delivering phones, electronics, fashion, home essentials and more across Uganda.`,
};

const VALUES = [
  { Icon: BadgeCheck, title: "Genuine products", text: "We stock real brands and check what we sell, so what arrives is what you ordered." },
  { Icon: Truck, title: "Delivered across Uganda", text: "Home delivery to your area, or collect from a pickup point. Fees are shown before you pay." },
  { Icon: RotateCcw, title: "7-day returns", text: "Changed your mind? Unused items in their original packaging can come back within 7 days." },
  { Icon: MessageCircle, title: "Real people to talk to", text: "Questions before or after you buy? Message us and we'll help you choose." },
];

const STEPS = [
  { Icon: ShoppingBag, title: "Order online", text: "Browse, add to cart, and choose delivery or pickup at checkout." },
  { Icon: PackageCheck, title: "We confirm and pack", text: "We confirm your order and pack it. Track every step in My orders." },
  { Icon: Truck, title: "Delivered or collected", text: "Your order comes to your door, or waits for you at your pickup point." },
];

async function storeStats() {
  try {
    const [products, categories, brands] = await Promise.all([getProducts(), getCategories(), getBrands()]);
    return { products: products.count, departments: departments(categories.results), brands: brands.count };
  } catch {
    return null; // API unreachable (e.g. during a build): render the page without live numbers
  }
}

export default async function AboutPage() {
  const stats = await storeStats();

  return (
    <main className="animate-fade-in-up">
      <section className="relative overflow-hidden bg-brand-950 text-white">
        <Image src="/images/about-hero.jpg" alt="" fill priority sizes="100vw" className="object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-r from-brand-950 via-brand-950/85 to-brand-900/40" />
        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <p className="text-sm font-semibold uppercase tracking-wide text-accent-300">About {BUSINESS_SHORT_NAME}</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Everything you need, delivered across Uganda
          </h1>
          <p className="mt-4 max-w-xl text-lg text-brand-100">
            {BUSINESS_NAME} is an online store based in Kampala. We bring phones, electronics, fashion, home essentials,
            groceries, and more into one place, so you can shop from home instead of moving from shop to shop.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 rounded-lg bg-accent-500 px-6 py-3 font-semibold text-white transition-colors hover:bg-accent-600"
            >
              Start shopping <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link href="/contact" className="inline-flex items-center rounded-lg border border-white/30 px-6 py-3 font-semibold hover:bg-white/10">
              Contact us
            </Link>
          </div>
        </div>
      </section>

      {stats && stats.products > 0 && (
        <section className="border-b border-slate-200 bg-white">
          <dl className="mx-auto grid max-w-6xl grid-cols-3 divide-x divide-slate-200 px-4 py-8 text-center">
            {[
              { value: stats.products.toLocaleString("en-UG"), label: "Products" },
              { value: stats.departments.length, label: "Departments" },
              { value: stats.brands, label: "Brands" },
            ].map(({ value, label }) => (
              <div key={label} className="flex flex-col-reverse px-2">
                <dt className="text-sm text-slate-500">{label}</dt>
                <dd className="text-3xl font-extrabold text-brand-700 sm:text-4xl">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <div className="mx-auto max-w-6xl space-y-16 px-4 py-14">
        <section>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Why shop with us</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map(({ Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-slate-200 bg-white p-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-4 font-bold text-slate-900">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">How it works</h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {STEPS.map(({ Icon, title, text }, i) => (
              <li key={title} className="relative rounded-2xl border border-slate-200 bg-white p-6">
                <span className="absolute right-5 top-4 text-5xl font-extrabold text-slate-100" aria-hidden>
                  {i + 1}
                </span>
                <Icon className="relative h-7 w-7 text-accent-500" aria-hidden />
                <h3 className="relative mt-4 text-lg font-bold text-slate-900">{title}</h3>
                <p className="relative mt-1 text-sm leading-relaxed text-slate-600">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        {stats && stats.departments.length > 0 && (
          <section>
            <div className="flex items-end justify-between gap-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">What we sell</h2>
              <Link href="/shop" className="text-sm font-medium text-brand-600 hover:text-brand-800">
                Browse everything
              </Link>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {stats.departments.map((c) => (
                <CategoryTile key={c.id} category={c} />
              ))}
            </div>
          </section>
        )}

        <section className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-gradient-to-r from-brand-700 to-brand-900 p-8 text-white sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold">Have a question?</h2>
            <p className="mt-1 text-brand-100">We&apos;re happy to help you find the right product.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <WhatsAppLink
              message="Hi! I have a question."
              className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 font-semibold text-brand-800 hover:bg-brand-50"
            >
              <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp us
            </WhatsAppLink>
            <Link href="/contact" className="inline-flex items-center rounded-lg border border-white/40 px-5 py-2.5 font-semibold hover:bg-white/10">
              Contact us
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
