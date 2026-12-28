import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  className,
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  accent?: string;
  hint?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[#E5D9C5] bg-white p-5 transition-colors duration-150 hover:border-[#8B5E34]",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-bold tracking-wider text-[#5C4D40] uppercase">
          {label}
        </span>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#F9F8F6] border border-[#E5D9C5] text-[#8B5E34]">
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="mt-2 font-display text-2xl font-bold tracking-tight text-[#33281E] tabular-nums">
        {value}
      </div>
      {hint && <p className="mt-1 text-[11px] font-medium text-[#5C4D40]">{hint}</p>}
    </div>
  );
}
