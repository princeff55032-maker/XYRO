"use client";

import { useState } from "react";
import { formatCurrency } from "@/lib/utils";

type PointData = {
  label: string;
  value: number;
};

/**
 * Crisp gridlined area/line chart with interactive hover readout.
 */
export function AreaTrendChart({
  data,
  color = "#8B5E34",
  isCurrency = false,
}: {
  data: PointData[];
  color?: string;
  isCurrency?: boolean;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const w = 520;
  const h = 180;
  const padX = 36;
  const padTop = 26;
  const padBot = 28;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBot;

  const points = data.map((d, i) => {
    const x = data.length === 1 ? w / 2 : padX + (i / (data.length - 1)) * plotW;
    const y = padTop + plotH - (d.value / maxVal) * plotH;
    return { x, y, ...d };
  });

  const lineD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const areaD =
    points.length > 0
      ? `${lineD} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
      : "";

  const activePoint = hoverIdx !== null ? points[hoverIdx] : points[points.length - 1];
  const formatVal = (v: number) => (isCurrency ? formatCurrency(v) : v.toLocaleString("en-IN"));

  return (
    <div className="space-y-3">
      {activePoint && (
        <div className="flex items-baseline justify-between rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-3.5 py-2 text-xs">
          <span className="font-mono text-[11px] font-semibold text-[#5C4D40]">
            {activePoint.label}
          </span>
          <span className="font-display text-base font-bold text-[#33281E] tabular-nums">
            {formatVal(activePoint.value)}
          </span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-44 w-full overflow-visible"
        role="img"
        aria-label="Trend chart"
      >
        <defs>
          <linearGradient id={`area-grad-${isCurrency ? "c" : "n"}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal dashed gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((step) => {
          const y = padTop + plotH * (1 - step);
          return (
            <line
              key={step}
              x1={padX}
              x2={w - padX}
              y1={y}
              y2={y}
              stroke="#E5D9C5"
              strokeWidth="1"
              strokeDasharray={step === 0 ? "0" : "3 3"}
            />
          );
        })}

        {areaD && <path d={areaD} fill={`url(#area-grad-${isCurrency ? "c" : "n"})`} />}
        {lineD && (
          <path
            d={lineD}
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {points.map((p, i) => {
          const isHovered = hoverIdx === i;
          return (
            <g
              key={p.label}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={p.x - plotW / Math.max(data.length, 1) / 2}
                y={0}
                width={plotW / Math.max(data.length, 1)}
                height={h}
                fill="transparent"
              />
              {isHovered && (
                <line
                  x1={p.x}
                  x2={p.x}
                  y1={padTop}
                  y2={padTop + plotH}
                  stroke={color}
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.5"
                />
              )}
              <circle
                cx={p.x}
                cy={p.y}
                r={isHovered ? 6 : 4}
                fill={color}
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <text
                x={p.x}
                y={h - 8}
                textAnchor="middle"
                className="fill-[#5C4D40]"
                fontSize="10"
                fontFamily="monospace"
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * Gridlined vertical bar chart with hover highlight.
 */
export function ColumnTrendChart({
  data,
  color = "#A07850",
}: {
  data: PointData[];
  color?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxVal = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="flex h-48 items-end gap-2.5 pt-6">
      {data.map((d, i) => {
        const pct = Math.max(d.value > 0 ? 8 : 3, Math.round((d.value / maxVal) * 100));
        const active = hoverIdx === i;
        return (
          <div
            key={d.label}
            onMouseEnter={() => setHoverIdx(i)}
            onMouseLeave={() => setHoverIdx(null)}
            className="flex h-full flex-1 flex-col items-center justify-end gap-2"
          >
            <span
              className={`font-mono text-[10px] font-bold tabular-nums transition-opacity ${
                active || d.value === maxVal ? "text-[#33281E] opacity-100" : "text-[#5C4D40] opacity-75"
              }`}
            >
              {d.value}
            </span>
            <div className="flex h-32 w-full items-end rounded-lg bg-[#F3EFEA]/70 p-0.5">
              <div
                style={{
                  height: `${pct}%`,
                  backgroundColor: active ? "#8B5E34" : color,
                }}
                className="w-full rounded-md transition-all duration-200"
              />
            </div>
            <span className="font-mono text-[10px] font-semibold text-[#5C4D40]">
              {d.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Clean horizontal revenue leaderboard (no cramped rotated SVG labels).
 */
export function RankedRevenueBars({
  rows,
  onSelectGymCode,
}: {
  rows: { name: string; revenue: number; gymCode: string }[];
  onSelectGymCode?: (gymCode: string) => void;
}) {
  const max = Math.max(...rows.map((r) => r.revenue), 1);

  if (rows.length === 0) {
    return (
      <p className="py-10 text-center text-xs text-[#5C4D40]">
        No processed gym revenue yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((row, idx) => {
        const pct = Math.max(row.revenue > 0 ? 4 : 0, Math.round((row.revenue / max) * 100));
        return (
          <button
            key={row.gymCode}
            type="button"
            onClick={() => onSelectGymCode?.(row.gymCode)}
            className="group block w-full space-y-1.5 text-left cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#F3EFEA] font-mono text-[10px] font-bold text-[#5C4D40] tabular-nums">
                  {idx + 1}
                </span>
                <span className="truncate font-semibold text-[#33281E] group-hover:text-[#8B5E34] group-hover:underline">
                  {row.name}
                </span>
                <span className="hidden font-mono text-[10px] text-[#5C4D40] sm:inline">
                  {row.gymCode}
                </span>
              </div>
              <span className="shrink-0 font-mono text-xs font-bold text-[#33281E] tabular-nums">
                {formatCurrency(row.revenue)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#F3EFEA]">
              <div
                style={{ width: `${pct}%` }}
                className="h-full rounded-full bg-[#8B5E34] transition-all duration-300 group-hover:bg-[#754E29]"
              />
            </div>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Stacked horizontal bar showing plan share by tenant count + MRR contribution.
 */
export function PlanDistributionChart({
  segments,
}: {
  segments: Array<{ label: string; count: number; mrr: number; color: string }>;
}) {
  const totalCount = segments.reduce((sum, s) => sum + s.count, 0) || 1;
  const totalMrr = segments.reduce((sum, s) => sum + s.mrr, 0);

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]">
            Tenant Share
          </span>
          <span className="font-mono text-xs font-bold text-[#33281E] tabular-nums">
            {segments.reduce((s, x) => s + x.count, 0)} workspaces
          </span>
        </div>
        <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-[#F3EFEA]">
          {segments.map((seg) => {
            const pct = (seg.count / totalCount) * 100;
            if (pct <= 0) return null;
            return (
              <div
                key={seg.label}
                style={{ width: `${pct}%`, backgroundColor: seg.color }}
                title={`${seg.label}: ${seg.count} gyms`}
                className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
              />
            );
          })}
        </div>
      </div>

      <div className="divide-y divide-[#E5D9C5] rounded-xl border border-[#E5D9C5] bg-[#F9F8F6]">
        {segments.map((seg) => {
          const share = Math.round((seg.count / totalCount) * 100);
          return (
            <div
              key={seg.label}
              className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="h-3 w-3 shrink-0 rounded-sm"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="font-semibold text-[#33281E]">{seg.label}</span>
              </div>
              <div className="flex items-center gap-4 font-mono tabular-nums">
                <span className="text-[11px] text-[#5C4D40]">
                  {seg.count} ({share}%)
                </span>
                <span className="w-20 text-right font-bold text-[#33281E]">
                  {formatCurrency(seg.mrr)}
                </span>
              </div>
            </div>
          );
        })}
        <div className="flex items-center justify-between px-4 py-2.5 text-xs font-bold">
          <span className="text-[#33281E]">Total Monthly SaaS MRR</span>
          <span className="font-mono text-[#8B5E34] tabular-nums">
            {formatCurrency(totalMrr)}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Triangular M0–M5 cohort retention heatmap computed from real tenant activity.
 */
export function CohortRetentionHeatmap({
  cohorts,
}: {
  cohorts: Array<{ month: string; size: number; retention: Array<number | null> }>;
}) {
  const columns = ["M0", "M1", "M2", "M3", "M4", "M5"];

  const cellStyle = (pct: number | null) => {
    if (pct === null) return "bg-[#F9F8F6] text-[#5C4D40]/40";
    if (pct >= 80) return "bg-[#33281E] text-white";
    if (pct >= 60) return "bg-[#8B5E34] text-white";
    if (pct >= 40) return "bg-[#A07850]/85 text-white";
    if (pct >= 20) return "bg-[#E5D9C5] text-[#33281E]";
    return "bg-[#F3EFEA] text-[#5C4D40]";
  };

  if (cohorts.length === 0) {
    return (
      <p className="py-10 text-center text-xs text-[#5C4D40]">
        Cohort history will appear once workspaces span multiple months.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[440px] border-separate border-spacing-1 text-xs">
        <thead>
          <tr className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]">
            <th className="px-2 py-1.5 text-left">Cohort</th>
            <th className="px-2 py-1.5 text-right">Size</th>
            {columns.map((c) => (
              <th key={c} className="px-2 py-1.5 text-center">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cohorts.map((row) => (
            <tr key={row.month}>
              <td className="whitespace-nowrap px-2 py-1.5 font-mono font-semibold text-[#33281E]">
                {row.month}
              </td>
              <td className="px-2 py-1.5 text-right font-mono text-[#5C4D40] tabular-nums">
                {row.size}
              </td>
              {columns.map((_, idx) => {
                const val = row.retention[idx] ?? null;
                return (
                  <td
                    key={idx}
                    className={`rounded-lg px-2 py-2 text-center font-mono text-[11px] font-bold tabular-nums ${cellStyle(val)}`}
                  >
                    {val === null ? "—" : `${val}%`}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Compact SaaS MRR & risk snapshot bar.
 */
export function MrrWaterfallBar({
  activeMrr,
  expiringRiskMrr,
  upgradeOpportunityMrr,
}: {
  activeMrr: number;
  expiringRiskMrr: number;
  upgradeOpportunityMrr: number;
}) {
  const rows = [
    { label: "Active Recurring MRR", amount: activeMrr, tone: "text-emerald-800", bar: "bg-emerald-600" },
    { label: "At Risk (Expiring ≤ 7d)", amount: expiringRiskMrr, tone: "text-amber-800", bar: "bg-amber-500" },
    { label: "Free → Starter Upside", amount: upgradeOpportunityMrr, tone: "text-[#8B5E34]", bar: "bg-[#8B5E34]" },
  ];
  const max = Math.max(activeMrr, expiringRiskMrr, upgradeOpportunityMrr, 1);

  return (
    <div className="space-y-4">
      {rows.map((row) => (
        <div key={row.label} className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#33281E]">{row.label}</span>
            <span className={`font-mono font-bold tabular-nums ${row.tone}`}>
              {formatCurrency(row.amount)}/mo
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F3EFEA]">
            <div
              style={{ width: `${Math.max(row.amount > 0 ? 5 : 0, Math.round((row.amount / max) * 100))}%` }}
              className={`h-full rounded-full transition-all duration-300 ${row.bar}`}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
