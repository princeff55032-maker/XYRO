import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const plans = [
  {
    key: "FREE",
    name: "Free",
    price: "₹0",
    period: "/forever",
    tagline: "For personal trainers and small studios.",
    features: [
      "Up to 50 active members",
      "Dynamic 30-second QR passes",
      "Front-desk check-in & check-out",
      "Cash & manual payment ledger",
      "Member profiles & trial leads",
    ],
    cta: "Start free",
    featured: false,
  },
  {
    key: "STARTER",
    name: "Starter",
    price: "₹1,499",
    period: "/month",
    tagline: "For independent gyms growing steadily.",
    features: [
      "Up to 300 active members",
      "Webcam & USB QR kiosk scanner",
      "GST invoices & Razorpay renewals",
      "Automated email renewal reminders",
      "Expenses, net profit & CSV exports",
    ],
    cta: "Choose Starter",
    featured: false,
  },
  {
    key: "PRO",
    name: "Pro",
    price: "₹3,499",
    period: "/month",
    tagline: "For busy gyms with coaches & classes.",
    features: [
      "Unlimited active members",
      "Trainer roster & athlete portals",
      "Workout splits & meal plan builder",
      "Group classes & booking limits",
      "WhatsApp reminders & staff roles",
    ],
    cta: "Choose Pro",
    featured: true,
  },
];

export function Pricing() {
  return (
    <section id="pricing" className="relative mx-auto max-w-6xl scroll-mt-20 px-6 py-16 md:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#8B5E34] uppercase">
          Pricing
        </p>
        <h2 className="mt-3 text-balance font-display font-bold text-[#33281E] text-fluid-headline">
          Simple pricing for every gym.
        </h2>
        <p className="mt-4 text-balance text-fluid-body leading-relaxed text-[#5C4D40]">
          Start free and upgrade only when your member count or coaching team grows. No setup fees or lock-in contracts.
        </p>
      </div>

      <div className="mt-12 grid items-stretch gap-5 md:grid-cols-3">
        {plans.map((p) => (
          <div
            key={p.name}
            className={cn(
              "relative flex flex-col justify-between rounded-2xl bg-white p-7",
              p.featured
                ? "border-2 border-[#8B5E34] shadow-[0_14px_36px_rgba(51,40,30,0.08)]"
                : "border border-[#E5D9C5]"
            )}
          >
            {p.featured && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#8B5E34] px-3.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white uppercase">
                Most popular
              </div>
            )}

            <div>
              <h3 className="font-display text-lg font-bold text-[#33281E]">{p.name}</h3>
              <p className="mt-1.5 min-h-[2.5rem] text-sm leading-snug text-[#5C4D40]">{p.tagline}</p>

              <div className="mt-5 flex items-baseline gap-1 border-y border-[#E5D9C5] py-4">
                <span className="font-display text-4xl font-bold tracking-tight tabular-nums text-[#33281E]">
                  {p.price}
                </span>
                <span className="text-xs text-[#5C4D40]">{p.period}</span>
              </div>

              <ul className="mt-5 flex flex-col gap-3">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm leading-snug text-[#33281E]">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#E5D9C5] bg-[#F9F8F6] text-[#8B5E34]">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href={`/register?plan=${p.key}`}
              className={cn(
                "mt-8 inline-flex h-12 items-center justify-center rounded-full text-sm font-semibold cursor-pointer",
                p.featured ? "btn-primary text-white" : "btn-ghost text-[#33281E]"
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
