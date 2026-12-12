import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { expireStalePendingPayments } from "@/lib/payments/expire-pending-payments";
import { sendAppEmail } from "@/lib/email";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

const REMINDER_WINDOWS = [
  { days: 30, field: "expiryReminder30Days" },
  { days: 15, field: "expiryReminder15Days" },
  { days: 7, field: "expiryReminder7Days" },
  { days: 3, field: "expiryReminder3Days" },
  { days: 1, field: "expiryReminder1Day" },
] as const;

function isAuthorised(request: Request, secret: string): boolean {
  const bearer = request.headers.get("authorization");
  if (bearer === `Bearer ${secret}`) return true;
  return request.headers.get("x-cron-secret") === secret;
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    console.error("[Cron Reminders]: CRON_SECRET is not configured.");
    return NextResponse.json({ error: "Cron not configured" }, { status: 503 });
  }
  if (!isAuthorised(request, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  let emailsSent = 0;
  let skipped = 0;
  let failed = 0;

  const gyms = await prisma.gymSettings.findMany({
    where: {
      OR: REMINDER_WINDOWS.map((window) => ({ [window.field]: true })),
    },
    select: {
      gymId: true,
      expiryReminder30Days: true,
      expiryReminder15Days: true,
      expiryReminder7Days: true,
      expiryReminder3Days: true,
      expiryReminder1Day: true,
    },
  });

  for (const settings of gyms) {
    const gym = await prisma.gym.findFirst({
      where: { id: settings.gymId, deletedAt: null },
      select: { name: true },
    });
    if (!gym) continue;

    for (const window of REMINDER_WINDOWS) {
      if (!settings[window.field]) continue;

      const windowStart = new Date(startOfToday.getTime() + window.days * 86400000);
      const windowEnd = new Date(windowStart.getTime() + 86400000);

      const memberships = await prisma.membership.findMany({
        where: {
          gymId: settings.gymId,
          status: "ACTIVE",
          endDate: { gte: windowStart, lt: windowEnd },
        },
        include: {
          plan: { select: { name: true } },
          member: {
            include: {
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
        take: 500,
      });

      for (const membership of memberships) {
        const email = membership.member.user.email?.trim();
        if (!email || email.endsWith("@xyro.local") || !email.includes("@")) {
          skipped += 1;
          continue;
        }

        // One reminder per member, per day window, per day.
        const alreadySent = await prisma.notification.findFirst({
          where: {
            userId: membership.member.user.id,
            gymId: settings.gymId,
            type: "MEMBERSHIP_EXPIRY",
            createdAt: { gte: startOfToday },
            metadata: { path: ["days"], equals: window.days },
          },
          select: { id: true },
        });
        if (alreadySent) {
          skipped += 1;
          continue;
        }

        const expiry = formatDate(membership.endDate);
        const result = await sendAppEmail({
          to: email,
          subject: `Your ${gym.name} membership ends in ${window.days} day${window.days === 1 ? "" : "s"}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E5D9C5; border-radius: 16px; background-color: #FAF8F5;">
              <h2 style="color: #8B5E34; margin-top: 0;">Membership renewal reminder</h2>
              <p style="color: #33281E; font-size: 14px; line-height: 1.6;">Hello ${membership.member.user.name},</p>
              <p style="color: #33281E; font-size: 14px; line-height: 1.6;">
                Your ${membership.plan?.name || "gym"} membership at ${gym.name} ends on <strong>${expiry}</strong>
                (${window.days} day${window.days === 1 ? "" : "s"} from now).
              </p>
              <p style="color: #33281E; font-size: 14px; line-height: 1.6;">Contact the front desk to renew and keep your access.</p>
              <p style="font-size: 12px; color: #6B5B4D;">This is an automated message from ${gym.name}.</p>
            </div>
          `,
        });

        if (!result.ok) {
          failed += 1;
          continue;
        }

        await prisma.notification.create({
          data: {
            gymId: settings.gymId,
            userId: membership.member.user.id,
            type: "MEMBERSHIP_EXPIRY",
            title: `Membership ends in ${window.days} day${window.days === 1 ? "" : "s"}`,
            message: `Your membership ends on ${expiry}.`,
            metadata: { days: window.days, membershipId: membership.id },
          },
        });
        emailsSent += 1;
      }
    }
  }

  // Close renewal requests that never got a provider callback.
  const expiry = await expireStalePendingPayments(now);

  return NextResponse.json({
    ok: true,
    emailsSent,
    skipped,
    failed,
    expiredPayments: expiry.expired,
    ranAt: now.toISOString(),
  });
}
