import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ScrollToTopButton } from "@/components/layout/ScrollToTopButton";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { BUSINESS_NAME, SITE_URL } from "@/lib/constants";
import { getCategories } from "@/lib/api";
import type { Category } from "@/lib/types";
import { Providers } from "./providers";
import { VerifyEmailBanner } from "@/components/layout/VerifyEmailBanner";
import { Analytics } from "@/components/analytics/Analytics";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: BUSINESS_NAME,
  openGraph: { siteName: BUSINESS_NAME, type: "website", locale: "en_UG" },
  description: "Shop phones, electronics, fashion, home essentials and more online, delivered across Uganda",
};

// The header's category bar shouldn't take every page down with it if the
// API is unreachable (e.g. during a Docker build), so degrade to no categories.
async function headerCategories(): Promise<Category[]> {
  try {
    return (await getCategories()).results;
  } catch {
    return [];
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const categories = await headerCategories();

  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen flex flex-col bg-slate-50 font-sans text-slate-900 antialiased">
        <Providers>
          <Header categories={categories} />
          <VerifyEmailBanner />
          <div className="flex-1">{children}</div>
          <Footer />
          <ScrollToTopButton />
          <CartDrawer />
        </Providers>
        <Analytics />
      </body>
    </html>
  );
}
