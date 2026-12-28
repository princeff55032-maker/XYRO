"use server";

import prisma from "@/lib/db";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { generateRandomPassword, sendAccountSetupEmail } from "@/lib/account-setup";
import type { GymStatus, SubscriptionPlan, SubscriptionStatus, AccountStatus } from "@prisma/client";

export type AdminActionResult<T = unknown> = {
  ok: boolean;
  error?: string;
  data?: T;
};

function safeAdminError(e: unknown, fallback: string): string {
  if (e instanceof Error && (e.message.startsWith("Unauthorized") || e.message.startsWith("Forbidden"))) {
    return e.message;
  }
  console.error("[Admin Action Error]:", e);
  return fallback;
}

async function requireSuperAdmin() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized: Active session required");
  }

  // Re-verify user role and status directly from database
  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
  });

  if (!dbUser || dbUser.deletedAt || dbUser.status !== "ACTIVE" || dbUser.role !== "SUPER_ADMIN") {
    throw new Error("Forbidden: Super Admin access required");
  }

  return { session, user: dbUser };
}

// ── Gym Management ─────────────────────────────────────────────

export async function toggleGymStatusAction(
  gymId: string,
  newStatus: GymStatus
): Promise<AdminActionResult> {
  try {
    const { user: admin } = await requireSuperAdmin();

    const updated = await prisma.gym.update({
      where: { id: gymId },
      data: { status: newStatus },
    });

    await logAuditEvent({
      userId: admin.id,
      gymId: gymId,
      action: "GYM_STATUS_CHANGE",
      resource: "gym",
      resourceId: gymId,
      metadata: { newStatus, gymName: updated.name },
    });

    try {
      revalidatePath("/admin");
    } catch {
      // safe ignore
    }

    return { ok: true };
  } catch (e) {
    return { ok: false, error: safeAdminError(e, "Failed to update status") };
  }
}

export async function updateGymSubscriptionAction(
  gymId: string,
  plan: SubscriptionPlan,
  status: SubscriptionStatus,
  price?: number
): Promise<AdminActionResult> {
  try {
    const { user: admin } = await requireSuperAdmin();

    const planPrices: Record<SubscriptionPlan, number> = {
      FREE: 0,
      STARTER: 1499,
      PRO: 3499,
      BUSINESS: 7999,
    };

    const finalPrice = price !== undefined ? price : planPrices[plan] || 0;
    const now = new Date();
    const endDate = new Date(now.getTime() + 30 * 86400000);

    await prisma.gymSubscription.upsert({
      where: { gymId },
      create: {
        gymId,
        plan,
        status,
        price: finalPrice,
        startDate: now,
        endDate,
      },
      update: {
        plan,
        status,
        price: finalPrice,
        endDate: status === "ACTIVE" ? endDate : undefined,
      },
    });

    await logAuditEvent({
      userId: admin.id,
      gymId: gymId,
      action: "SUBSCRIPTION_UPDATE",
      resource: "subscription",
      resourceId: gymId,
      metadata: { plan, status, price: finalPrice },
    });

    try {
      revalidatePath("/admin");
    } catch {
      // safe ignore
    }

    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed to update subscription" };
  }
}

