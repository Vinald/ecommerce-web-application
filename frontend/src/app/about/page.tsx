import Image from "next/image";
import { TrustBadges } from "@/components/product/TrustBadges";
import { BUSINESS_NAME, BUSINESS_SHORT_NAME } from "@/lib/constants";

export const metadata = {
  title: `About Us | ${BUSINESS_SHORT_NAME}`,
};

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 animate-fade-in-up">
      <div className="relative w-full aspect-[16/6] rounded-xl overflow-hidden mb-8">
        <Image src="/images/about-hero.jpg" alt="" fill priority sizes="768px" className="object-cover" />
      </div>

      <h1 className="text-3xl font-bold tracking-tight mb-2">About {BUSINESS_SHORT_NAME}</h1>
      <p className="text-sm text-gray-500 mb-8">Based in Kampala, Uganda</p>

      <div className="space-y-8 text-sm leading-relaxed text-gray-700">
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">Who we are</h2>
          <p>
            {BUSINESS_NAME} is an online store based in Kampala. We sell phones, computers, electronics, fashion,
            home and kitchen essentials, beauty products, groceries, and sports gear, and deliver anywhere in
            Uganda.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">What we do</h2>
          <p>
            We bring genuine products and fair prices together in one place, so you can shop from home instead of
            moving from shop to shop. Browse the catalog, place an order online, or reach out on WhatsApp if you
            need help choosing the right product.
          </p>
        </section>

        <TrustBadges />
      </div>
    </main>
  );
}
