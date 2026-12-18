"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Workspace Error Boundary]:", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-3xl border border-[#E5D9C5] bg-white p-8 text-center shadow-[0_12px_40px_rgba(51,40,30,0.06)]">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 border border-amber-200">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h2 className="font-display text-xl font-bold text-[#33281E]">
          Something went wrong loading this view
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[#5C4D40]">
          Your workspace data is safe. Try reloading this section or return to Overview.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#8B5E34] px-4 text-xs font-semibold text-white hover:bg-[#754E29] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Try Again</span>
          </button>
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-4 text-xs font-semibold text-[#33281E] hover:border-[#8B5E34]"
          >
            Overview
          </Link>
        </div>
      </div>
    </div>
  );
}
