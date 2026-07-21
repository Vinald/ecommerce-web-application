import { ContactForm } from "@/components/marketing/ContactForm";
import { WhatsAppLink } from "@/components/marketing/WhatsAppLink";
import { BUSINESS_SHORT_NAME } from "@/lib/constants";

export const metadata = {
  title: `Contact Us — ${BUSINESS_SHORT_NAME}`,
};

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export default function ContactPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 animate-fade-in-up">
      <h1 className="text-3xl font-bold tracking-tight mb-2">Contact Us</h1>
      <p className="text-sm text-gray-500 mb-8">Kampala, Uganda</p>

      <div className="space-y-6 text-sm leading-relaxed text-gray-700">
        <p>
          Have a question about a product, an order, or a custom project? Reach out and we&apos;ll get back to you.
        </p>

        <ContactForm />

        <div className="space-y-3">
          <WhatsAppLink
            message="Hi! I have a question."
            className="inline-flex items-center gap-2 text-green-600 hover:text-green-700 font-medium transition-colors"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
              <path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3.1.8.8-3-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1-.2.2-.7.8-.8 1-.2.2-.3.2-.5.1-.2-.1-1-.4-1.9-1.2-.7-.6-1.2-1.4-1.3-1.6-.1-.2 0-.4.1-.5.1-.1.2-.3.4-.4.1-.1.2-.2.2-.4.1-.1 0-.3 0-.4 0-.1-.6-1.5-.8-2-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 1.9s.8 2.2 1 2.4c.1.1 1.6 2.5 4 3.5.6.2 1 .4 1.3.5.6.2 1.1.1 1.5.1.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2-.1-.1-.2-.2-.4-.3z" />
            </svg>
            Chat with us on WhatsApp
          </WhatsAppLink>

          {CONTACT_EMAIL && (
            <div>
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-indigo-600 hover:underline font-medium transition-colors">
                {CONTACT_EMAIL}
              </a>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
