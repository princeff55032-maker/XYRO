"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BellRing,
  Check,
  Dumbbell,
  IndianRupee,
  QrCode,
  Timer,
  Users,
} from "lucide-react";

type RoleTab = "owner" | "trainer" | "member";

const TABS: Array<{ id: RoleTab; label: string; summary: string }> = [
  {
    id: "owner",
    label: "Owner console",
    summary: "Daily revenue, expiring plans, and live check-ins on web or XYro - gym os for Windows.",
  },
  {
    id: "trainer",
    label: "Trainer workstation",
    summary: "Assign structured splits, meal targets, and monitor attendance adherence.",
  },
  {
    id: "member",
    label: "Member portal",
    summary: "30-second rotating QR pass, checkable workout sessions, and one-tap renewal.",
  },
];

const WORKOUT_DAYS = [
  {
    day: "MON",
    focus: "Push",
    exercises: [
      { name: "Barbell Bench Press", sets: "4 x 8-10", weight: "70 kg" },
      { name: "Incline Dumbbell Press", sets: "3 x 10-12", weight: "24 kg" },
      { name: "Cable Chest Fly", sets: "3 x 12-15", weight: "15 kg" },
    ],
  },
  {
    day: "TUE",
    focus: "Pull",
    exercises: [
      { name: "Barbell Deadlift", sets: "4 x 6-8", weight: "100 kg" },
      { name: "Wide-Grip Lat Pulldown", sets: "4 x 10", weight: "55 kg" },
      { name: "Seated Cable Row", sets: "3 x 12", weight: "50 kg" },
    ],
  },
  {
    day: "WED",
    focus: "Legs",
    exercises: [
      { name: "Barbell Back Squat", sets: "4 x 8-10", weight: "80 kg" },
      { name: "Romanian Deadlift", sets: "3 x 10-12", weight: "60 kg" },
      { name: "Standing Calf Raise", sets: "4 x 15", weight: "40 kg" },
    ],
  },
] as const;

const REVENUE_BARS = [42, 58, 36, 74, 61, 88, 52, 79, 94, 68, 83, 100, 72, 91] as const;

