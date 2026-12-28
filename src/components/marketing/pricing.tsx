import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const plans = [
  {
    key: "FREE",
    name: "Gym Sandbox",
    price: "₹0",
    period: "/forever",
    badge: "BOOTSTRAP",
    tagline: "For private trainers & emerging personal gyms.",
    features: [
      "Up to 50 active athletes",
      "Digital QR generation",
      "Manual front-desk check-in logs",
      "Cash & manual payment ledger",
      "Standard client profiles",
    ],
    cta: "Get Started",
    featured: false,
  },
  {
    key: "STARTER",
    name: "Single Facility (Starter)",
    price: "₹1,499",
    period: "/month",
    badge: "ESTABLISHED",
    tagline: "For independent fitness gyms and strength boxes.",
    features: [
      "Up to 300 active athletes",
      "Dynamic anti-forgery QR check-in",
      "Automated GST invoicing & UPI links",
      "7-day renewal reminder emails",
      "Real-time floor occupancy gauge",
      "Cash flow & revenue charts",
    ],
    cta: "Start Starter",
    featured: false,
  },
  {
    key: "PRO",
    name: "Performance Gym (Pro)",
    price: "₹3,499",
    period: "/month",
    badge: "MOST POPULAR FOR GYMS",
    tagline: "For high-volume gyms with trainers and group classes.",
    features: [
      "Unlimited active athlete roster",
      "Trainer roster & athlete assignments",
      "Workout splits & meal plan builder",
      "Gym class scheduling & booking caps",
      "Automated expiry reminder emails & WhatsApp",
      "Net cash flow & absentee radar",
      "Staff RBAC (Admins, Trainers, Reception)",
    ],
    cta: "Start Pro",
    featured: true,
  },
];

export function Pricing() {
  return (
    <section id="pricing" className="relative mx-auto max-w-7xl scroll-mt-24 px-6 py-24 md:py-32">
      {/* Section Header */}
      <div className="mx-auto max-w-3xl text-center">
        <span className="text-[11px] font-mono font-bold tracking-[0.25em] text-[#8B5E34] uppercase">
          COMMERCIAL RATE CARDS
        </span>
        <h2 className="mt-4 font-display font-bold text-[#33281E] text-fluid-headline">
          Transparent Investment.{" "}
          <span className="text-[#8B5E34]">Zero Hidden Markups.</span>
        </h2>
        <p className="mt-5 text-fluid-body leading-relaxed text-[#6B5B4D]">
          Pick the tier that fits your floor. Every plan runs one gym workspace with member records, invoices, attendance and renewal reminders.
        </p>
      </div>

      {/* 3-Tier Pricing Grid */}
      <div className="mt-16 grid gap-6 md:grid-cols-3 items-stretch">
        {plans.map((p) => (
          <div
            key={p.name}
            className={cn(
              "relative flex flex-col justify-between rounded-3xl p-7 transition-all duration-300 ease-in-out bg-white",
              p.featured
                ? "border-2 border-[#8B5E34] shadow-[0_16px_40px_rgba(51,40,30,0.08)]"
                : "border border-[#E5D9C5] shadow-[0_4px_20px_rgba(51,40,30,0.03)] hover:-translate-y-1 hover:border-[#8B5E34] hover:shadow-[0_10px_30px_rgba(51,40,30,0.06)]"
            )}
          >
            {/* Overlapping Feature Badge */}
            {p.featured && (
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-[#8B5E34] px-4 py-1 text-[10px] font-bold tracking-wider text-white shadow-sm uppercase font-mono">
                {p.badge}
              </div>
            )}

            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#33281E]">{p.name}</h3>
                {!p.featured && (
                  <span className="shrink-0 text-[10px] font-mono font-semibold tracking-wider text-[#5C4D40] uppercase">
                    {p.badge}
                  </span>
                )}
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[#6B5B4D]">{p.tagline}</p>

              <div className="mt-6 flex items-baseline gap-1 border-y border-[#E5D9C5] py-4">
                <span className="font-display text-4xl font-bold text-[#33281E] tracking-tight">{p.price}</span>
                <span className="text-xs text-[#6B5B4D]">{p.period}</span>
              </div>

              <ul className="mt-6 flex flex-1 flex-col gap-3">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-xs text-[#33281E] leading-snug">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#F9F8F6] border border-[#E5D9C5] text-[#8B5E34]">
                      <Check className="h-2.5 w-2.5 text-[#8B5E34]" />
                    </span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href={`/register?plan=${p.key}`}
              className={cn(
                "mt-8 inline-flex h-11 items-center justify-center rounded-full text-xs font-semibold uppercase tracking-wider transition-all duration-300 ease-in-out hover:-translate-y-0.5 active:translate-y-0 cursor-pointer",
                p.featured
                  ? "btn-primary shadow-[0_4px_18px_rgba(139,94,52,0.25)]"
                  : "btn-ghost"
              )}
            >
              {p.cta}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
