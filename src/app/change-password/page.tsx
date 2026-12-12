"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

type Status = { ok: boolean; message: string } | null;

function ChangePasswordForm() {
  const search = useSearchParams();
  const token = search.get("token");
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState<Status>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);

    if (password !== confirmPassword) {
      setStatus({ ok: false, message: "The two passwords do not match." });
      return;
    }
    if (password.length < 12) {
      setStatus({ ok: false, message: "Password must be at least 12 characters." });
      return;
    }

    setLoading(true);
    try {
      const response = token
        ? await fetch("/api/auth/password/reset", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token, password }),
          })
        : await fetch("/api/auth/password/change", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ currentPassword, newPassword: password }),
          });

      const data = await response.json();
      if (data.ok) {
        setStatus({
          ok: true,
          message: token
            ? "Password updated. You can sign in now."
            : "Password updated. Please sign in again with your new password.",
        });
        setPassword("");
        setConfirmPassword("");
        setCurrentPassword("");
      } else {
        setStatus({ ok: false, message: data.error || "Could not update the password." });
      }
    } catch {
      setStatus({ ok: false, message: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  const inputCls =
    "h-11 w-full rounded-xl border border-[#E5D9C5] bg-white px-3 text-sm text-[#33281E] outline-none transition-colors focus:border-[#8B5E34] focus:ring-2 focus:ring-[#8B5E34]/20";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F9F8F6] px-4 py-10 text-[#33281E]">
      <div className="w-full max-w-md rounded-3xl border border-[#E5D9C5] bg-white p-8 shadow-[0_10px_40px_rgba(51,40,30,0.06)]">
        <div className="mb-6">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8B5E34]">
            XYRO Account
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold">
            {token ? "Set your password" : "Change password"}
          </h1>
          <p className="mt-1 text-xs text-[#6B5B4D]">
            {token
              ? "Choose a strong password for your account. This link works once."
              : "Enter your current password, then choose a new one."}
          </p>
        </div>

        {status && (
          <div
            role="status"
            className={
              status.ok
                ? "mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
                : "mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            }
          >
            {status.message}
          </div>
        )}

        {status?.ok ? (
          <Link
            href={token ? "/login" : "/dashboard"}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#8B5E34] text-sm font-bold text-white transition-colors hover:bg-[#774F2B]"
          >
            {token ? "Go to sign in" : "Go to dashboard"}
          </Link>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {!token && (
              <div>
                <label htmlFor="current-password" className="mb-1.5 block text-xs font-semibold">
                  Current password
                </label>
                <input
                  id="current-password"
                  required
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className={inputCls}
                />
              </div>
            )}

            <div>
              <label htmlFor="new-password" className="mb-1.5 block text-xs font-semibold">
                New password
              </label>
              <input
                id="new-password"
                required
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputCls}
              />
              <p className="mt-1 text-[11px] text-[#6B5B4D]">
                At least 12 characters, with one capital letter, one number and one symbol.
              </p>
            </div>

            <div>
              <label htmlFor="confirm-password" className="mb-1.5 block text-xs font-semibold">
                Confirm new password
              </label>
              <input
                id="confirm-password"
                required
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={inputCls}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="h-11 w-full rounded-xl bg-[#8B5E34] text-sm font-bold text-white transition-colors hover:bg-[#774F2B] disabled:opacity-60"
            >
              {loading ? "Saving…" : token ? "Set password" : "Change password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function ChangePasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F9F8F6]">
          <p className="text-sm text-[#6B5B4D]">Loading…</p>
        </div>
      }
    >
      <ChangePasswordForm />
    </Suspense>
  );
}
