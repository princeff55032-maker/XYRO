import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CheckCircle2, Database, Mail, ShieldCheck, CreditCard } from "lucide-react";
import prisma from "@/lib/db";

export const metadata: Metadata = {
  title: "System Status — XYRO",
  description: "Live operational health for XYRO database, sign-in, payments, and notification services.",
};

export const dynamic = "force-dynamic";

export default async function StatusPage() {
  const startedAt = Date.now();
  let dbUp = false;
  let dbLatencyMs = 0;

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbUp = true;
    dbLatencyMs = Date.now() - startedAt;
  } catch {
    dbUp = false;
    dbLatencyMs = Date.now() - startedAt;
  }

  const services = [
    {
      name: "Core Database (PostgreSQL)",
      description: "Member records, attendance, invoices, and tenant isolation.",
      ok: dbUp,
      detail: dbUp ? `${dbLatencyMs} ms latency` : "Unavailable",
      icon: Database,
    },
    {
      name: "Authentication & 30s QR Passes",
      description: "Workspace login, role verification, and signed QR generation.",
      ok: Boolean(process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET),
      detail: Boolean(process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET)
        ? "Operational"
        : "Configuration needed",
      icon: ShieldCheck,
    },
    {
      name: "Online Payments (Razorpay)",
      description: "Online membership renewals and SaaS plan upgrades.",
      ok: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      detail: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
        ? "Configured"
        : "Counter-only mode",
      icon: CreditCard,
    },
    {
      name: "Email & Automated Reminders",
      description: "Receipts, password resets, and membership expiry alerts.",
      ok: Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST),
      detail: Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST)
        ? "Configured"
        : "Not configured",
      icon: Mail,
    },
  ];

  const allCoreHealthy = dbUp;

  return (
    <main className="min-h-screen bg-[#F9F8F6] px-6 py-14 text-[#33281E]">
      <div className="mx-auto max-w-3xl space-y-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C4D40] hover:text-[#33281E]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to XYRO
        </Link>

        <div
          className={`rounded-2xl border p-6 sm:p-8 ${
            allCoreHealthy
              ? "border-emerald-200 bg-emerald-50/70"
              : "border-red-200 bg-red-50"
          }`}
        >
          <div className="flex items-start gap-3">
            {allCoreHealthy ? (
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
            ) : (
              <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-700" />
            )}
            <div>
              <h1 className="font-display text-2xl font-bold text-[#33281E]">
                {allCoreHealthy ? "All core systems operational" : "Service degradation detected"}
              </h1>
              <p className="mt-1 text-xs text-[#5C4D40] font-mono tabular-nums">
                Checked live at {new Date().toUTCString()}
              </p>
            </div>
          </div>
        </div>

        <div className="divide-y divide-[#E5D9C5] overflow-hidden rounded-2xl border border-[#E5D9C5] bg-white">
          {services.map((svc) => {
            const Icon = svc.icon;
            return (
              <div
                key={svc.name}
                className="flex items-center justify-between gap-4 px-5 py-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] text-[#8B5E34]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#33281E]">{svc.name}</p>
                    <p className="text-xs text-[#5C4D40]">{svc.description}</p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-3 py-1 font-mono text-[10px] font-bold tabular-nums ${
                    svc.ok
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  {svc.detail}
                </span>
              </div>
            );
          })}
        </div>

        <p className="text-center text-xs text-[#5C4D40]">
          Machine-readable endpoint:{" "}
          <a href="/api/health" className="font-mono font-semibold text-[#8B5E34] hover:underline">
            /api/health
          </a>
        </p>
      </div>
    </main>
  );
}
