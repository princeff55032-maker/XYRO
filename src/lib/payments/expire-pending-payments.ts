import "server-only";
import prisma from "@/lib/db";

/** Pending online payments older than this are closed by the daily cron. */
export const PENDING_PAYMENT_TTL_HOURS = 24;

/**
 * Close online payments that never got a provider callback, and release the
 * pending membership they were created for. Without this a request stays
 * PENDING for ever.
 */
export async function expireStalePendingPayments(
  now: Date = new Date()
): Promise<{ expired: number }> {
  const cutoff = new Date(now.getTime() - PENDING_PAYMENT_TTL_HOURS * 60 * 60 * 1000);

  const stale = await prisma.payment.findMany({
    where: {
      status: "PENDING",
      method: "ONLINE",
      createdAt: { lt: cutoff },
    },
    select: { id: true, membershipId: true },
    take: 500,
  });

  if (stale.length === 0) return { expired: 0 };

  const paymentIds = stale.map((payment) => payment.id);
  const membershipIds = stale
    .map((payment) => payment.membershipId)
    .filter((id): id is string => Boolean(id));

  await prisma.$transaction(async (tx) => {
    await tx.payment.updateMany({
      where: { id: { in: paymentIds }, status: "PENDING" },
      data: {
        status: "FAILED",
        notes: `Closed automatically after ${PENDING_PAYMENT_TTL_HOURS} hours without a provider confirmation.`,
      },
    });

    if (membershipIds.length > 0) {
      await tx.membership.updateMany({
        where: { id: { in: membershipIds }, status: "PENDING" },
        data: { status: "CANCELLED" },
      });
    }
  });

  return { expired: paymentIds.length };
}