export async function deleteGymAction(gymId: string): Promise<AdminActionResult> {
  try {
    const { user: admin } = await requireSuperAdmin();

    const gym = await prisma.gym.findUnique({
      where: { id: gymId },
      select: { id: true, name: true },
    });
    if (!gym) return { ok: false, error: "Gym not found" };

    // Soft delete gym
    await prisma.gym.update({
      where: { id: gymId },
      data: {
        deletedAt: new Date(),
        status: "DEACTIVATED",
      },
    });

    await logAuditEvent({
      userId: admin.id,
      gymId: gymId,
      action: "GYM_DELETE",
      resource: "gym",
      resourceId: gymId,
      metadata: { gymName: gym.name },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed to delete gym" };
  }
}

export async function deleteGymPermanentAction(gymId: string): Promise<AdminActionResult> {
  try {
    const { user: admin } = await requireSuperAdmin();

    const gym = await prisma.gym.findUnique({
      where: { id: gymId },
      include: {
        members: {
          select: {
            id: true,
            userId: true,
            user: { select: { role: true } },
          },
        },
      },
    });
    if (!gym) return { ok: false, error: "Gym not found" };

    const customerUserIds = gym.members
      .filter((m) => m.user?.role === "CUSTOMER")
      .map((m) => m.userId);

    await prisma.$transaction(
      async (tx) => {
        // Clean non-cascading relations
        await tx.auditLog.deleteMany({ where: { gymId } });
        await tx.supportTicket.deleteMany({ where: { gymId } });

        // Unlink member -> trainer reference to avoid foreign key constraints during cascade
        await tx.member.updateMany({
          where: { gymId },
          data: { trainerId: null },
        });

        // Delete the Gym (PostgreSQL automatically cascades all 20+ child models in one query)
        await tx.gym.delete({ where: { id: gymId } });

        // Delete orphan customer accounts that belonged to this gym
        if (customerUserIds.length > 0) {
          await tx.auditLog.deleteMany({ where: { userId: { in: customerUserIds } } });
          await tx.supportTicket.deleteMany({ where: { userId: { in: customerUserIds } } });
          await tx.notification.deleteMany({ where: { userId: { in: customerUserIds } } });
          await tx.user.deleteMany({
            where: { id: { in: customerUserIds }, role: "CUSTOMER" },
          });
        }
      },
      { maxWait: 15000, timeout: 60000 }
    );

    await logAuditEvent({
      userId: admin.id,
      action: "GYM_PERMANENT_DELETE",
      resource: "gym",
      resourceId: gymId,
      metadata: { gymName: gym.name, gymCode: gym.gymCode },
    });

    try {
      revalidatePath("/admin");
      revalidatePath("/");
    } catch {
      // Revalidation in non-standard context safe ignore
    }

    return { ok: true };
  } catch (e) {
    console.error("[deleteGymPermanentAction Error]:", e);
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Failed to permanently delete gym",
    };
  }
}

export async function deleteMemberPermanentAction(memberId: string): Promise<AdminActionResult> {
  try {
    const { user: admin } = await requireSuperAdmin();

    const member = await prisma.member.findUnique({
      where: { id: memberId },
      include: {
        user: true,
        gym: { select: { id: true, name: true, gymCode: true } },
      },
    });
    if (!member) return { ok: false, error: "Member not found" };

    const userId = member.userId;
    const isCustomerUser = member.user?.role === "CUSTOMER";

    await prisma.$transaction(
      async (tx) => {
        // 1. Clean relations that reference member
        await tx.classBooking.deleteMany({ where: { memberId } });
        await tx.progressRecord.deleteMany({ where: { memberId } });
        await tx.workoutPlan.deleteMany({ where: { memberId } });
        await tx.dietPlan.deleteMany({ where: { memberId } });
        await tx.attendance.deleteMany({ where: { memberId } });
        await tx.invoice.deleteMany({ where: { payment: { memberId } } });
        await tx.payment.deleteMany({ where: { memberId } });
        await tx.membership.deleteMany({ where: { memberId } });

        // 2. Clean un-cascaded logs/tickets for this user
        await tx.auditLog.deleteMany({ where: { userId } });
        await tx.supportTicket.deleteMany({ where: { userId } });
        await tx.notification.deleteMany({ where: { userId } });

        // 3. Delete the Member record
        await tx.member.delete({ where: { id: memberId } });

        // 4. Delete the User account if it is a pure CUSTOMER
        if (isCustomerUser) {
          await tx.user.delete({ where: { id: userId } });
        }
      },
      { maxWait: 15000, timeout: 60000 }
    );

    await logAuditEvent({
      userId: admin.id,
      gymId: member.gymId,
      action: "MEMBER_PERMANENT_DELETE",
      resource: "member",
      resourceId: memberId,
      metadata: {
        memberId: member.memberId,
        memberName: member.user?.name,
        gymName: member.gym?.name,
        gymCode: member.gym?.gymCode,
      },
    });

    try {
      revalidatePath("/admin");
      revalidatePath("/members");
    } catch {
      // Revalidation safe ignore
    }

    return { ok: true };
  } catch (e) {
    console.error("[deleteMemberPermanentAction Error]:", e);
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Failed to permanently delete member",
    };
  }
}

