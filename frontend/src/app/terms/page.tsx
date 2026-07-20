import Link from "next/link";
import { BUSINESS_SHORT_NAME } from "@/lib/constants";

export const metadata = {
  title: `Terms of Service — ${BUSINESS_SHORT_NAME}`,
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 animate-fade-in-up">
      <h1 className="text-3xl font-bold tracking-tight mb-2">Terms of Service</h1>
      <p className="text-sm text-gray-500 mb-8">Last updated: July 19, 2026</p>

      <div className="space-y-8 text-sm leading-relaxed text-gray-700">
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">1. Acceptance of these Terms</h2>
          <p>
            These Terms of Service (&quot;Terms&quot;) govern your access to and use of {BUSINESS_SHORT_NAME}{" "}
            (&quot;we&quot;, &quot;us&quot;, &quot;our&quot;), an online electronics retailer operating in
            Uganda. By creating an
            account, browsing the site, or placing an order, you agree to be bound by these Terms and by our{" "}
            <Link href="/privacy" className="underline hover:text-indigo-600 transition-colors">
              Privacy Policy
            </Link>
            . If you do not agree, please do not use the site.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">2. Eligibility</h2>
          <p>
            You must be at least 18 years old, or the age of majority in your jurisdiction, to create an account
            or place an order. By registering, you confirm that you meet this requirement and that the
            information you provide is accurate and current.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">3. Accounts</h2>
          <p>
            You are responsible for maintaining the confidentiality of your login credentials and for all
            activity under your account. Notify us immediately if you suspect unauthorized use of your account.
            We reserve the right to suspend or terminate accounts that violate these Terms or that we reasonably
            believe are being used fraudulently.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">4. Products, Pricing &amp; Descriptions</h2>
          <p>
            All prices are listed in Ugandan Shillings (UGX) and are subject to change without notice. We make
            reasonable efforts to describe products — including development boards, sensors, modules, and other
            electronic components — accurately, but specifications are often supplied by manufacturers and may
            change. You are responsible for confirming that a component is compatible with your intended project
            before purchase; we are not liable for incompatibility between products.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">5. Orders &amp; Payment</h2>
          <p>
            When you place an order, you are making an offer to purchase the listed items at the listed price.
            We may refuse or cancel any order, including for suspected fraud, pricing errors, or stock
            unavailability. Payments are processed securely by Stripe; we do not store your card details on our
            servers. An order is confirmed once payment has been successfully authorized.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">6. Shipping &amp; Delivery</h2>
          <p>
            We aim to dispatch orders promptly once payment is confirmed. Delivery timeframes are estimates only
            and may vary depending on your location within Uganda. Risk of loss and title to items pass to you
            upon delivery to the shipping address you provided.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">7. Returns &amp; Warranty</h2>
          <p>
            Unopened, unused items may be returned within 7 days of delivery. Because electronic components can
            be damaged by improper handling, wiring, or power delivery, opened or used items are only eligible
            for return or replacement if they are dead-on-arrival or defective, and are reported within 7 days of
            delivery. Where a product carries a manufacturer warranty, we will assist in facilitating that
            warranty claim.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">8. Prohibited Use</h2>
          <p>
            You agree not to use the site for any unlawful purpose, to interfere with its operation, or to
            attempt to gain unauthorized access to any account, system, or network connected to it.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">9. Intellectual Property</h2>
          <p>
            All content on this site — including text, graphics, logos, and product descriptions — is owned by
            or licensed to us and may not be reproduced without permission.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">10. Limitation of Liability</h2>
          <p>
            To the fullest extent permitted by law, we are not liable for indirect, incidental, or consequential
            damages arising from your use of the site or products purchased through it, including damage caused
            by misuse of electronic components. Our total liability for any claim is limited to the amount you
            paid for the relevant order.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">11. Governing Law</h2>
          <p>
            These Terms are governed by the laws of the Republic of Uganda. Any disputes arising from these
            Terms or your use of the site will be subject to the exclusive jurisdiction of the courts of Uganda.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">12. Changes to these Terms</h2>
          <p>
            We may update these Terms from time to time. Continued use of the site after changes take effect
            constitutes acceptance of the revised Terms.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">13. Contact</h2>
          <p>Questions about these Terms can be sent to support@shop.example.</p>
        </section>
      </div>
    </main>
  );
}
