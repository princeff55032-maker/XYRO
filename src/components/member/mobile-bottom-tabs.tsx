"use client";

import { useState } from "react";
import { QrCode, Dumbbell, Salad, CheckCircle, Receipt } from "lucide-react";

const TABS = [
  { id: "qr-pass", label: "Pass", icon: QrCode },
  { id: "workout-plan", label: "Workout", icon: Dumbbell },
  { id: "diet-plan", label: "Diet", icon: Salad },
  { id: "attendance-history", label: "Logs", icon: CheckCircle },
  { id: "payments", label: "Pay", icon: Receipt },
] as const;

export function MemberMobileBottomTabs() {
  const [activeId, setActiveId] = useState<string>("qr-pass");

  function jumpTo(id: string) {
    setActiveId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <nav
      aria-label="Member portal quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5D9C5] bg-white/95 backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 px-2 py-1.5">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeId === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => jumpTo(tab.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                isActive
                  ? "bg-[#8B5E34]/10 text-[#8B5E34]"
                  : "text-[#5C4D40] hover:text-[#33281E]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
