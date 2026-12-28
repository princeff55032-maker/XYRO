"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void fetch("/api/monitoring/report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: error.message || "Unhandled global error",
        digest: error.digest,
        stack: error.stack,
        path: typeof window !== "undefined" ? window.location.pathname : "/",
      }),
    }).catch(() => {});
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center bg-[#F9F8F6] px-6 text-center text-[#33281E] font-sans">
        <div className="max-w-md rounded-3xl border border-[#E5D9C5] bg-white p-8 shadow-[0_12px_40px_rgba(51,40,30,0.06)]">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8B5E34] text-lg font-bold text-white">
            X
          </div>
          <h1 className="text-xl font-bold tracking-tight">Something went wrong</h1>
          <p className="mt-2 text-sm text-[#6B5B4D]">
            An unexpected error interrupted this page. Your gym data is safe.
          </p>
          {error.digest && (
            <p className="mt-3 rounded-lg bg-[#F9F8F6] px-3 py-1.5 font-mono text-[11px] text-[#6B5B4D]">
              Ref: {error.digest}
            </p>
          )}
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="rounded-xl bg-[#8B5E34] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#754E29] cursor-pointer"
            >
              Try again
            </button>
            <Link
              href="/"
              className="rounded-xl border border-[#E5D9C5] bg-white px-5 py-2.5 text-sm font-semibold text-[#33281E] transition hover:bg-[#F3EFEA]"
            >
              Go home
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
