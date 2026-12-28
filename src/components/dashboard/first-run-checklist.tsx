import Link from "next/link";
import { CheckCircle2, Circle, ArrowRight } from "lucide-react";

type ChecklistStep = {
  id: string;
  label: string;
  description: string;
  href: string;
  cta: string;
  done: boolean;
};

export function FirstRunChecklist({
  plansCount,
  membersCount,
  totalCheckins,
}: {
  plansCount: number;
  membersCount: number;
  totalCheckins: number;
}) {
  const steps: ChecklistStep[] = [
    {
      id: "plan",
      label: "Create your first membership plan",
      description: "Set pricing, duration, and GST once so enrollment is two clicks.",
      href: "/plans",
      cta: "Add plan",
      done: plansCount > 0,
    },
    {
      id: "member",
      label: "Enroll or import your first member",
      description: "Add a member manually or upload a CSV to generate their 30s QR pass.",
      href: "/members",
      cta: "Add member",
      done: membersCount > 0,
    },
    {
      id: "checkin",
      label: "Complete your first QR check-in",
      description: "Open the desk kiosk to verify passes and track live floor occupancy.",
      href: "/kiosk",
      cta: "Open kiosk",
      done: totalCheckins > 0,
    },
  ];

  const completed = steps.filter((s) => s.done).length;
  if (completed === steps.length) {
    return null;
  }

  return (
    <section
      aria-label="Gym setup checklist"
      className="rounded-2xl border border-[#E5D9C5] bg-[#F3EFEA]/70 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5D9C5] pb-3.5">
        <div>
          <h2 className="font-display text-base font-bold text-[#33281E]">
            Finish setting up your workspace
          </h2>
          <p className="mt-0.5 text-xs text-[#5C4D40]">
            Complete these three steps to start checking members in.
          </p>
        </div>
        <span className="rounded-full border border-[#E5D9C5] bg-white px-3 py-1 font-mono text-[11px] font-bold text-[#8B5E34] tabular-nums">
          {completed} / {steps.length} done
        </span>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {steps.map((step) => (
          <div
            key={step.id}
            className={`flex h-full flex-col justify-between rounded-xl border p-4 transition-colors ${
              step.done
                ? "border-[#E5D9C5] bg-white/70"
                : "border-[#E5D9C5] bg-white hover:border-[#8B5E34]"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {step.done ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              ) : (
                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#8B5E34]" />
              )}
              <div>
                <p
                  className={`text-xs font-bold ${
                    step.done ? "text-[#5C4D40] line-through" : "text-[#33281E]"
                  }`}
                >
                  {step.label}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#5C4D40]">
                  {step.description}
                </p>
              </div>
            </div>

            {!step.done && (
              <Link
                href={step.href}
                className="mt-4 inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[#8B5E34] hover:underline"
              >
                <span>{step.cta}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
