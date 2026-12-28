"use client";

import { useEffect, useState } from "react";
import { ArrowRight, AlertCircle, Dumbbell } from "lucide-react";

function getTimeGreeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function MemberGreeting({
  firstName,
  gymName,
  isPassValid,
  daysLeft,
  hasWorkout,
}: {
  firstName: string;
  gymName: string;
  isPassValid: boolean;
  daysLeft: number;
  hasWorkout: boolean;
}) {
  const [greeting, setGreeting] = useState("Welcome back");

  useEffect(() => {
    const id = window.setTimeout(() => {
      setGreeting(getTimeGreeting(new Date().getHours()));
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const showRenewalCue = !isPassValid || (daysLeft > 0 && daysLeft <= 7);

  return (
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#33281E]">
          {greeting}, {firstName}
        </h1>
        <p className="mt-0.5 text-xs text-[#5C4D40]">
          Your membership pass and training schedule for {gymName}.
        </p>
      </div>

      {showRenewalCue ? (
        <a
          href="#payments"
          className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
        >
          <AlertCircle className="h-4 w-4 text-amber-700" />
          <span>
            {!isPassValid ? "Pass inactive — renew" : `Renew soon (${daysLeft}d left)`}
          </span>
        </a>
      ) : hasWorkout ? (
        <a
          href="#workout-plan"
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E5D9C5] bg-white px-3.5 text-xs font-semibold text-[#33281E] hover:border-[#8B5E34]"
        >
          <Dumbbell className="h-3.5 w-3.5 text-[#8B5E34]" />
          <span>Jump to today&apos;s workout</span>
          <ArrowRight className="h-3.5 w-3.5 text-[#8B5E34]" />
        </a>
      ) : null}
    </div>
  );
}
