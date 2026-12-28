import { Flame, ShieldCheck } from "lucide-react";

export function WeeklyConsistencyCard({
  weeklyCheckins,
  weeklyGoal = 4,
  totalRecentVisits,
}: {
  weeklyCheckins: number;
  weeklyGoal?: number;
  totalRecentVisits: number;
}) {
  const clamped = Math.min(weeklyCheckins, weeklyGoal);
  const pct = Math.round((clamped / weeklyGoal) * 100);
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  return (
    <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5D9C5] bg-white p-5 sm:flex-row sm:items-center">
      <div className="flex items-center gap-4">
        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
          <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke="#F3EFEA"
              strokeWidth="6"
            />
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke="#8B5E34"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>
          <span className="absolute font-mono text-xs font-bold text-[#33281E] tabular-nums">
            {weeklyCheckins}/{weeklyGoal}
          </span>
        </div>

        <div>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#8B5E34]">
            <Flame className="h-3.5 w-3.5" />
            Weekly Consistency
          </span>
          <p className="mt-1 font-display text-lg font-bold text-[#33281E]">
            {weeklyCheckins >= weeklyGoal
              ? "Weekly goal hit"
              : `${weeklyGoal - weeklyCheckins} session${weeklyGoal - weeklyCheckins === 1 ? "" : "s"} to weekly goal`}
          </p>
          <p className="text-xs text-[#5C4D40]">
            {totalRecentVisits} lifetime check-in{totalRecentVisits === 1 ? "" : "s"} · {weeklyGoal}/week target
          </p>
        </div>
      </div>

      <div
        className={`inline-flex items-center gap-1.5 self-start rounded-full border px-3 py-1 text-[11px] font-semibold sm:self-center ${
          weeklyCheckins >= weeklyGoal
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : "border-[#E5D9C5] bg-[#F9F8F6] text-[#5C4D40]"
        }`}
      >
        <ShieldCheck className="h-3.5 w-3.5" />
        <span>{weeklyCheckins >= weeklyGoal ? "On track" : `${pct}% complete`}</span>
      </div>
    </div>
  );
}
