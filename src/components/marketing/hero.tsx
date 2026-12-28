"use client";

import Link from "next/link";
import {
  ArrowRight,
  QrCode,
  CreditCard,
  BellRing,
  CheckCircle2,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

const keyOutcomes = [
  {
    title: "Dynamic QR check-in",
    subtext: "Passes refresh every 30 seconds to stop screenshot sharing at the front desk.",
    icon: QrCode,
  },
  {
    title: "Cash, UPI & GST invoices",
    subtext: "Log every payment in one ledger and email branded receipts automatically.",
    icon: CreditCard,
  },
  {
    title: "Automated renewal nudges",
    subtext: "Email and WhatsApp reminders 30d, 7d, 3d, and 1d before plans expire.",
    icon: BellRing,
  },
];

export function Hero() {
  return (
    <section className="relative bg-[#F9F8F6] pt-28 pb-16 md:pt-36 md:pb-20">
      <div className="mx-auto max-w-6xl px-6 text-center">
        {/* Display Headline (balanced, no orphan words) */}
        <h1
          className="mx-auto max-w-4xl text-balance font-display font-extrabold tracking-tight text-[#33281E] leading-[1.06]"
          style={{
            fontSize: "clamp(2.3rem, 4.6vw + 0.85rem, 4.5rem)",
          }}
        >
          Run your gym from{" "}
          <span className="text-[#8B5E34]">one calm system.</span>
        </h1>

        <p className="mx-auto mt-5 max-w-xl text-balance text-base md:text-lg leading-relaxed text-[#5C4D40]">
          Replace spreadsheets with 30-second QR passes, instant GST receipts, and automatic renewal reminders that keep members coming back.
        </p>

        {/* Primary & Secondary CTAs */}
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/register"
            className="btn-primary inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-full px-7 text-sm font-semibold text-white"
          >
            <span>Start free workspace</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="#features"
            className="btn-ghost inline-flex h-12 w-full sm:w-auto items-center justify-center rounded-full px-7 text-sm font-semibold text-[#33281E]"
          >
            Explore features
          </Link>
        </div>

        {/* Clean Trust Row */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#5C4D40]">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-[#8B5E34]" />
            <span>Free up to 50 members</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Smartphone className="h-4 w-4 text-[#8B5E34]" />
            <span>Owner, Coach &amp; Member portals</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#8B5E34]" />
            <span>Private data per gym</span>
          </span>
        </div>

        {/* 3 Outcome Cards */}
        <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {keyOutcomes.map((m) => {
            const Icon = m.icon;
            return (
              <div
                key={m.title}
                className="rounded-2xl border border-[#E5D9C5] bg-white p-5 text-left"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] text-[#8B5E34]">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <h3 className="mt-3.5 font-display text-base font-bold text-[#33281E]">
                  {m.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5C4D40]">
                  {m.subtext}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
