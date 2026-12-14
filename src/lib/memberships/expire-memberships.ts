import "server-only";
import prisma from "@/lib/db";

/**
 * Transitions ACTIVE memberships whose endDate is in the past to EXPIRED.
 * If a gym enabled autoSuspendOnExpiry and the member has no remaining active
 * membership, marks the member inactive so access checks reflect expiry.
 */
export async function expireOverdueMemberships(
  now: Date = new Date()
): Promise<{ expiredMemberships: number; autoSuspendedMembers: number }> {
  const overdue = await prisma.membership.findMany({
    where: {
      status: "ACTIVE",
      endDate: { lt: now },
    },
    select: {
      id: true,
      gymId: true,
      memberId: true,
    },
    take: 500,
  });

  if (overdue.length === 0) {
    return { expiredMemberships: 0, autoSuspendedMembers: 0 };
  }

  const membershipIds = overdue.map((m) => m.id);
  const gymIds = Array.from(new Set(overdue.map((m) => m.gymId)));

  const settingsWithSuspend = await prisma.gymSettings.findMany({
    where: {
      gymId: { in: gymIds },
      autoSuspendOnExpiry: true,
    },
    select: { gymId: true },
  });

  const suspendGymIds = new Set(settingsWithSuspend.map((s) => s.gymId));
  const candidateMemberIds = Array.from(
    new Set(overdue.filter((m) => suspendGymIds.has(m.gymId)).map((m) => m.memberId))
  );

  const result = await prisma.$transaction(async (tx) => {
    const expiredUpdate = await tx.membership.updateMany({
      where: {
        id: { in: membershipIds },
        status: "ACTIVE",
      },
      data: {
        status: "EXPIRED",
        daysRemaining: 0,
      },
    });

    let autoSuspendedMembers = 0;
    if (candidateMemberIds.length > 0) {
      const stillActive = await tx.membership.findMany({
        where: {
          memberId: { in: candidateMemberIds },
          status: "ACTIVE",
          endDate: { gte: now },
        },
        select: { memberId: true },
      });
      const keepActiveSet = new Set(stillActive.map((m) => m.memberId));
      const toSuspend = candidateMemberIds.filter((id) => !keepActiveSet.has(id));

      if (toSuspend.length > 0) {
        const suspended = await tx.member.updateMany({
          where: {
            id: { in: toSuspend },
            isActive: true,
          },
          data: { isActive: false },
        });
        autoSuspendedMembers = suspended.count;
      }
    }

    return {
      expiredMemberships: expiredUpdate.count,
      autoSuspendedMembers,
    };
  });

  return result;
}