export async function deleteUserPermanentAction(userId: string): Promise<AdminActionResult> {
  try {
    const { user: admin } = await requireSuperAdmin();

    if (userId === admin.id) {
      return { ok: false, error: "You cannot delete your own Super Admin account." };
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        ownedGyms: { select: { id: true, name: true, gymCode: true } },
        member: { select: { id: true, memberId: true } },
        trainer: { select: { id: true } },
      },
    });

    if (!targetUser) return { ok: false, error: "User not found" };
    if (targetUser.role === "SUPER_ADMIN") {
      return { ok: false, error: "Cannot delete another Super Admin." };
    }
    if (targetUser.ownedGyms.length > 0) {
      return {
        ok: false,
        error: `This user owns gym "${targetUser.ownedGyms[0].name}" (${targetUser.ownedGyms[0].gymCode}). Please delete the gym first.`,
      };
    }

    await prisma.$transaction(
      async (tx) => {
        if (targetUser.member) {
          const memberId = targetUser.member.id;
          await tx.classBooking.deleteMany({ where: { memberId } });
          await tx.progressRecord.deleteMany({ where: { memberId } });
          await tx.workoutPlan.deleteMany({ where: { memberId } });
          await tx.dietPlan.deleteMany({ where: { memberId } });
          await tx.attendance.deleteMany({ where: { memberId } });
          await tx.invoice.deleteMany({ where: { payment: { memberId } } });
          await tx.payment.deleteMany({ where: { memberId } });
          await tx.membership.deleteMany({ where: { memberId } });
          await tx.member.delete({ where: { id: memberId } });
        }

        if (targetUser.trainer) {
          await tx.trainer.delete({ where: { id: targetUser.trainer.id } });
        }

        await tx.gymStaff.deleteMany({ where: { userId } });
        await tx.auditLog.deleteMany({ where: { userId } });
        await tx.supportTicket.deleteMany({ where: { userId } });
        await tx.notification.deleteMany({ where: { userId } });
        await tx.account.deleteMany({ where: { userId } });
        await tx.session.deleteMany({ where: { userId } });

        await tx.user.delete({ where: { id: userId } });
      },
      { maxWait: 15000, timeout: 60000 }
    );

    await logAuditEvent({
      userId: admin.id,
      action: "USER_PERMANENT_DELETE",
      resource: "user",
      resourceId: userId,
      metadata: { deletedEmail: targetUser.email, deletedName: targetUser.name, role: targetUser.role },
    });

    try {
      revalidatePath("/admin");
    } catch {
      // Revalidation safe ignore
    }

    return { ok: true };
  } catch (e) {
    console.error("[deleteUserPermanentAction Error]:", e);
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Failed to delete user",
    };
  }
}

// ── User Management ────────────────────────────────────────────

export async function toggleUserStatusAction(
  userId: string,
  newStatus: AccountStatus
): Promise<AdminActionResult> {
  try {
    const { user: admin } = await requireSuperAdmin();

    // Prevent self-suspension
    if (userId === admin.id) {
      return { ok: false, error: "You cannot suspend your own account." };
    }

    const shouldRevoke = newStatus === "SUSPENDED" || newStatus === "DEACTIVATED";
    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        status: newStatus,
        ...(shouldRevoke ? { sessionVersion: { increment: 1 } } : {}),
      },
    });

    await logAuditEvent({
      userId: admin.id,
      action: "USER_STATUS_CHANGE",
      resource: "user",
      resourceId: userId,
      metadata: { newStatus, userEmail: updated.email },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: safeAdminError(e, "Failed to update user status") };
  }
}

