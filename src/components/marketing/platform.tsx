import { CheckCircle2 } from "lucide-react";

const steps = [
  {
    num: "01",
    tag: "Setup",
    title: "Add plans & staff",
    desc: "Create monthly, quarterly, or annual plans, set GST details, and invite receptionists or trainers in minutes.",
    detail: "CSV member import included",
  },
  {
    num: "02",
    tag: "Access",
    title: "Share member QR passes",
    desc: "Every member receives a login link by email with a rotating 30-second QR pass ready for webcam or USB scanners.",
    detail: "Works on any phone browser",
  },
  {
    num: "03",
    tag: "Operations",
    title: "Track dues & renewals",
    desc: "Monitor live floor occupancy, collect Cash or online renewals, and let reminders chase upcoming expiries.",
    detail: "Email & WhatsApp alerts",
  },
];

export function Platform() {
  return (
    <section
      id="platform"
      className="relative scroll-mt-20 border-y border-[#E5D9C5]/80 bg-[#F3EFEA]/55 py-16 md:py-24"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#8B5E34] uppercase">
            How it works
          </p>
          <h2 className="mt-3 text-balance font-display font-bold text-[#33281E] text-fluid-headline">
            Go live in one afternoon.
          </h2>
          <p className="mt-4 text-balance text-fluid-body leading-relaxed text-[#5C4D40]">
            No servers to maintain and no proprietary hardware required. Open your workspace on web or Windows and start checking members in today.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {steps.map((s) => (
            <div
              key={s.num}
              className="flex h-full flex-col justify-between rounded-2xl border border-[#E5D9C5] bg-white p-7"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-display text-4xl font-extrabold text-[#8B5E34]">
                    {s.num}
                  </span>
                  <span className="rounded-full border border-[#E5D9C5] bg-[#F9F8F6] px-3 py-1 font-mono text-[10px] font-bold tracking-wider text-[#5C4D40] uppercase">
                    {s.tag}
                  </span>
                </div>

                <h3 className="mt-6 font-display text-lg font-bold text-[#33281E]">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5C4D40]">
                  {s.desc}
                </p>
              </div>

              <div className="mt-6 flex items-center gap-2 border-t border-[#E5D9C5] pt-4 text-xs font-medium text-[#5C4D40]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#8B5E34]" />
                <span>{s.detail}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
