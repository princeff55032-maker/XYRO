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
  Users,
  IndianRupee,
  AlertTriangle,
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
    <section className="relative bg-[#F9F8F6] pt-28 pb-16 md:pt-32 md:pb-20">
      <div className="mx-auto max-w-6xl px-6 text-center">
        {/* Concise Eyebrow */}
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#E5D9C5] bg-white px-4 py-1 text-xs font-medium text-[#5C4D40]">
          <span className="font-mono text-[11px] font-bold tracking-wider text-[#8B5E34] uppercase">
            XYRO
          </span>
          <span className="text-[#D4C3A9]" aria-hidden="true">·</span>
          <span>Web, Windows &amp; Android gym software</span>
        </p>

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

        {/* Dual-Device Product Preview */}
        <div className="relative mx-auto mt-12 max-w-5xl text-left">
          <div className="overflow-hidden rounded-3xl border border-[#E5D9C5] bg-white shadow-[0_18px_46px_rgba(51,40,30,0.08)]">
            {/* Minimal App Window Header */}
            <div className="flex items-center justify-between border-b border-[#E5D9C5] bg-[#F3EFEA] px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#BFA990]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#BFA990]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#BFA990]" />
                <span className="ml-2.5 font-mono text-[11px] font-semibold text-[#5C4D40]">
                  Forma Fitness · GYM_012
                </span>
              </div>
              <span className="font-mono text-[10px] font-semibold tracking-wider text-[#5C4D40] uppercase">
                Sample preview
              </span>
            </div>

            {/* App Preview Body */}
            <div className="grid gap-5 bg-[#F9F8F6]/70 p-5 md:grid-cols-12 md:p-6">
              {/* Left Admin KPIs + Expiring List */}
              <div className="space-y-4 md:col-span-8">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#E5D9C5] bg-white p-4">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#5C4D40]">
                      <span>Active members</span>
                      <Users className="h-3.5 w-3.5 text-[#8B5E34]" />
                    </div>
                    <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#33281E]">
                      218
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-emerald-700">
                      +14 this month
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#E5D9C5] bg-white p-4">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#5C4D40]">
                      <span>Monthly inflow</span>
                      <IndianRupee className="h-3.5 w-3.5 text-[#8B5E34]" />
                    </div>
                    <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#33281E]">
                      ₹3,24,000
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-[#5C4D40]">
                      UPI · Cash · Online
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#E5D9C5] bg-white p-4">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#5C4D40]">
                      <span>On floor now</span>
                      <QrCode className="h-3.5 w-3.5 text-[#8B5E34]" />
                    </div>
                    <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#33281E]">
                      29
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-[#8B5E34]">
                      30s QR verified
                    </p>
                  </div>
                </div>

                {/* Expiring Soon List */}
                <div className="rounded-2xl border border-[#E5D9C5] bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5D9C5] pb-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#33281E]">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>Expiring in 7 days</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-[#F3EFEA] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#8B5E34]">
                      Reminders on
                    </span>
                  </div>
                  <div className="mt-2 divide-y divide-[#F3EFEA] text-xs">
                    {[
                      { name: "Kabir Patel", plan: "Quarterly", due: "In 2 days", status: "WhatsApp sent" },
                      { name: "Meera Kulkarni", plan: "Monthly", due: "In 4 days", status: "Link ready" },
                      { name: "Siddharth Rao", plan: "Annual", due: "In 6 days", status: "Email queued" },
                    ].map((row) => (
                      <div key={row.name} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="min-w-0 truncate">
                          <span className="font-semibold text-[#33281E]">{row.name}</span>
                          <span className="ml-2 hidden text-[#5C4D40] sm:inline">· {row.plan}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-amber-700">{row.due}</span>
                          <span className="hidden whitespace-nowrap rounded-md border border-[#E5D9C5] bg-[#F9F8F6] px-2 py-0.5 text-[10px] font-medium text-[#5C4D40] sm:inline">
                            {row.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Member Mobile Pass Preview */}
              <div className="flex flex-col justify-between rounded-2xl border border-[#33281E] bg-[#231A11] p-4 text-white md:col-span-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] tracking-widest text-[#E5D9C5] uppercase">
                      Member pass
                    </span>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      Active
                    </span>
                  </div>
                  <p className="mt-2 font-display text-base font-bold">Ananya Iyer</p>
                  <p className="font-mono text-[11px] text-[#E5D9C5]/80">GYM_012-M-000104</p>
                </div>

                <div className="my-4 flex items-center justify-center rounded-xl bg-white p-3 text-[#231A11]">
                  <div className="flex items-center gap-3">
                    <QrCode className="h-14 w-14 shrink-0 text-[#231A11]" />
                    <div className="text-[11px]">
                      <p className="font-bold">Dynamic QR pass</p>
                      <p className="text-[#5C4D40]">Refreshes every 30s</p>
                      <p className="mt-1 font-mono text-[10px] font-semibold text-[#8B5E34]">
                        24 days left
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#E5D9C5]">
                  <span>Online renewal</span>
                  <span className="rounded-lg bg-[#8B5E34] px-2.5 py-1 font-semibold text-white">
                    Renew ₹1,500
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3 Outcome Cards */}
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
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
