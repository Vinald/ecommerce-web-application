import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import { BUSINESS_NAME } from "@/lib/constants";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: BUSINESS_NAME,
  description: "Robotics and embedded electronics store in Uganda",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <Providers>
          <Header />
          <div className="flex-1">{children}</div>
          <Footer />
          <ScrollToTopButton />
        </Providers>
      </body>
    </html>
  );
}
