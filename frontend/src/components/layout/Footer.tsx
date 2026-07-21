"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NewsletterForm } from "@/components/marketing/NewsletterForm";
import { WhatsAppLink } from "@/components/marketing/WhatsAppLink";
import { BUSINESS_NAME, BUSINESS_SHORT_NAME } from "@/lib/constants";

const HIDDEN_ON = ["/login", "/register", "/forgot-password", "/reset-password"];

export function Footer() {
  const pathname = usePathname();
  if (HIDDEN_ON.includes(pathname)) return null;

  return (
    <footer className="print:hidden border-t mt-16 bg-gray-50">
      <div className="mx-auto max-w-6xl px-4 py-10 grid sm:grid-cols-2 md:grid-cols-4 gap-8">
        <div>
          <p className="text-lg font-semibold text-indigo-600 mb-2">{BUSINESS_SHORT_NAME}</p>
          <p className="text-sm text-gray-500 mb-3">
            Development boards, sensors, and embedded electronics for makers and engineers in Uganda.
          </p>
          <WhatsAppLink
            message="Hi! I have a question about your products."
            className="text-sm text-green-600 hover:underline"
          >
            Chat with us on WhatsApp
          </WhatsAppLink>
        </div>

        <div>
          <p className="text-sm font-semibold text-gray-900 mb-3">Quick links</p>
          <ul className="space-y-2 text-sm text-gray-500">
            <li>
              <Link href="/" className="transition-colors hover:text-indigo-600">
                Home
              </Link>
            </li>
            <li>
              <Link href="/about" className="transition-colors hover:text-indigo-600">
                About Us
              </Link>
            </li>
            <li>
              <Link href="/contact" className="transition-colors hover:text-indigo-600">
                Contact Us
              </Link>
            </li>
            <li>
              <Link href="/cart" className="transition-colors hover:text-indigo-600">
                Cart
              </Link>
            </li>
            <li>
              <Link href="/orders" className="transition-colors hover:text-indigo-600">
                Orders
              </Link>
            </li>
            <li>
              <Link href="/account" className="transition-colors hover:text-indigo-600">
                Account
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-sm font-semibold text-gray-900 mb-3">Legal</p>
          <ul className="space-y-2 text-sm text-gray-500">
            <li>
              <Link href="/terms" className="transition-colors hover:text-indigo-600">
                Terms of Service
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="transition-colors hover:text-indigo-600">
                Privacy Policy
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-sm font-semibold text-gray-900 mb-3">Newsletter</p>
          <p className="text-sm text-gray-500 mb-3">Get updates on new products and restocks.</p>
          <NewsletterForm />
        </div>
      </div>

      <div className="border-t">
        <div className="mx-auto max-w-6xl px-4 py-4 text-sm text-gray-500">
          &copy; {new Date().getFullYear()} {BUSINESS_NAME}. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
