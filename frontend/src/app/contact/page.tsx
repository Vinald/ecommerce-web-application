import Link from "next/link";
import { ChevronDown, Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { ContactForm } from "@/components/marketing/ContactForm";
import { WhatsAppLink } from "@/components/marketing/WhatsAppLink";
import { BUSINESS_HOURS, BUSINESS_SHORT_NAME, CONTACT_EMAIL, CONTACT_PHONE } from "@/lib/constants";

export const metadata = {
  title: `Contact Us | ${BUSINESS_SHORT_NAME}`,
  description: `Questions about an order, delivery, or a product? Get in touch with ${BUSINESS_SHORT_NAME}.`,
};

const FAQS = [
  {
    q: "How do I track my order?",
    a: (
      <>
        Sign in and open <Link href="/orders" className="font-medium text-brand-600 hover:underline">My orders</Link>. Each order shows
        a timeline from placed to delivered.
      </>
    ),
  },
  {
    q: "How much is delivery and how long does it take?",
    a: "We deliver across Uganda. The fee and estimated delivery time for your area are shown at checkout before you pay. You can also collect from a pickup point.",
  },
  {
    q: "How can I pay?",
    a: "The payment options available for your order are shown at checkout, and may include mobile money, cash on delivery or pickup, card, and bank transfer.",
  },
  {
    q: "Can I return an item?",
    a: "Unused items in their original packaging can be returned within 7 days of delivery. Send us a message with your order number to start a return.",
  },
  {
    q: "Can I cancel my order?",
    a: "Yes, until it's packed, as long as it hasn't been paid. Open the order in My orders and choose Cancel order. For paid orders, contact us and we'll help.",
  },
];

export default function ContactPage() {
  const channels = [
    CONTACT_PHONE && { Icon: Phone, title: "Call us", detail: CONTACT_PHONE, href: `tel:${CONTACT_PHONE.replace(/\s/g, "")}` },
    CONTACT_EMAIL && { Icon: Mail, title: "Email", detail: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` },
    { Icon: MapPin, title: "Based in", detail: "Kampala, Uganda" },
    BUSINESS_HOURS && { Icon: Clock, title: "Opening hours", detail: BUSINESS_HOURS },
  ].filter(Boolean) as { Icon: typeof Phone; title: string; detail: string; href?: string }[];

  return (
    <main className="animate-fade-in-up">
      <section className="bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 text-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
          <p className="text-sm font-semibold uppercase tracking-wide text-accent-300">Contact us</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">How can we help?</h1>
          <p className="mt-3 max-w-xl text-brand-100">
            Questions about an order, delivery, a product, or a return? Send us a message and we&apos;ll get back to you.
          </p>
          <WhatsAppLink
            message="Hi! I have a question."
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-green-500 px-5 py-3 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-green-600"
          >
            <MessageCircle className="h-5 w-5" aria-hidden /> Chat with us on WhatsApp
          </WhatsAppLink>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
            <h2 className="mb-6 text-xl font-bold text-slate-900">Send us a message</h2>
            <ContactForm />
          </section>

          <aside className="space-y-3">
            {channels.map(({ Icon, title, detail, href }) => {
              const body = (
                <>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</span>
                    <span className="block truncate font-semibold text-slate-900">{detail}</span>
                  </span>
                </>
              );
              const card = "flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4";
              return href ? (
                <a key={title} href={href} className={`${card} transition-shadow hover:shadow-soft`}>
                  {body}
                </a>
              ) : (
                <div key={title} className={card}>
                  {body}
                </div>
              );
            })}
          </aside>
        </div>

        <section className="mt-12">
          <h2 className="mb-5 text-2xl font-bold tracking-tight text-slate-900">Frequently asked questions</h2>
          <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {FAQS.map(({ q, a }) => (
              <details key={q} className="group px-5 py-4 sm:px-6 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900">
                  {q}
                  <ChevronDown className="h-5 w-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
