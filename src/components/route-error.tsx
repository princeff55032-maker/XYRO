"use client";

import Link from "next/link";
import { useEffect } from "react";

export function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
    // Best-effort report; the endpoint logs it and forwards to the monitoring
    // webhook when one is configured.
    void fetch("/api/monitoring/report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: error.message,
        digest: error.digest,
        path: typeof window !== "undefined" ? window.location.pathname : undefined,
      }),
    }).catch(() => {});
  }, [error]);

  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center text-[#33281E]">
      <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#8B5E34]">
        Something went wrong
      </p>
      <h1 className="font-display text-2xl font-bold">This screen could not load</h1>
      <p className="max-w-md text-sm text-[#6B5B4D]">
        Try again. If the problem continues, go back to the dashboard and reload the page.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-xl bg-[#8B5E34] px-4 py-2 text-sm font-bold text-white hover:bg-[#774F2B]"
        >
          Try again
        </button>
        <Link
          href="/dashboard"
          className="rounded-xl border border-[#E5D9C5] bg-white px-4 py-2 text-sm font-semibold hover:bg-[#F3EFEA]"
        >
          Dashboard
        </Link>
      </div>
    </main>
  );
}
