"use client";

import { useState } from "react";
import { Share2, Copy, Check, Gift } from "lucide-react";

export function ReferralShareCard({
  gymCode,
  gymName,
  memberId,
}: {
  gymCode: string;
  gymName: string;
  memberId: string;
}) {
  const [copied, setCopied] = useState(false);

  const getReferralUrl = () => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://xyro.fitness";
    return `${origin}/trial/${encodeURIComponent(gymCode)}?ref=${encodeURIComponent(memberId)}`;
  };

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(getReferralUrl());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted webviews
    }
  }

  function handleShareWhatsApp() {
    const url = getReferralUrl();
    const text = `Join me at ${gymName}! Claim a free 1-day trial pass with my referral link: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#E5D9C5] bg-gradient-to-br from-white to-[#FAF6F0] p-5 shadow-[0_4px_20px_rgba(51,40,30,0.03)] sm:flex-row sm:items-center sm:p-6">
      <div className="flex items-start gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#8B5E34]/12 text-[#8B5E34]">
          <Gift className="h-5 w-5" />
        </div>
        <div>
          <h3 className="font-display text-base font-bold text-[#33281E]">
            Invite a Friend for a Free 1-Day Pass
          </h3>
          <p className="mt-0.5 text-xs text-[#6B5B4D]">
            Share your personal link — reception tracks every trial referral under your ID ({memberId}).
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E5D9C5] bg-white px-3.5 text-xs font-semibold text-[#33281E] transition hover:border-[#8B5E34] cursor-pointer"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5 text-[#8B5E34]" />}
          <span>{copied ? "Copied!" : "Copy Link"}</span>
        </button>
        <button
          type="button"
          onClick={handleShareWhatsApp}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#8B5E34] px-3.5 text-xs font-semibold text-white transition hover:bg-[#754E29] cursor-pointer"
        >
          <Share2 className="h-3.5 w-3.5" />
          <span>Share</span>
        </button>
      </div>
    </div>
  );
}
