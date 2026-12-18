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
  Search,
  Users,
  IndianRupee,
  AlertTriangle,
} from "lucide-react";

const gymDisciplines = [
  "Strength Boxes",
  "CrossFit & HIIT",
  "Personal Training",
  "Martial Arts",
  "Multi-Branch Gyms",
];

const keyOutcomes = [
  {
    label: "DYNAMIC QR ACCESS",
    title: "5-Second Check-in",
    subtext: "Touchless rotating QR passes with turnstile & USB kiosk scan.",
    icon: QrCode,
  },
  {
    label: "ZERO SPREADSHEETS",
    title: "Instant Inflows",
    subtext: "Track Cash, UPI, Cards, and Razorpay links with GST receipts.",
    icon: CreditCard,
  },
  {
    label: "AUTO-FOLLOWUPS",
    title: "Zero Lapsed Dues",
    subtext: "Automated WhatsApp & email reminders 30d, 7d, 3d and 1d before expiry.",
    icon: BellRing,
  },
];

export function Hero() {
  return (
    <section className="relative bg-[#F9F8F6] pt-28 pb-16 md:pt-36 md:pb-24 overflow-hidden">
      <div className="mx-auto max-w-6xl px-6 text-center">
        {/* Live Status Pill */}
        <div className="mx-auto mb-6 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-[#E5D9C5] bg-white px-3.5 py-1.5 text-[11px] font-medium text-[#5C4D40] shadow-xs">
          <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#8B5E34]">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            XYRO GYM OS
          </span>
          <span className="text-[#D4C3A9]">|</span>
          <span>5s Rotating QR · GST &amp; UPI · Windows + Mobile</span>
        </div>

        {/* Display Headline */}
        <h1
          className="font-display font-extrabold tracking-tight text-[#33281E] leading-[1.06]"
          style={{
            fontSize: "clamp(2.4rem, 4.8vw + 0.9rem, 4.85rem)",
          }}
        >
          Run Your Entire Gym{" "}
          <span className="text-[#8B5E34]">From One System.</span>
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-base md:text-lg leading-relaxed text-[#5C4D40]">
          Know who walked in with short-lived dynamic QR passes, collect Cash, UPI &amp; online renewals without spreadsheets, and catch expiring members before they churn.
        </p>

        {/* Action CTAs */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
          <Link
            href="/register"
            className="btn-primary inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2.5 rounded-full px-8 text-xs font-bold tracking-wider text-white uppercase transition-all duration-200 shadow-[0_4px_18px_rgba(139,94,52,0.22)] hover:shadow-[0_8px_26px_rgba(139,94,52,0.32)] hover:-translate-y-0.5"
          >
            <span>Start Free Workspace</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="#features"
            className="btn-ghost inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-[#D4C3A9] bg-white px-8 text-xs font-bold tracking-wider text-[#33281E] uppercase transition-all duration-200 hover:border-[#8B5E34] hover:-translate-y-0.5"
          >
            See Live Features
          </Link>
        </div>

        {/* Trust Badges */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#5C4D40]">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-[#8B5E34]" />
            <span className="font-medium">Up to 50 Members Free Forever</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Smartphone className="h-4 w-4 text-[#8B5E34]" />
            <span className="font-medium">Dedicated Member &amp; Coach Portals</span>
          </div>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#8B5E34]" />
            <span className="font-medium">Tenant-Isolated &amp; Audit-Logged</span>
          </div>
        </div>

        {/* Dual-Device Product Preview (Admin Console + Member QR Pass) */}
        <div className="relative mx-auto mt-12 max-w-5xl text-left">
          <div className="rounded-3xl border border-[#E5D9C5] bg-white shadow-[0_20px_50px_rgba(51,40,30,0.08)] overflow-hidden">
            {/* Browser/App Window Chrome */}
            <div className="flex items-center justify-between border-b border-[#E5D9C5] bg-[#F3EFEA] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#D4C3A9]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#D4C3A9]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#D4C3A9]" />
                <span className="ml-2 font-mono text-[11px] font-semibold text-[#5C4D40]">
                  Iron Paradise · GYM_007
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-2 rounded-lg border border-[#E5D9C5] bg-white px-2.5 py-1 text-[11px] text-[#5C4D40]">
                <Search className="h-3 w-3 text-[#8B5E34]" />
                <span>Quick Jump</span>
                <kbd className="rounded bg-[#F3EFEA] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#33281E]">
                  ⌘K
                </kbd>
              </div>
            </div>

            {/* App Preview Body */}
            <div className="grid gap-5 p-5 md:grid-cols-12 md:p-6 bg-[#F9F8F6]/60">
              {/* Left Admin KPIs + At-Risk Retention */}
              <div className="space-y-4 md:col-span-8">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-[#E5D9C5] bg-white p-4">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#5C4D40]">
                      <span>Active Members</span>
                      <Users className="h-3.5 w-3.5 text-[#8B5E34]" />
                    </div>
                    <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#33281E]">
                      342
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-emerald-700">
                      +18 this month
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#E5D9C5] bg-white p-4">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#5C4D40]">
                      <span>Monthly Inflow</span>
                      <IndianRupee className="h-3.5 w-3.5 text-[#8B5E34]" />
                    </div>
                    <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#33281E]">
                      ₹4,82,500
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-[#5C4D40]">
                      UPI · Cash · Online
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#E5D9C5] bg-white p-4">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#5C4D40]">
                      <span>On Floor Now</span>
                      <QrCode className="h-3.5 w-3.5 text-[#8B5E34]" />
                    </div>
                    <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#33281E]">
                      46
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-[#8B5E34]">
                      5s QR verified
                    </p>
                  </div>
                </div>

                {/* At-Risk Renewal Radar */}
                <div className="rounded-2xl border border-[#E5D9C5] bg-white p-4">
                  <div className="flex items-center justify-between border-b border-[#E5D9C5] pb-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#33281E]">
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                      Expiring in Next 7 Days
                    </span>
                    <span className="rounded-full bg-[#F3EFEA] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#8B5E34]">
                      AUTO REMINDERS ON
                    </span>
                  </div>
                  <div className="mt-2.5 divide-y divide-[#F3EFEA] text-xs">
                    {[
                      { name: "Aarav Sharma", plan: "Pro Quarterly", due: "In 2 days", status: "WhatsApp Sent" },
                      { name: "Neha Verma", plan: "Strength Monthly", due: "In 4 days", status: "UPI Link Ready" },
                      { name: "Rohan Mehta", plan: "Annual Elite", due: "In 6 days", status: "Email Queued" },
                    ].map((row) => (
                      <div key={row.name} className="flex items-center justify-between py-2 gap-2">
                        <div>
                          <span className="font-semibold text-[#33281E]">{row.name}</span>
                          <span className="ml-2 text-[#5C4D40] hidden sm:inline">· {row.plan}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-amber-700 font-semibold">{row.due}</span>
                          <span className="rounded-md border border-[#E5D9C5] bg-[#F9F8F6] px-2 py-0.5 text-[10px] font-medium text-[#5C4D40]">
                            {row.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Member Mobile Pass Preview */}
              <div className="md:col-span-4 rounded-2xl border border-[#33281E] bg-[#231A11] p-4 text-white flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] tracking-widest text-[#E5D9C5] uppercase">
                      Member Mobile Pass
                    </span>
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      ACTIVE
                    </span>
                  </div>
                  <p className="mt-2 font-display text-base font-bold">Riya Kapoor</p>
                  <p className="font-mono text-[11px] text-[#E5D9C5]/80">GYM_007-M-000184</p>
                </div>

                <div className="my-4 flex items-center justify-center rounded-xl bg-white p-3 text-[#231A11]">
                  <div className="flex items-center gap-3">
                    <QrCode className="h-14 w-14 text-[#231A11]" />
                    <div className="text-[11px]">
                      <p className="font-bold">Dynamic Gate Pass</p>
                      <p className="text-[#5C4D40]">Refreshes every 30s</p>
                      <p className="mt-1 font-mono text-[10px] text-[#8B5E34] font-semibold">
                        24 days left
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#E5D9C5]">
                  <span>1-Tap UPI Renewal</span>
                  <span className="rounded-lg bg-[#8B5E34] px-2.5 py-1 font-semibold text-white">
                    Renew ₹1,500
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Discipline Fit Strip */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
          <span className="mr-1 font-mono text-[10px] font-bold tracking-widest text-[#5C4D40] uppercase">
            Built For:
          </span>
          {gymDisciplines.map((d) => (
            <span
              key={d}
              className="rounded-full border border-[#E5D9C5] bg-white px-3.5 py-1 text-xs font-medium text-[#33281E]"
            >
              {d}
            </span>
          ))}
        </div>

        {/* 3 Outcome Feature Cards */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-8 border-t border-[#E5D9C5]/80">
          {keyOutcomes.map((m) => {
            const Icon = m.icon;
            return (
              <div
                key={m.label}
                className="rounded-2xl border border-[#E5D9C5] bg-white p-5 text-left hover:border-[#8B5E34] transition-colors"
              >
                <div className="flex items-center justify-between text-[#8B5E34]">
                  <Icon className="h-5 w-5" />
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]">
                    {m.label}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-base font-bold text-[#33281E]">
                  {m.title}
                </h3>
                <p className="mt-1 text-xs text-[#5C4D40] leading-relaxed">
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
