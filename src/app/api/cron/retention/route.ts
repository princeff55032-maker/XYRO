import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { verifyCronRequest } from "@/lib/cron-auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Audit rows are kept for at least 12 months, then deleted. */
export const AUDIT_RETENTION_MONTHS = 12;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    console.error("[Cron Retention]: CRON_SECRET is not configured.");
    return NextResponse.json({ error: "Cron not configured" }, { status: 503 });
  }
  if (!verifyCronRequest(request, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const cutoff = new Date(now);
  cutoff.setMonth(cutoff.getMonth() - AUDIT_RETENTION_MONTHS);

  try {
    const [deletedAudit, deletedRateLimits, deletedOtps] = await Promise.all([
      prisma.auditLog.deleteMany({
        where: { createdAt: { lt: cutoff } },
      }),
      prisma.rateLimitRecord.deleteMany({
        where: { expiresAt: { lt: now } },
      }),
      prisma.emailOtp.deleteMany({
        where: { expiresAt: { lt: now } },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      deleted: deletedAudit.count,
      deletedRateLimits: deletedRateLimits.count,
      deletedOtps: deletedOtps.count,
      cutoff: cutoff.toISOString(),
    });
  } catch (error) {
    console.error("[Cron Retention Error]:", error);
    return NextResponse.json({ error: "Retention job failed" }, { status: 500 });
  }
}
