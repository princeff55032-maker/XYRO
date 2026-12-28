import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { expireStalePendingPayments } from "@/lib/payments/expire-pending-payments";
import { expireOverdueMemberships } from "@/lib/memberships/expire-memberships";
import { sendAppEmail } from "@/lib/email";
import { sendWhatsAppMessage } from "@/lib/whatsapp";
import { formatDate } from "@/lib/utils";
import { verifyCronRequest } from "@/lib/cron-auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const REMINDER_WINDOWS = [
  { days: 30, field: "expiryReminder30Days" },
  { days: 15, field: "expiryReminder15Days" },
  { days: 7, field: "expiryReminder7Days" },
  { days: 3, field: "expiryReminder3Days" },
  { days: 1, field: "expiryReminder1Day" },
] as const;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    console.error("[Cron Reminders]: CRON_SECRET is not configured.");
    return NextResponse.json({ error: "Cron not configured" }, { status: 503 });
  }
  if (!verifyCronRequest(request, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  // Transition overdue active memberships to EXPIRED (and suspend if enabled).
  const membershipSweep = await expireOverdueMemberships(now);

  let emailsSent = 0;
  let whatsAppSent = 0;
  let skipped = 0;
  let failed = 0;

  const gyms = await prisma.gymSettings.findMany({
    where: {
      OR: REMINDER_WINDOWS.map((window) => ({ [window.field]: true })),
    },
    select: {
      gymId: true,
      enableEmail: true,
      enableWhatsapp: true,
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
              user: { select: { id: true, name: true, email: true, phone: true } },
            },
          },
        },
        take: 500,
      });

      for (const membership of memberships) {
        const email = membership.member.user.email?.trim();
        const phone = membership.member.user.phone?.trim();
        const canEmail =
          settings.enableEmail && Boolean(email && !email.endsWith("@xyro.local") && email.includes("@"));
        const canWhatsApp = settings.enableWhatsapp && Boolean(phone && phone.length >= 10);

        if (!canEmail && !canWhatsApp) {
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
        const appUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://xyro.fitness").replace(/\/+$/, "");
        const renewUrl = `${appUrl}/member?renew=1`;
        let deliveredAny = false;

        if (canEmail && email) {
          const safeGymName = escapeHtml(gym.name);
          const safeMemberName = escapeHtml(membership.member.user.name);
          const safePlanName = escapeHtml(membership.plan?.name || "gym");
          const result = await sendAppEmail({
            to: email,
            subject: `Your ${gym.name} membership ends in ${window.days} day${window.days === 1 ? "" : "s"}`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E5D9C5; border-radius: 16px; background-color: #FAF8F5;">
                <h2 style="color: #8B5E34; margin-top: 0;">Membership renewal reminder</h2>
                <p style="color: #33281E; font-size: 14px; line-height: 1.6;">Hello ${safeMemberName},</p>
                <p style="color: #33281E; font-size: 14px; line-height: 1.6;">
                  Your ${safePlanName} membership at ${safeGymName} ends on <strong>${expiry}</strong>
                  (${window.days} day${window.days === 1 ? "" : "s"} from now).
                </p>
                <div style="margin: 24px 0;">
                  <a href="${renewUrl}" style="display: inline-block; background-color: #8B5E34; color: #FFFFFF; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 10px;">
                    Renew Membership Online &rarr;
                  </a>
                </div>
                <p style="color: #33281E; font-size: 13px; line-height: 1.6;">Or visit the front desk to renew and keep your gym access uninterrupted.</p>
                <p style="font-size: 12px; color: #6B5B4D;">This is an automated message from ${safeGymName}.</p>
              </div>
            `,
          });

          if (result.ok) {
            emailsSent += 1;
            deliveredAny = true;
          } else {
            failed += 1;
          }
        }

        if (canWhatsApp && phone) {
          const waResult = await sendWhatsAppMessage({
            gymId: settings.gymId,
            recipientPhone: phone,
            templateName: `expiry_${window.days}d`,
            message: `Hello ${membership.member.user.name}, your ${membership.plan?.name || "gym"} membership at ${gym.name} ends on ${expiry} (${window.days} day${window.days === 1 ? "" : "s"} remaining). Renew online: ${renewUrl}`,
          });
          if (waResult.ok) {
            whatsAppSent += 1;
            deliveredAny = true;
          }
        }

        if (!deliveredAny) {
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
      }
    }
  }

  // Close renewal requests that never got a provider callback.
  const expiry = await expireStalePendingPayments(now);

  return NextResponse.json({
    ok: true,
    emailsSent,
    whatsAppSent,
    skipped,
    failed,
    expiredPayments: expiry.expired,
    expiredMemberships: membershipSweep.expiredMemberships,
    autoSuspendedMembers: membershipSweep.autoSuspendedMembers,
    ranAt: now.toISOString(),
  });
}
