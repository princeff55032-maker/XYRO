import type { Metadata } from "next";
import { Navbar } from "@/components/marketing/navbar";
import { Hero } from "@/components/marketing/hero";
import { ProductShowcase } from "@/components/marketing/product-showcase";
import { Features } from "@/components/marketing/features";
import { Platform } from "@/components/marketing/platform";
import { Pricing } from "@/components/marketing/pricing";
import { RoiCalculator } from "@/components/marketing/roi-calculator";
import { CTA } from "@/components/marketing/cta";
import { Footer } from "@/components/marketing/footer";

export const metadata: Metadata = {
  title: "XYRO — The Operating System for Modern Gyms & Fitness Centers",
  description:
    "Institutional-grade gym management platform. Manage members, plans, payments, attendance, GST invoices and trainer programmes in one console.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "XYRO — The Operating System for Modern Gyms",
    description: "Members, payments, attendance and growth in one platform.",
    url: "/",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "XYRO — Run Your Gym. Better.",
    description: "Members, payments, attendance and growth in one platform.",
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "XYRO",
      url: process.env.NEXT_PUBLIC_APP_URL ?? "https://xyro.fitness",
      description: "Gym management software for members, payments, attendance and growth.",
    },
    {
      "@type": "SoftwareApplication",
      name: "XYRO",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "INR",
      },
    },
  ],
};

export default function Home() {
  return (
    <main className="landing-page min-h-screen overflow-x-clip bg-[#F9F8F6] text-[#33281E]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <Navbar />
      <Hero />
      <ProductShowcase />
      <Features />
      <Platform />
      <RoiCalculator />
      <Pricing />
      <CTA />
      <Footer />
    </main>
  );
}