export async function forcePasswordResetAction(
  userId: string
): Promise<AdminActionResult> {
  try {
    const { user: admin } = await requireSuperAdmin();

    if (userId === admin.id) {
      return { ok: false, error: "You cannot force reset your own password from here." };
    }

    // Generate an unguessable temporary password and revoke all active sessions.
    // The user sets their own password via the single-use emailed setup link.
    const tempPassword = generateRandomPassword();
    const hashedPassword = await bcrypt.hash(tempPassword, 10);

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
        forcePasswordChange: true,
        sessionVersion: { increment: 1 },
        loginAttempts: 0,
        lockedUntil: null,
      },
      include: {
        ownedGyms: { select: { name: true }, take: 1 },
        gymStaff: { select: { gym: { select: { name: true } } }, take: 1 },
      },
    });

    const gymName =
      updated.ownedGyms[0]?.name || updated.gymStaff[0]?.gym?.name || "XYRO";
    const setupEmail = await sendAccountSetupEmail({
      userId: updated.id,
      email: updated.email,
      name: updated.name,
      gymName,
    });

    await logAuditEvent({
      userId: admin.id,
      action: "PASSWORD_FORCE_RESET",
      resource: "user",
      resourceId: userId,
      metadata: { userEmail: updated.email, emailSent: setupEmail.sent },
    });

    return {
      ok: true,
      data: {
        message: setupEmail.sent
          ? "Active sessions revoked and a single-use password reset link has been emailed to the user."
          : "Active sessions revoked and password invalidated, but the reset email could not be sent. Ask the user to use Forgot Password.",
      },
    };
  } catch (e) {
    return { ok: false, error: safeAdminError(e, "Failed to reset password") };
  }
}

// ── Platform Announcements ─────────────────────────────────────

export async function createAnnouncementAction(input: {
  title: string;
  content: string;
  priority: string;
  expiresInDays?: number;
}): Promise<AdminActionResult> {
  try {
    const { user: admin } = await requireSuperAdmin();

    if (!input.title.trim() || !input.content.trim()) {
      return { ok: false, error: "Title and content are required." };
    }

    const gyms = await prisma.gym.findMany({
      where: { deletedAt: null, status: "ACTIVE" },
      select: { id: true },
    });

    const expiresAt = input.expiresInDays
      ? new Date(Date.now() + input.expiresInDays * 86400000)
      : null;

    // Create one announcement per active gym
    await prisma.announcement.createMany({
      data: gyms.map((g) => ({
        gymId: g.id,
        title: input.title.trim(),
        content: input.content.trim(),
        priority: input.priority || "NORMAL",
        expiresAt,
        isActive: true,
      })),
    });

    await logAuditEvent({
      userId: admin.id,
      action: "ANNOUNCEMENT_CREATE",
      resource: "announcement",
      metadata: { title: input.title.trim(), gymsCount: gyms.length },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: safeAdminError(e, "Failed to create announcement") };
  }
}

export async function deleteAnnouncementAction(
  announcementId: string
): Promise<AdminActionResult> {
  try {
    const { user: admin } = await requireSuperAdmin();

    await prisma.announcement.update({
      where: { id: announcementId },
      data: { isActive: false },
    });

    await logAuditEvent({
      userId: admin.id,
      action: "ANNOUNCEMENT_DELETE",
      resource: "announcement",
      resourceId: announcementId,
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: safeAdminError(e, "Failed to delete announcement") };
  }
}

// ── Support Tickets ────────────────────────────────────────────

export async function replySupportTicketAction(input: {
  ticketId: string;
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  response: string;
}): Promise<AdminActionResult> {
  try {
    const { user: admin } = await requireSuperAdmin();

    const ticket = await prisma.supportTicket.findUnique({
      where: { id: input.ticketId },
    });
    if (!ticket) return { ok: false, error: "Support ticket not found." };

    const cleanResponse = input.response.trim();
    const isResolved = input.status === "RESOLVED" || input.status === "CLOSED";

    await prisma.supportTicket.update({
      where: { id: ticket.id },
      data: {
        status: input.status,
        response: cleanResponse || ticket.response,
        resolvedAt: isResolved ? new Date() : null,
      },
    });

    await logAuditEvent({
      userId: admin.id,
      gymId: ticket.gymId,
      action: "SUPPORT_TICKET_UPDATE",
      resource: "support_ticket",
      resourceId: ticket.id,
      metadata: { status: input.status },
    });

    revalidatePath("/admin");
    revalidatePath("/support");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: safeAdminError(e, "Failed to update support ticket") };
  }
}