export function ProductShowcase() {
  const [activeTab, setActiveTab] = useState<RoleTab>("owner");
  const [selectedDay, setSelectedDay] = useState<number>(0);
  const [completedSets, setCompletedSets] = useState<Record<string, boolean>>({
    "Barbell Bench Press": true,
  });

  const currentTab = TABS.find((t) => t.id === activeTab) ?? TABS[0];
  const dayPlan = WORKOUT_DAYS[selectedDay];

  const toggleExercise = (name: string) => {
    setCompletedSets((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  return (
    <section
      id="tour"
      aria-labelledby="showcase-heading"
      className="relative mx-auto max-w-6xl scroll-mt-20 px-6 py-12 md:py-16"
    >
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#8B5E34] uppercase">
          Inside the workspace
        </p>
        <h2
          id="showcase-heading"
          className="mt-3 text-balance font-display font-bold text-[#33281E] text-fluid-headline"
        >
          One system, tailored to every role.
        </h2>
        <p className="mt-3 text-balance text-sm md:text-base leading-relaxed text-[#5C4D40]">
          Switch tabs to see how owners, coaches, and members use XYRO during a normal day.
        </p>
      </div>

      {/* Role Switcher */}
      <div
        role="tablist"
        aria-label="XYRO workspace roles"
        className="mx-auto mt-8 flex w-full max-w-md items-center rounded-full border border-[#E5D9C5] bg-[#F3EFEA] p-1"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`panel-${tab.id}`}
              id={`tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[40px] flex-1 rounded-full px-3 text-xs font-semibold transition-colors duration-150 ${
                isActive
                  ? "bg-white text-[#33281E] shadow-xs"
                  : "text-[#5C4D40] hover:text-[#33281E]"
              }`}
            >
              {tab.label.split(" ")[0]}
            </button>
          );
        })}
      </div>

      {/* Interactive Panel */}
      <div
        id={`panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
        className="mt-6 rounded-2xl border border-[#E5D9C5] bg-white p-5 sm:p-8"
      >
        <div className="mb-6 flex flex-col justify-between gap-3 border-b border-[#E5D9C5] pb-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-lg font-bold text-[#33281E]">
              {currentTab.label}
            </h3>
            <p className="mt-0.5 text-xs text-[#5C4D40]">{currentTab.summary}</p>
          </div>
          <Link
            href="/register"
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 text-xs font-semibold text-[#8B5E34] hover:underline"
          >
            <span>Try this workspace</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {activeTab === "owner" && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: "Active members", value: "218", hint: "+14 this month", icon: Users },
                { label: "Monthly inflow", value: "₹3.24L", hint: "Cash, UPI & online", icon: IndianRupee },
                { label: "On floor now", value: "29", hint: "30s QR verified", icon: Activity },
                { label: "Expiring in 7d", value: "11", hint: "Reminders queued", icon: BellRing },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#5C4D40]">
                        {stat.label}
                      </span>
                      <Icon className="h-3.5 w-3.5 text-[#8B5E34]" />
                    </div>
                    <p className="mt-2 font-display text-2xl font-bold text-[#33281E] tabular-nums">
                      {stat.value}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5C4D40]">{stat.hint}</p>
                  </div>
                );
              })}
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <div className="rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] p-4 lg:col-span-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold tracking-wider text-[#8B5E34] uppercase">
                    14-day revenue trend
                  </span>
                  <span className="font-mono text-[11px] text-[#5C4D40]">Illustrative</span>
                </div>
                <div
                  aria-hidden="true"
                  className="mt-4 flex h-28 items-end gap-1.5 sm:gap-2"
                >
                  {REVENUE_BARS.map((height, idx) => (
                    <div
                      key={idx}
                      style={{ height: `${height}%` }}
                      className={`flex-1 rounded-t-md transition-colors ${
                        idx >= 12 ? "bg-[#8B5E34]" : "bg-[#D4C3A9]"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] p-4">
                <span className="font-mono text-[11px] font-bold tracking-wider text-[#8B5E34] uppercase">
                  Action queue
                </span>
                <ul className="mt-3 space-y-2.5 text-xs">
                  {[
                    { title: "Monthly plan expiring", meta: "Due in 2 days", pill: "WhatsApp ready" },
                    { title: "Quarterly renewal", meta: "Due in 4 days", pill: "Email sent" },
                    { title: "14d inactive check-in", meta: "Follow-up task", pill: "Call list" },
                  ].map((item) => (
                    <li
                      key={item.title}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#E5D9C5] bg-white px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#33281E]">{item.title}</p>
                        <p className="text-[11px] text-[#5C4D40]">{item.meta}</p>
                      </div>
                      <span className="shrink-0 rounded-full border border-[#E5D9C5] bg-[#F9F8F6] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#8B5E34]">
                        {item.pill}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {activeTab === "trainer" && (
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="space-y-2 lg:col-span-1">
              <p className="font-mono text-[11px] font-bold tracking-wider text-[#8B5E34] uppercase">
                Split schedule
              </p>
              <div className="flex gap-2 lg:flex-col">
                {WORKOUT_DAYS.map((d, idx) => {
                  const active = selectedDay === idx;
                  return (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() => setSelectedDay(idx)}
                      className={`flex min-h-[44px] flex-1 items-center justify-between rounded-xl border px-4 py-2.5 text-left text-xs transition-colors ${
                        active
                          ? "border-[#8B5E34] bg-[#F3EFEA] text-[#33281E]"
                          : "border-[#E5D9C5] bg-[#F9F8F6] text-[#5C4D40] hover:border-[#8B5E34]"
                      }`}
                    >
                      <span className="font-mono font-bold">{d.day}</span>
                      <span className="font-semibold">{d.focus}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] p-4 lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Dumbbell className="h-4 w-4 text-[#8B5E34]" />
                  <span className="font-display text-sm font-bold text-[#33281E]">
                    {dayPlan.day} · {dayPlan.focus} session
                  </span>
                </div>
                <span className="rounded-full border border-[#E5D9C5] bg-white px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#5C4D40]">
                  3 exercises
                </span>
              </div>
              <div className="divide-y divide-[#E5D9C5] rounded-xl border border-[#E5D9C5] bg-white">
                {dayPlan.exercises.map((ex) => (
                  <div
                    key={ex.name}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                  >
                    <span className="font-semibold text-[#33281E]">{ex.name}</span>
                    <div className="flex items-center gap-3 font-mono text-[11px] text-[#5C4D40] tabular-nums">
                      <span>{ex.sets}</span>
                      <span className="rounded-md bg-[#F3EFEA] px-2 py-0.5 font-semibold text-[#8B5E34]">
                        {ex.weight}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "member" && (
          <div className="grid gap-5 md:grid-cols-2">
            <div className="flex flex-col justify-between rounded-xl border border-[#E5D9C5] bg-[#33281E] p-5 text-white">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold tracking-[0.18em] text-[#E5D9C5] uppercase">
                  Member pass
                </span>
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
                  Active
                </span>
              </div>
              <div className="mt-5 flex items-center gap-4 rounded-xl bg-white p-4 text-[#33281E]">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-[#E5D9C5] bg-[#F9F8F6] text-[#33281E]">
                  <QrCode className="h-10 w-10" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold">30-second QR pass</p>
                  <p className="mt-0.5 text-xs text-[#5C4D40]">
                    Auto-rotates every 30s and keeps the screen awake in Gate Mode.
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-[#E5D9C5]">
                <span>Works on any phone browser</span>
                <span className="font-mono font-semibold text-white">24 days left</span>
              </div>
            </div>

            <div className="rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-display text-sm font-bold text-[#33281E]">
                  Today&apos;s session checklist
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#E5D9C5] bg-white px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#8B5E34]">
                  <Timer className="h-3 w-3" />
                  60s rest
                </span>
              </div>
              <div className="space-y-2">
                {WORKOUT_DAYS[0].exercises.map((ex) => {
                  const done = Boolean(completedSets[ex.name]);
                  return (
                    <button
                      key={ex.name}
                      type="button"
                      onClick={() => toggleExercise(ex.name)}
                      className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                        done
                          ? "border-[#8B5E34] bg-[#F3EFEA] text-[#33281E]"
                          : "border-[#E5D9C5] bg-white text-[#33281E] hover:border-[#8B5E34]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 font-semibold">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            done
                              ? "border-[#8B5E34] bg-[#8B5E34] text-white"
                              : "border-[#D4C3A9] bg-white"
                          }`}
                        >
                          {done && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <span className={done ? "line-through text-[#5C4D40]" : ""}>
                          {ex.name}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-[#5C4D40] tabular-nums">
                        {ex.sets}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
