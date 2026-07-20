import Link from "next/link";
import { BUSINESS_SHORT_NAME } from "@/lib/constants";

export const metadata = {
  title: `Privacy Policy — ${BUSINESS_SHORT_NAME}`,
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 animate-fade-in-up">
      <h1 className="text-3xl font-bold tracking-tight mb-2">Privacy Policy</h1>
      <p className="text-sm text-gray-500 mb-8">Last updated: July 19, 2026</p>

      <div className="space-y-8 text-sm leading-relaxed text-gray-700">
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">1. Introduction</h2>
          <p>
            This Privacy Policy explains what information {BUSINESS_SHORT_NAME} (&quot;we&quot;, &quot;us&quot;,
            &quot;our&quot;) collects when you use this site, how we use it, and the choices you have. It should
            be read together
            with our{" "}
            <Link href="/terms" className="underline hover:text-indigo-600 transition-colors">
              Terms of Service
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">2. Information We Collect</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <span className="font-medium">Account information:</span> first and last name, email address, and
              optional phone number when you register.
            </li>
            <li>
              <span className="font-medium">Shipping addresses:</span> address details you save to your account
              or enter at checkout.
            </li>
            <li>
              <span className="font-medium">Order information:</span> items purchased, quantities, prices, and
              order status.
            </li>
            <li>
              <span className="font-medium">Payment information:</span> processed entirely by Stripe, our
              third-party payment processor. We never receive or store your full card number, expiry, or CVC.
            </li>
            <li>
              <span className="font-medium">Local device storage:</span> your shopping cart and sign-in session
              (access and refresh tokens) are stored in your browser&apos;s local storage so you stay signed in
              and your cart persists between visits. This data stays on your device and is not transmitted to us
              except when needed to complete an action you take (e.g. placing an order).
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">3. How We Use Information</h2>
          <p>We use the information above to:</p>
          <ul className="list-disc pl-5 space-y-1 mt-1">
            <li>Create and manage your account</li>
            <li>Process and fulfill orders, including shipping and payment confirmation</li>
            <li>Communicate with you about orders, account activity, or support requests</li>
            <li>Maintain the security of the site and prevent fraud</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">4. Cookies &amp; Local Storage</h2>
          <p>
            We use browser local storage — not tracking cookies — to keep you signed in and to remember your
            cart contents. You can clear this at any time by clearing your browser&apos;s site data, though doing
            so will sign you out and empty your cart.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">5. Sharing of Information</h2>
          <p>
            We do not sell your personal information. We share the minimum necessary information with:
          </p>
          <ul className="list-disc pl-5 space-y-1 mt-1">
            <li>
              <span className="font-medium">Stripe</span>, to process payments securely, and
            </li>
            <li>
              delivery partners, to fulfill and ship your orders.
            </li>
          </ul>
          <p className="mt-1">
            We may also disclose information where required by law or to protect the rights, property, or
            safety of {BUSINESS_SHORT_NAME}, our users, or the public.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">6. Data Retention</h2>
          <p>
            We retain account and order information for as long as your account is active and as needed to
            comply with legal, accounting, or reporting obligations. You may request deletion of your account as
            described below.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">7. Your Rights</h2>
          <p>
            You can review and update your profile and saved addresses at any time from your account page. To
            request a copy of your data, a correction, or deletion of your account, contact us using the details
            below.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">8. Data Security</h2>
          <p>
            We use industry-standard measures, including encrypted connections and token-based authentication,
            to protect your information. No method of transmission or storage is 100% secure, and we cannot
            guarantee absolute security.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">9. Children&apos;s Privacy</h2>
          <p>This site is not directed at children under 18, and we do not knowingly collect their information.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">10. Changes to this Policy</h2>
          <p>
            We may update this Privacy Policy from time to time. Material changes will be reflected by updating
            the &quot;Last updated&quot; date above.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">11. Contact</h2>
          <p>Questions about this Privacy Policy can be sent to support@shop.example.</p>
        </section>
      </div>
    </main>
  );
}
