"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function RoiCalculator() {
  const [members, setMembers] = useState(180);
  const [avgFee, setAvgFee] = useState(1500);
  const [leakPct, setLeakPct] = useState(12);

  const monthlyRevenue = members * avgFee;
  const monthlyLeak = Math.round(monthlyRevenue * (leakPct / 100));
  const annualRecovered = monthlyLeak * 12;

  return (
    <section
      aria-labelledby="roi-heading"
      className="mx-auto max-w-6xl px-6 py-16 md:py-20"
    >
      <div className="overflow-hidden rounded-2xl border border-[#E5D9C5] bg-white">
        <div className="grid gap-0 lg:grid-cols-12">
          {/* Controls */}
          <div className="space-y-6 p-6 sm:p-8 lg:col-span-7">
            <div>
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-[0.2em] text-[#8B5E34] uppercase">
                <Calculator className="h-3.5 w-3.5" />
                Renewal leak estimator
              </p>
              <h2
                id="roi-heading"
                className="mt-2 font-display text-2xl font-bold tracking-tight text-[#33281E] sm:text-3xl"
              >
                See what missed renewals cost your gym.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#5C4D40]">
                Estimate how much annual revenue automated reminders and 30-second QR passes help protect.
              </p>
            </div>

            <div className="space-y-5">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label htmlFor="roi-members" className="font-semibold text-[#33281E]">
                    Active members
                  </label>
                  <span className="font-mono font-bold text-[#8B5E34] tabular-nums">
                    {members}
                  </span>
                </div>
                <input
                  id="roi-members"
                  type="range"
                  min={30}
                  max={1000}
                  step={10}
                  value={members}
                  onChange={(e) => setMembers(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-[#8B5E34]"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label htmlFor="roi-fee" className="font-semibold text-[#33281E]">
                    Average monthly fee
                  </label>
                  <span className="font-mono font-bold text-[#8B5E34] tabular-nums">
                    {formatInr(avgFee)}
                  </span>
                </div>
                <input
                  id="roi-fee"
                  type="range"
                  min={500}
                  max={8000}
                  step={100}
                  value={avgFee}
                  onChange={(e) => setAvgFee(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-[#8B5E34]"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label htmlFor="roi-leak" className="font-semibold text-[#33281E]">
                    Estimated overdue / shared-pass leak
                  </label>
                  <span className="font-mono font-bold text-[#8B5E34] tabular-nums">
                    {leakPct}%
                  </span>
                </div>
                <input
                  id="roi-leak"
                  type="range"
                  min={3}
                  max={30}
                  step={1}
                  value={leakPct}
                  onChange={(e) => setLeakPct(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-[#8B5E34]"
                />
              </div>
            </div>
          </div>

          {/* Result Panel */}
          <div className="flex flex-col justify-between bg-[#231B14] p-6 text-white sm:p-8 lg:col-span-5">
            <div className="space-y-4">
              <p className="font-mono text-[10px] font-bold tracking-[0.2em] text-[#E5D9C5]/75 uppercase">
                Estimated revenue at risk
              </p>
              <div>
                <p className="font-display text-4xl font-extrabold tracking-tight text-white tabular-nums sm:text-5xl">
                  {formatInr(annualRecovered)}
                </p>
                <p className="mt-1 text-xs text-[#E5D9C5]/80">per year</p>
              </div>

              <div className="space-y-2 border-t border-[#33281E] pt-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#E5D9C5]/75">Monthly collections</span>
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {formatInr(monthlyRevenue)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#E5D9C5]/75">Monthly leak prevented</span>
                  <span className="font-mono font-semibold text-[#D4A373] tabular-nums">
                    {formatInr(monthlyLeak)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              <Link
                href="/register"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#8B5E34] px-5 text-sm font-semibold text-white transition hover:bg-[#A07850]"
              >
                <span>Start free workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <p className="text-center text-[11px] text-[#E5D9C5]/65">
                Illustrative estimate based on your inputs.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
