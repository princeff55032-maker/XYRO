import {
  CreditCard,
  BellRing,
  Dumbbell,
  Salad,
  CalendarDays,
  ShieldCheck,
} from "lucide-react";

const capabilities = [
  {
    icon: CreditCard,
    title: "GST invoices & payment ledger",
    desc: "Record Cash, UPI, Card, and online Razorpay payments in one place. Tax receipts email to members automatically once confirmed.",
  },
  {
    icon: BellRing,
    title: "Automated renewal reminders",
    desc: "Email and WhatsApp nudges go out 30, 15, 7, 3, and 1 day before expiry — with a direct link to renew online.",
  },
  {
    icon: Dumbbell,
    title: "Trainer workout builder",
    desc: "Coaches assign structured weekly splits with sets, reps, and weights. Members check off exercises and use a built-in rest timer.",
  },
  {
    icon: Salad,
    title: "Meal & calorie plans",
    desc: "Publish daily meal schedules with calorie targets right inside each member's portal so they always know what to eat.",
  },
  {
    icon: CalendarDays,
    title: "Group classes & capacity caps",
    desc: "Schedule HIIT, Yoga, and Spin sessions with instructor assignments, time slots, and clear capacity limits.",
  },
  {
    icon: ShieldCheck,
    title: "Role permissions & audit log",
    desc: "Give owners, admins, trainers, and reception only the pages they need — with private data per gym and full activity logs.",
  },
];

export function Features() {
  return (
    <section id="features" className="relative mx-auto max-w-6xl scroll-mt-20 px-6 py-16 md:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#8B5E34] uppercase">
          Features
        </p>
        <h2 className="mt-3 text-balance font-display font-bold text-[#33281E] text-fluid-headline">
          Everything your front desk needs.
        </h2>
        <p className="mt-4 text-balance text-fluid-body leading-relaxed text-[#5C4D40]">
          Built for independent gyms, strength boxes, and coaching studios that want fewer tools and cleaner books.
        </p>
      </div>

      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {capabilities.map((c) => (
          <div
            key={c.title}
            className="flex flex-col rounded-2xl border border-[#E5D9C5] bg-white p-6 transition-colors duration-200 hover:border-[#8B5E34]"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] text-[#8B5E34]">
              <c.icon className="h-5 w-5" />
            </div>

            <h3 className="mt-5 font-display text-base font-bold text-[#33281E]">
              {c.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#5C4D40]">
              {c.desc}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
