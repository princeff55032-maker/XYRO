"use server";

import bcrypt from "bcryptjs";
import prisma from "@/lib/db";
import { applyDiscount } from "@/lib/money";
import { requireWorkspaceAuth } from "@/lib/tenant";
import { requirePermission } from "@/lib/permissions";
import { logAuditEvent } from "@/lib/audit";
import { generateMemberId } from "@/lib/utils";
import {
  addMemberSchema,
  membershipPlanSchema,
  paymentSchema,
  attendanceSchema,
  trainerSchema,
  isManualPaymentMethod,
  canStaffChangePaymentStatus,
} from "@/lib/validations";
import {
  assertMemberQuota,
  assertTrainerQuota,
  assertPlanFeature,
  getGymSubscription,
} from "@/lib/subscriptions";
import { createDeviceApiKey, rotateDeviceApiKey } from "@/lib/device-auth";
import { sendMemberInvoiceEmail } from "@/lib/invoice-email";
import { generateRandomPassword, sendAccountSetupEmail } from "@/lib/account-setup";
import { getClientIp, checkRateLimit } from "@/lib/ratelimit";
import { leadSchema } from "@/lib/validations";

export type ActionResult<T = unknown> = {
  ok: boolean;
  error?: string;
  data?: T;
};

export type MemberCredentials = {
  name: string;
  memberId: string;
  email: string;
  phone: string;
  gymName: string;
  gymCode: string;
  setupEmailSent: boolean;
  setupEmailError?: string;
};

export type TrainerCredentials = {
  name: string;
  email: string;
  phone: string;
  gymName: string;
  gymCode: string;
  setupEmailSent: boolean;
  setupEmailError?: string;
};

function message(e: unknown): string {
  if (e instanceof Error) {
    if (e.message.startsWith("EmailUnverified")) {
      return "Please verify your email address to perform this action.";
    }
    const msg = e.message.toLowerCase();
    if (
      msg.includes("unique constraint failed") ||
      msg.includes("unique constraint") ||
      msg.includes("p2002")
    ) {
      if (msg.includes("phone")) {
        return "A user with this phone number is already registered. Please use a unique phone number.";
      }
      if (msg.includes("email")) {
        return "A user with this email address is already registered. Please use a unique email.";
      }
      return "A user with these details is already registered.";
    }
    return e.message;
  }
  return "Something went wrong";
}

/* ------------------------------------------------------------------ */
/* Members                                                             */
/* ------------------------------------------------------------------ */

async function nextMemberSequence(gymId: string, gymCode: string): Promise<number> {
  const prefix = `${gymCode}-M-`;
  const [totalCount, latest] = await Promise.all([
    prisma.member.count({ where: { gymId } }),
    prisma.member.findFirst({
      where: { gymId, memberId: { startsWith: prefix } },
      orderBy: { memberId: "desc" },
      select: { memberId: true },
    }),
  ]);
  const latestNum = latest
    ? Number.parseInt(latest.memberId.slice(prefix.length), 10) || 0
    : 0;
  return Math.max(totalCount, latestNum) + 1;
}

async function allocateMemberId(
  gymId: string,
  gymCode: string,
  startingSequence?: number
): Promise<{ memberId: string; sequence: number }> {
  let sequence = startingSequence ?? (await nextMemberSequence(gymId, gymCode));
  let memberId = generateMemberId(gymCode, sequence);
  while (await prisma.member.findUnique({ where: { memberId }, select: { id: true } })) {
    sequence += 1;
    memberId = generateMemberId(gymCode, sequence);
  }
  return { memberId, sequence };
}

export async function addMemberAction(input: {
  name: string;
  email: string;
  phone: string;
  gender?: string;
  dateOfBirth?: string;
  timeSlot?: string;
  address?: string;
  planId?: string;
  trainerId?: string;
  discountType?: "FIXED" | "PERCENTAGE";
  discountValue?: number;
}): Promise<ActionResult<MemberCredentials>> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "RECEPTIONIST", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "members.create");

    const parsed = addMemberSchema.safeParse({
      ...input,
      dateOfBirth: input.dateOfBirth || undefined,
      gender: input.gender || undefined,
      planId: input.planId || undefined,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
    }
    const data = parsed.data;
    const { gym } = ctx;

    // Verify the plan belongs to this gym (tenant isolation)
    let plan = null;
    if (data.planId) {
      plan = await prisma.membershipPlan.findFirst({
        where: { id: data.planId, gymId: gym.id, deletedAt: null },
      });
      if (!plan) return { ok: false, error: "Selected plan not found in this workspace" };
    }

    // Verify the assigned trainer belongs to this gym (tenant isolation)
    if (data.trainerId) {
      const trainer = await prisma.trainer.findFirst({
        where: { id: data.trainerId, gymId: gym.id, deletedAt: null },
        select: { id: true },
      });
      if (!trainer) return { ok: false, error: "Selected trainer not found in this workspace" };
    }

    const emailTaken = await prisma.user.findUnique({ where: { email: data.email } });
    if (emailTaken) return { ok: false, error: "A user with this email already exists" };

    const phoneTaken = await prisma.user.findFirst({ where: { phone: data.phone } });
    if (phoneTaken) return { ok: false, error: "A user with this phone number already exists" };

    // Enforce dynamic member quota according to active subscription plan
    await assertMemberQuota(gym.id);

    const { memberId } = await allocateMemberId(gym.id, gym.gymCode);
    // Random password. The member sets a real password from the emailed invite link.
    const passwordHash = await bcrypt.hash(generateRandomPassword(), 10);

    let createdMemberId: string = "";
    let createdUserId: string = "";
    let createdPaymentId: string | undefined;
    let createdMembershipId: string | undefined;

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: data.name,
          email: data.email,
          phone: data.phone,
          password: passwordHash,
          role: "CUSTOMER",
          status: "ACTIVE",
          forcePasswordChange: true,
        },
      });
      createdUserId = user.id;

      const member = await tx.member.create({
        data: {
          memberId,
          gymId: gym.id,
          userId: user.id,
          dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
          gender: (data.gender as "MALE" | "FEMALE" | "OTHER") ?? undefined,
          timeSlot: data.timeSlot || null,
          address: data.address,
          trainerId: data.trainerId || null,
          isActive: true,
        },
      });
      createdMemberId = member.id;

      // Optional: activate a membership immediately
      if (plan) {
        const start = new Date();
        const end = new Date(start.getTime() + plan.durationDays * 86400000);
        const membership = await tx.membership.create({
          data: {
            gymId: gym.id,
            memberId: member.id,
            planId: plan.id,
            status: "ACTIVE",
            startDate: start,
            endDate: end,
            daysRemaining: plan.durationDays,
            autoRenew: false,
          },
        });
        createdMembershipId = membership.id;

        // One rounding step, in the shared money helper.
        const {
          base: basePrice,
          discount: discountAmount,
          total: totalAmount,
        } = applyDiscount(Number(plan.price), data.discountType, data.discountValue);

        const payment = await tx.payment.create({
          data: {
            gymId: gym.id,
            memberId: member.id,
            membershipId: membership.id,
            amount: basePrice,
            tax: 0,
            discount: discountAmount,
            totalAmount: totalAmount,
            status: "PAID",
            method: "CASH",
            paidAt: new Date(),
            notes: `New membership — ${plan.name}${discountAmount > 0 ? ` (Discount: ₹${discountAmount})` : ""}`,
          },
        });
        createdPaymentId = payment.id;
      }
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "MEMBER_CREATE",
      resource: "member",
      resourceId: createdMemberId,
      metadata: { name: data.name, memberId, email: data.email },
    });

    if (createdPaymentId && createdMemberId) {
      sendMemberInvoiceEmail({
        gymId: gym.id,
        memberId: createdMemberId,
        paymentId: createdPaymentId,
        membershipId: createdMembershipId,
      }).catch((err) => console.error("[Invoice Email Error]:", err));
    }

    const setup = await sendAccountSetupEmail({
      userId: createdUserId,
      email: data.email,
      name: data.name,
      gymName: gym.name,
    });

    return {
      ok: true,
      data: {
        name: data.name,
        memberId,
        email: data.email,
        phone: data.phone,
        gymName: gym.name,
        gymCode: gym.gymCode,
        setupEmailSent: setup.sent,
        setupEmailError: setup.error,
      },
    };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function toggleMemberActiveAction(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "RECEPTIONIST", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "members.edit");

    const member = await prisma.member.findFirst({ where: { id, gymId: ctx.gym.id } });
    if (!member) return { ok: false, error: "Member not found" };

    const updated = await prisma.member.update({
      where: { id },
      data: { isActive: !member.isActive },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "MEMBER_STATUS_TOGGLE",
      resource: "member",
      resourceId: id,
      metadata: { isActive: updated.isActive },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function removeMemberAction(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "members.delete");

    const member = await prisma.member.findFirst({
      where: { id, gymId: ctx.gym.id, deletedAt: null },
    });
    if (!member) return { ok: false, error: "Member not found" };

    // Soft delete member
    await prisma.member.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isActive: false,
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "MEMBER_DELETE",
      resource: "member",
      resourceId: id,
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function updateMemberDetailsAction(input: {
  memberId: string;
  name?: string;
  phone?: string;
  email?: string;
  gender?: string;
  timeSlot?: string;
  address?: string;
  notes?: string;
  trainerId?: string;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "RECEPTIONIST", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "members.edit");

    const member = await prisma.member.findFirst({
      where: { id: input.memberId, gymId: ctx.gym.id, deletedAt: null },
      include: { user: true },
    });
    if (!member) return { ok: false, error: "Member not found" };

    if (input.trainerId) {
      const trainer = await prisma.trainer.findFirst({
        where: { id: input.trainerId, gymId: ctx.gym.id, deletedAt: null },
        select: { id: true },
      });
      if (!trainer) return { ok: false, error: "Selected trainer not found in this workspace" };
    }

    await prisma.$transaction(async (tx) => {
      // Update User details if provided
      if (input.name || input.email || input.phone) {
        await tx.user.update({
          where: { id: member.userId },
          data: {
            ...(input.name ? { name: input.name } : {}),
            ...(input.email ? { email: input.email.toLowerCase() } : {}),
            ...(input.phone ? { phone: input.phone } : {}),
          },
        });
      }

      // Update Member profile
      await tx.member.update({
        where: { id: member.id },
        data: {
          ...(input.gender !== undefined ? { gender: (input.gender as "MALE" | "FEMALE" | "OTHER") || null } : {}),
          ...(input.timeSlot !== undefined ? { timeSlot: input.timeSlot || null } : {}),
          ...(input.address !== undefined ? { address: input.address } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
          ...(input.trainerId !== undefined ? { trainerId: input.trainerId || null } : {}),
        },
      });
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "MEMBER_UPDATE_DETAILS",
      resource: "member",
      resourceId: member.id,
      metadata: { memberId: member.memberId, timeSlot: input.timeSlot },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}


export type ImportMemberRow = {
  name: string;
  phone: string;
  email?: string;
  planName?: string;
  startDate?: string;
  expiryDate?: string;
  amount?: string | number;
  paymentStatus?: string;
  trainerName?: string;
  gender?: string;
  address?: string;
};

export type ImportResult = {
  total: number;
  imported: number;
  skipped: number;
  errors: Array<{ row: number; name: string; phone: string; error: string }>;
};

export async function importGymDataAction(
  rows: ImportMemberRow[]
): Promise<ActionResult<ImportResult>> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "members.create");
    const { gym } = ctx;
    const { config: planConfig } = await getGymSubscription(gym.id);
    if (!Array.isArray(rows) || rows.length === 0) {
      return { ok: false, error: "No rows provided for import." };
    }
    if (rows.length > 500) {
      return { ok: false, error: "CSV import is limited to 500 rows per batch." };
    }
    const ALLOWED_IMPORT_PAYMENT_STATUSES = new Set(["PAID", "PENDING", "FAILED", "REFUNDED"]);
    const ALLOWED_GENDERS = new Set(["MALE", "FEMALE", "OTHER"]);

    let currentMemberCount = await prisma.member.count({ where: { gymId: gym.id, deletedAt: null } });
    let nextSequence = await nextMemberSequence(gym.id, gym.gymCode);

    let imported = 0;
    let skipped = 0;
    const errors: Array<{ row: number; name: string; phone: string; error: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowIndex = i + 1;

      if (!row.name || !row.name.trim() || !row.phone || !row.phone.trim()) {
        errors.push({
          row: rowIndex,
          name: row.name || "Unknown",
          phone: row.phone || "Missing",
          error: "Name and Phone are mandatory fields.",
        });
        continue;
      }

      // Check plan member limit dynamically
      if (currentMemberCount >= planConfig.maxMembers) {
        errors.push({
          row: rowIndex,
          name: row.name,
          phone: row.phone,
          error: `${planConfig.name} athlete limit reached (${planConfig.maxMembers} max). Upgrade your plan to import more records.`,
        });
        continue;
      }

      const cleanPhone = row.phone.trim();
      const cleanEmail = (row.email?.trim() || `${cleanPhone.replace(/[^0-9]/g, "")}@xyro.local`).toLowerCase();

      // Check if user already exists
      const existingUser = await prisma.user.findFirst({
        where: {
          OR: [{ phone: cleanPhone }, { email: cleanEmail }],
        },
      });

      if (existingUser) {
        // Security: never attach an existing owner/staff/super-admin account as a gym member.
        if (existingUser.role !== "CUSTOMER") {
          errors.push({
            row: rowIndex,
            name: row.name,
            phone: row.phone,
            error: "This email or phone belongs to a non-member account and cannot be imported.",
          });
          continue;
        }
        // Check if already in this gym
        const existingMember = await prisma.member.findFirst({
          where: { userId: existingUser.id, gymId: gym.id },
        });
        if (existingMember) {
          skipped++;
          continue;
        }
      }

      try {
        const allocated = await allocateMemberId(gym.id, gym.gymCode, nextSequence);
        nextSequence = allocated.sequence + 1;
        const memberId = allocated.memberId;
        const passwordHash = await bcrypt.hash(generateRandomPassword(), 10);
        let newUserId: string | null = null;
        const rawGender = row.gender?.trim().toUpperCase();
        const safeGender = rawGender && ALLOWED_GENDERS.has(rawGender)
          ? (rawGender as "MALE" | "FEMALE" | "OTHER")
          : undefined;

        await prisma.$transaction(async (tx) => {
          let user = existingUser;
          if (!user) {
            user = await tx.user.create({
              data: {
                name: row.name.trim(),
                email: cleanEmail,
                phone: cleanPhone,
                password: passwordHash,
                role: "CUSTOMER",
                status: "ACTIVE",
                forcePasswordChange: true,
              },
            });
            newUserId = user.id;
          }

          const member = await tx.member.create({
            data: {
              memberId,
              gymId: gym.id,
              userId: user.id,
              address: row.address?.trim() || null,
              gender: safeGender,
              isActive: true,
            },
          });

          // If plan specified, link plan & membership
          if (row.planName && row.planName.trim()) {
            let plan = await tx.membershipPlan.findFirst({
              where: {
                gymId: gym.id,
                name: { equals: row.planName.trim(), mode: "insensitive" },
                deletedAt: null,
              },
            });

            if (!plan) {
              const parsedPrice = Number(row.amount);
              const priceNum = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 2499;
              plan = await tx.membershipPlan.create({
                data: {
                  gymId: gym.id,
                  name: row.planName.trim(),
                  price: priceNum,
                  durationDays: 30,
                  sortOrder: 0,
                },
              });
            }

            const parsedStart = row.startDate ? new Date(row.startDate) : new Date();
            const start = Number.isNaN(parsedStart.getTime()) ? new Date() : parsedStart;
            const parsedEnd = row.expiryDate ? new Date(row.expiryDate) : null;
            const end = parsedEnd && !Number.isNaN(parsedEnd.getTime())
              ? parsedEnd
              : new Date(start.getTime() + plan.durationDays * 86400000);
            const now = new Date();

            const membership = await tx.membership.create({
              data: {
                gymId: gym.id,
                memberId: member.id,
                planId: plan.id,
                status: end >= now ? "ACTIVE" : "EXPIRED",
                startDate: start,
                endDate: end,
                daysRemaining: Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86400000)),
                autoRenew: false,
              },
            });

            if (row.amount !== undefined) {
              const parsedAmt = Number(row.amount);
              const amountNum = Number.isFinite(parsedAmt) && parsedAmt >= 0 ? parsedAmt : Number(plan.price);
              const rawStatus = row.paymentStatus?.trim().toUpperCase() || "PAID";
              const safeStatus = ALLOWED_IMPORT_PAYMENT_STATUSES.has(rawStatus) ? rawStatus : "PAID";
              await tx.payment.create({
                data: {
                  gymId: gym.id,
                  memberId: member.id,
                  membershipId: membership.id,
                  amount: amountNum,
                  tax: 0,
                  discount: 0,
                  totalAmount: amountNum,
                  status: safeStatus as never,
                  method: "CASH",
                  paidAt: start,
                  notes: `Imported via Migration CSV — ${plan.name}`,
                },
              });
            }
          }
        });

        if (newUserId) {
          await sendAccountSetupEmail({
            userId: newUserId,
            email: cleanEmail,
            name: row.name.trim(),
            gymName: gym.name,
          });
        }

        currentMemberCount++;
        imported++;
      } catch (err) {
        errors.push({
          row: rowIndex,
          name: row.name,
          phone: row.phone,
          error: err instanceof Error ? err.message : "Database transaction failed",
        });
      }
    }

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "MEMBERS_BATCH_IMPORT",
      resource: "member",
      metadata: { total: rows.length, imported, skipped, errorsCount: errors.length },
    });

    return {
      ok: true,
      data: {
        total: rows.length,
        imported,
        skipped,
        errors,
      },
    };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function assignPlanToMemberAction(input: {
  memberId: string;
  planId: string;
  paymentMethod?: string;
  discountType?: "FIXED" | "PERCENTAGE";
  discountValue?: number;
  notes?: string;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "RECEPTIONIST", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "members.edit");
    const { gym } = ctx;

    const member = await prisma.member.findFirst({
      where: { id: input.memberId, gymId: gym.id, deletedAt: null },
      include: { user: true },
    });
    if (!member) return { ok: false, error: "Member not found" };

    const plan = await prisma.membershipPlan.findFirst({
      where: { id: input.planId, gymId: gym.id, deletedAt: null, isActive: true },
    });
    if (!plan) return { ok: false, error: "Membership plan not found or inactive" };

    const selectedMethod = input.paymentMethod || "CASH";
    if (!isManualPaymentMethod(selectedMethod)) {
      return {
        ok: false,
        error: "Online payments are recorded only by the payment provider.",
      };
    }

    const {
      base: basePrice,
      discount: discountAmount,
      total: totalAmount,
    } = applyDiscount(Number(plan.price), input.discountType, input.discountValue);

    let createdPaymentId: string | undefined;
    let createdMembershipId: string | undefined;

    await prisma.$transaction(async (tx) => {
      const now = new Date();
      const existing = await tx.membership.findFirst({
        where: { memberId: member.id, gymId: gym.id, status: "ACTIVE" },
        orderBy: { endDate: "desc" },
      });

      const startDate = existing && existing.endDate > now ? existing.endDate : now;
      const endDate = new Date(startDate.getTime() + plan.durationDays * 86400000);

      const membership = await tx.membership.create({
        data: {
          gymId: gym.id,
          memberId: member.id,
          planId: plan.id,
          status: "ACTIVE",
          startDate,
          endDate,
          daysRemaining: Math.max(0, Math.ceil((endDate.getTime() - now.getTime()) / 86400000)),
          autoRenew: false,
        },
      });
      createdMembershipId = membership.id;

      // Automatically record in payment ledger with discounts
      const payment = await tx.payment.create({
        data: {
          gymId: gym.id,
          memberId: member.id,
          membershipId: membership.id,
          amount: basePrice,
          tax: 0,
          discount: discountAmount,
          totalAmount: totalAmount,
          status: "PAID",
          method: selectedMethod as never,
          paidAt: new Date(),
          notes:
            input.notes ||
            `Plan Assigned — ${plan.name}${discountAmount > 0 ? ` (Discount: ₹${discountAmount})` : ""}`,
        },
      });
      createdPaymentId = payment.id;
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "PLAN_ASSIGN",
      resource: "member",
      resourceId: member.id,
      metadata: { planName: plan.name, basePrice, discount: discountAmount, totalAmount },
    });

    if (createdPaymentId) {
      sendMemberInvoiceEmail({
        gymId: gym.id,
        memberId: member.id,
        paymentId: createdPaymentId,
        membershipId: createdMembershipId,
      }).catch((err) => console.error("[Invoice Email Error]:", err));
    }

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function updateMembershipAction(input: {
  membershipId: string;
  planId?: string;
  status?: "ACTIVE" | "EXPIRED" | "PAUSED" | "CANCELLED" | "PENDING";
  startDate?: string;
  endDate?: string;
  autoRenew?: boolean;
  notes?: string;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "RECEPTIONIST", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "members.edit");
    const { gym } = ctx;

    const existing = await prisma.membership.findFirst({
      where: { id: input.membershipId, gymId: gym.id },
      include: { member: { include: { user: true } }, plan: true },
    });
    if (!existing) return { ok: false, error: "Membership record not found" };

    // Validate plan if changing
    let newPlan = null;
    if (input.planId && input.planId !== existing.planId) {
      newPlan = await prisma.membershipPlan.findFirst({
        where: { id: input.planId, gymId: gym.id, deletedAt: null },
      });
      if (!newPlan) return { ok: false, error: "Selected plan not found" };
    }

    const startDate = input.startDate ? new Date(input.startDate) : existing.startDate;
    const endDate = input.endDate ? new Date(input.endDate) : existing.endDate;
    const now = new Date();

    const daysRemaining =
      endDate > now ? Math.max(0, Math.ceil((endDate.getTime() - now.getTime()) / 86400000)) : 0;

    await prisma.membership.update({
      where: { id: existing.id },
      data: {
        planId: input.planId || existing.planId,
        status: input.status || existing.status,
        startDate,
        endDate,
        daysRemaining,
        autoRenew: input.autoRenew !== undefined ? input.autoRenew : existing.autoRenew,
        pausedAt: input.status === "PAUSED" && existing.status !== "PAUSED" ? new Date() : undefined,
        resumedAt: input.status === "ACTIVE" && existing.status === "PAUSED" ? new Date() : undefined,
        cancelledAt: input.status === "CANCELLED" && existing.status !== "CANCELLED" ? new Date() : undefined,
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "MEMBERSHIP_UPDATE",
      resource: "membership",
      resourceId: existing.id,
      metadata: {
        memberName: existing.member.user.name,
        planName: newPlan?.name || existing.plan.name,
        status: input.status || existing.status,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        notes: input.notes,
      },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Membership plans                                                    */
/* ------------------------------------------------------------------ */

export async function addPlanAction(input: {
  name: string;
  description?: string;
  durationDays: string | number;
  price: string | number;
  features?: string;
  freezeDays?: string | number;
  classesIncluded?: boolean;
  personalTraining?: boolean;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "settings.manage");

    const parsed = membershipPlanSchema.safeParse({
      name: input.name,
      description: input.description || undefined,
      durationDays: Number(input.durationDays),
      price: Number(input.price),
      features: input.features
        ? input.features.split(",").map((f) => f.trim()).filter(Boolean)
        : [],
      freezeDays: Number(input.freezeDays ?? 0),
      classesIncluded: input.classesIncluded ?? false,
      personalTraining: input.personalTraining ?? false,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid plan" };
    }
    const data = parsed.data;

    const createdPlan = await prisma.membershipPlan.create({
      data: { ...data, gymId: ctx.gym.id, sortOrder: 0 },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "PLAN_CREATE",
      resource: "membership_plan",
      resourceId: createdPlan.id,
      metadata: { name: createdPlan.name, price: createdPlan.price },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function deactivatePlanAction(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "settings.manage");

    const plan = await prisma.membershipPlan.findFirst({
      where: { id, gymId: ctx.gym.id },
    });
    if (!plan) return { ok: false, error: "Plan not found" };

    await prisma.membershipPlan.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "PLAN_DEACTIVATE",
      resource: "membership_plan",
      resourceId: id,
      metadata: { name: plan.name },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Payments                                                            */
/* ------------------------------------------------------------------ */

export async function recordPaymentAction(input: {
  memberId: string;
  amount: string | number;
  method: string;
  planId?: string;
  notes?: string;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "RECEPTIONIST", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "payments.create");

    // Only the member checkout and the signed webhook may record an online
    // payment. A staff form cannot mark money as received without the provider.
    if (!isManualPaymentMethod(input.method)) {
      return {
        ok: false,
        error: "Online payments are recorded only by the payment provider.",
      };
    }

    const parsed = paymentSchema.safeParse({
      memberId: input.memberId,
      amount: Number(input.amount),
      tax: 0,
      discount: 0,
      method: input.method,
      status: "PAID",
      notes: input.notes || undefined,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid payment" };
    }
    const data = parsed.data;
    const { gym } = ctx;

    const member = await prisma.member.findFirst({
      where: { id: data.memberId, gymId: gym.id },
    });
    if (!member) return { ok: false, error: "Member not found" };

    let membershipId: string | undefined;
    let createdPaymentId: string | undefined;

    await prisma.$transaction(async (tx) => {
      if (input.planId) {
        const plan = await tx.membershipPlan.findFirst({
          where: { id: input.planId, gymId: gym.id, deletedAt: null },
        });
        if (plan) {
          const now = new Date();
          const existing = await tx.membership.findFirst({
            where: { memberId: member.id, gymId: gym.id, status: "ACTIVE" },
            orderBy: { endDate: "desc" },
          });
          const startDate = existing && existing.endDate > now ? existing.endDate : now;
          const endDate = new Date(startDate.getTime() + plan.durationDays * 86400000);

          const membership = await tx.membership.create({
            data: {
              gymId: gym.id,
              memberId: member.id,
              planId: plan.id,
              status: "ACTIVE",
              startDate,
              endDate,
              daysRemaining: Math.max(0, Math.ceil((endDate.getTime() - now.getTime()) / 86400000)),
              autoRenew: false,
            },
          });
          membershipId = membership.id;
        }
      }

      const payment = await tx.payment.create({
        data: {
          gymId: gym.id,
          memberId: member.id,
          membershipId: membershipId ?? null,
          amount: data.amount,
          tax: 0,
          discount: 0,
          totalAmount: data.amount,
          status: "PAID",
          method: data.method as never,
          paidAt: new Date(),
          notes: data.notes,
        },
      });
      createdPaymentId = payment.id;
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "PAYMENT_CREATE",
      resource: "payment",
      metadata: { memberId: data.memberId, amount: data.amount, method: data.method },
    });

    if (createdPaymentId) {
      sendMemberInvoiceEmail({
        gymId: gym.id,
        memberId: member.id,
        paymentId: createdPaymentId,
        membershipId,
      }).catch((err) => console.error("[Invoice Email Error]:", err));
    }

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function updatePaymentAction(input: {
  paymentId: string;
  amount: number | string;
  method: string;
  status: string;
  notes?: string;
  paidAt?: string;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "RECEPTIONIST", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "payments.edit");

    const payment = await prisma.payment.findFirst({
      where: { id: input.paymentId, gymId: ctx.gym.id },
    });
    if (!payment) return { ok: false, error: "Payment record not found" };

    if (payment.method === "ONLINE" && input.method !== "ONLINE") {
      return {
        ok: false,
        error: "The payment method of an online transaction cannot be changed.",
      };
    }

    if (!isManualPaymentMethod(input.method)) {
      return {
        ok: false,
        error: "Online payments are recorded only by the payment provider.",
      };
    }

    const ALLOWED_PAYMENT_STATUSES = new Set(["PAID", "PENDING", "FAILED", "REFUNDED"]);
    if (!ALLOWED_PAYMENT_STATUSES.has(input.status)) {
      return { ok: false, error: "Invalid payment status." };
    }

    if (!canStaffChangePaymentStatus(payment.method, payment.status, input.status)) {
      return {
        ok: false,
        error: "An online payment is closed only by the provider webhook.",
      };
    }

    const amountNum = Number(input.amount);
    if (!Number.isFinite(amountNum) || amountNum < 0 || amountNum > 10_000_000) {
      return { ok: false, error: "Please enter a valid payment amount" };
    }

    let nextPaidAt = payment.paidAt;
    if (input.paidAt) {
      const parsedDate = new Date(input.paidAt);
      if (Number.isNaN(parsedDate.getTime())) {
        return { ok: false, error: "Please enter a valid payment date" };
      }
      nextPaidAt = parsedDate;
    }

    const preservedTotal = Math.max(
      0,
      amountNum + Number(payment.tax || 0) - Number(payment.discount || 0)
    );

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        amount: amountNum,
        totalAmount: preservedTotal,
        method: input.method as never,
        status: input.status as never,
        notes: input.notes ?? null,
        paidAt: nextPaidAt,
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "PAYMENT_UPDATE",
      resource: "payment",
      resourceId: payment.id,
      metadata: { amount: amountNum, status: input.status },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function voidPaymentAction(input: {
  paymentId: string;
  reason: string;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "payments.refund");

    const payment = await prisma.payment.findFirst({
      where: { id: input.paymentId, gymId: ctx.gym.id },
    });
    if (!payment) return { ok: false, error: "Payment record not found" };

    if (payment.method === "ONLINE") {
      return {
        ok: false,
        error: "Online payments cannot be voided manually. Handle refunds via your payment provider.",
      };
    }

    const before = { status: payment.status, amount: payment.totalAmount };

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: "FAILED",
        notes: payment.notes ? `${payment.notes} | [VOIDED: ${input.reason}]` : `[VOIDED: ${input.reason}]`,
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "PAYMENT_VOID",
      resource: "payment",
      resourceId: input.paymentId,
      before,
      after: { status: "VOIDED", reason: input.reason },
      metadata: { reason: input.reason },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function refundPaymentAction(input: {
  paymentId: string;
  reason: string;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "payments.refund");

    const payment = await prisma.payment.findFirst({
      where: { id: input.paymentId, gymId: ctx.gym.id },
    });
    if (!payment) return { ok: false, error: "Payment record not found" };

    if (payment.method === "ONLINE") {
      return {
        ok: false,
        error: "Online payments must be refunded through your payment provider dashboard until automated refunds are enabled.",
      };
    }

    const before = { status: payment.status, amount: payment.totalAmount };

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: "REFUNDED",
        notes: payment.notes ? `${payment.notes} | [REFUNDED: ${input.reason}]` : `[REFUNDED: ${input.reason}]`,
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "PAYMENT_REFUND",
      resource: "payment",
      resourceId: input.paymentId,
      before,
      after: { status: "REFUNDED", reason: input.reason },
      metadata: { amount: payment.totalAmount, reason: input.reason },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function deletePaymentAction(input: {
  paymentId: string;
}): Promise<ActionResult> {
  return voidPaymentAction({ paymentId: input.paymentId, reason: "Archived by Administrator" });
}

export async function sendPaymentInvoiceEmailAction(
  paymentId: string
): Promise<ActionResult<{ invoiceNumber?: string; recipient?: string }>> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "RECEPTIONIST", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "payments.view");

    const payment = await prisma.payment.findFirst({
      where: { id: paymentId, gymId: ctx.gym.id },
      include: {
        member: {
          include: {
            user: true,
          },
        },
      },
    });

    if (!payment) {
      return { ok: false, error: "Payment record not found" };
    }

    const result = await sendMemberInvoiceEmail({
      gymId: ctx.gym.id,
      memberId: payment.memberId,
      paymentId: payment.id,
      membershipId: payment.membershipId,
    });

    if (!result.sent) {
      if (result.reason === "no_valid_recipient_email") {
        return {
          ok: false,
          error: `Member (${payment.member?.user?.email || "No Email"}) has no valid external email address.`,
        };
      }
      if (result.reason === "email_disabled_in_gym_settings") {
        return {
          ok: false,
          error: "Email notifications are disabled in your Gym Settings.",
        };
      }
      return {
        ok: false,
        error: result.error || "Failed to dispatch email invoice.",
      };
    }

    return {
      ok: true,
      data: {
        invoiceNumber: result.invoiceNumber,
        recipient: result.recipientEmail,
      },
    };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Attendance                                                          */
/* ------------------------------------------------------------------ */

export async function checkOutMemberAction(attendanceId: string): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "TRAINER", "RECEPTIONIST", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "access_control.manage");

    const record = await prisma.attendance.findFirst({
      where: { id: attendanceId, gymId: ctx.gym.id },
      select: { id: true, checkOut: true },
    });
    if (!record) return { ok: false, error: "Attendance record not found" };
    if (record.checkOut) return { ok: true };

    await prisma.attendance.update({
      where: { id: record.id },
      data: { checkOut: new Date() },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "ATTENDANCE_CHECKOUT",
      resource: "attendance",
      resourceId: record.id,
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function recordAttendanceAction(input: {
  memberId: string;
  method?: string;
  notes?: string;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "TRAINER", "RECEPTIONIST", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );

    requirePermission(ctx, "access_control.manage");

    const parsed = attendanceSchema.safeParse({
      memberId: input.memberId,
      method: input.method ?? "MANUAL",
      notes: input.notes || undefined,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid check-in" };
    }
    const data = parsed.data;
    const { gym, user } = ctx;

    const member = await prisma.member.findFirst({
      where: { id: data.memberId, gymId: gym.id, isActive: true },
    });
    if (!member) return { ok: false, error: "Active member not found" };

    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart.getTime() + 86400000);

    const already = await prisma.attendance.findFirst({
      where: {
        gymId: gym.id,
        memberId: member.id,
        date: { gte: dayStart, lt: dayEnd },
      },
    });
    if (already) return { ok: false, error: "Already checked in today" };

    await prisma.attendance.create({
      data: {
        gymId: gym.id,
        memberId: member.id,
        date: dayStart,
        checkIn: new Date(),
        method: data.method as never,
        staffId: user.id,
        notes: data.notes,
      },
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Trainers                                                            */
/* ------------------------------------------------------------------ */

export async function addTrainerAction(input: {
  name: string;
  email: string;
  phone: string;
  specialization?: string;
  experience?: string;
  bio?: string;
}): Promise<ActionResult<TrainerCredentials>> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "trainers.manage");

    const parsed = trainerSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid trainer" };
    }
    const data = parsed.data;

    // Enforce trainer quota by subscription tier
    await assertTrainerQuota(ctx.gym.id);

    const emailTaken = await prisma.user.findUnique({ where: { email: data.email } });
    if (emailTaken) return { ok: false, error: "A user with this email already exists" };

    const phoneTaken = await prisma.user.findFirst({ where: { phone: data.phone } });
    if (phoneTaken) return { ok: false, error: "A user with this phone number already exists" };

    const passwordHash = await bcrypt.hash(generateRandomPassword(), 10);

    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        password: passwordHash,
        role: "TRAINER",
        status: "ACTIVE",
        forcePasswordChange: true,
      },
    });

    const trainer = await prisma.trainer.create({
      data: {
        gymId: ctx.gym.id,
        userId: user.id,
        specialization: data.specialization,
        experience: data.experience,
        bio: data.bio,
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "TRAINER_CREATE",
      resource: "trainer",
      resourceId: trainer.id,
      metadata: { name: data.name, email: data.email },
    });

    const setup = await sendAccountSetupEmail({
      userId: user.id,
      email: data.email,
      name: data.name,
      gymName: ctx.gym.name,
    });

    return {
      ok: true,
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        gymName: ctx.gym.name,
        gymCode: ctx.gym.gymCode,
        setupEmailSent: setup.sent,
        setupEmailError: setup.error,
      },
    };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function toggleTrainerActiveAction(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "trainers.manage");

    const trainer = await prisma.trainer.findFirst({
      where: { id, gymId: ctx.gym.id },
    });
    if (!trainer) return { ok: false, error: "Trainer not found" };

    const updated = await prisma.trainer.update({
      where: { id },
      data: { isActive: !trainer.isActive },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "TRAINER_STATUS_TOGGLE",
      resource: "trainer",
      resourceId: id,
      metadata: { isActive: updated.isActive },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function removeTrainerAction(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "trainers.manage");

    const trainer = await prisma.trainer.findFirst({
      where: { id, gymId: ctx.gym.id, deletedAt: null },
    });
    if (!trainer) return { ok: false, error: "Trainer not found" };

    // Unassign trainer from any members
    await prisma.member.updateMany({
      where: { trainerId: id, gymId: ctx.gym.id },
      data: { trainerId: null },
    });

    // Soft delete trainer
    await prisma.trainer.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isActive: false,
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "TRAINER_DELETE",
      resource: "trainer",
      resourceId: id,
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function assignMemberToTrainerAction(input: {
  memberId: string;
  trainerId?: string | null;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "trainers.manage");

    const member = await prisma.member.findFirst({
      where: { id: input.memberId, gymId: ctx.gym.id },
    });
    if (!member) return { ok: false, error: "Member not found in this workspace" };

    if (input.trainerId) {
      const trainer = await prisma.trainer.findFirst({
        where: { id: input.trainerId, gymId: ctx.gym.id, deletedAt: null },
        select: { id: true },
      });
      if (!trainer) return { ok: false, error: "Trainer not found in this workspace" };
    }

    await prisma.member.update({
      where: { id: member.id },
      data: { trainerId: input.trainerId ?? null },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function assignMultipleMembersToTrainerAction(input: {
  trainerId: string;
  memberIds: string[];
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "trainers.manage");

    const trainer = await prisma.trainer.findFirst({
      where: { id: input.trainerId, gymId: ctx.gym.id, deletedAt: null },
    });
    if (!trainer) return { ok: false, error: "Trainer not found in this workspace" };

    await prisma.$transaction(async (tx) => {
      // 1. Unassign members who were previously assigned to this trainer but not in memberIds
      await tx.member.updateMany({
        where: {
          gymId: ctx.gym.id,
          trainerId: trainer.id,
          id: { notIn: input.memberIds },
        },
        data: { trainerId: null },
      });

      // 2. Assign the selected members to this trainer
      if (input.memberIds.length > 0) {
        await tx.member.updateMany({
          where: {
            gymId: ctx.gym.id,
            id: { in: input.memberIds },
          },
          data: { trainerId: trainer.id },
        });
      }
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "TRAINER_ROSTER_ASSIGN",
      resource: "trainer",
      resourceId: trainer.id,
      metadata: { memberIds: input.memberIds },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Workout & diet plans                                                */
/* ------------------------------------------------------------------ */

export async function addWorkoutPlanAction(input: {
  memberId: string;
  name: string;
  description?: string;
  exercises: string; // lines: "MON | Bench Press | 4 | 8-12 | 60kg"
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "TRAINER", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "workouts.manage");
    await assertPlanFeature(ctx.gym.id, "workouts_and_diets");

    const member = await prisma.member.findFirst({
      where: { id: input.memberId, gymId: ctx.gym.id },
    });
    if (!member) return { ok: false, error: "Member not found" };

    // Strict Trainer Permission: Trainer can only assign to members assigned to them
    if (ctx.user.role === "TRAINER") {
      const trainer = await prisma.trainer.findUnique({
        where: { userId: ctx.user.id },
      });
      if (!trainer || member.trainerId !== trainer.id) {
        return {
          ok: false,
          error: "Permission denied: You can only assign workout plans to members assigned to you.",
        };
      }
    }

    const exercises = input.exercises
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const [dayOfWeek = "MON", exerciseName = "", sets = "3", reps = "10", weight = ""] =
          line.split("|").map((p) => p.trim());
        return {
          dayOfWeek: dayOfWeek.toUpperCase().slice(0, 3),
          exerciseName,
          sets: Number(sets) || 3,
          reps,
          weight: weight || null,
        };
      })
      .filter((e) => e.exerciseName);

    if (exercises.length === 0) {
      return { ok: false, error: "Add at least one exercise line" };
    }

    const createdWorkout = await prisma.workoutPlan.create({
      data: {
        gymId: ctx.gym.id,
        memberId: member.id,
        name: input.name,
        description: input.description || null,
        isActive: true,
        exercises: { create: exercises },
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "WORKOUT_PLAN_CREATE",
      resource: "workout_plan",
      resourceId: createdWorkout.id,
      metadata: { memberId: member.id, name: input.name },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function addDietPlanAction(input: {
  memberId: string;
  name: string;
  description?: string;
  totalCalories?: string;
  meals: string; // lines: "BREAKFAST | 08:00 | Oats, Milk, Banana | 450"
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "TRAINER", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "diets.manage");
    await assertPlanFeature(ctx.gym.id, "workouts_and_diets");

    const member = await prisma.member.findFirst({
      where: { id: input.memberId, gymId: ctx.gym.id },
    });
    if (!member) return { ok: false, error: "Member not found" };

    // Strict Trainer Permission: Trainer can only assign to members assigned to them
    if (ctx.user.role === "TRAINER") {
      const trainer = await prisma.trainer.findUnique({
        where: { userId: ctx.user.id },
      });
      if (!trainer || member.trainerId !== trainer.id) {
        return {
          ok: false,
          error: "Permission denied: You can only assign diet plans to members assigned to you.",
        };
      }
    }

    const meals = input.meals
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const [mealType = "MEAL", time = "", foodItems = "", calories = ""] =
          line.split("|").map((p) => p.trim());
        return {
          mealType: mealType.toUpperCase(),
          time: time || null,
          foodItems,
          calories: calories ? Number(calories) : null,
        };
      })
      .filter((m) => m.foodItems);

    if (meals.length === 0) {
      return { ok: false, error: "Add at least one meal line" };
    }

    const createdDiet = await prisma.dietPlan.create({
      data: {
        gymId: ctx.gym.id,
        memberId: member.id,
        name: input.name,
        description: input.description || null,
        totalCalories: input.totalCalories ? Number(input.totalCalories) : null,
        isActive: true,
        meals: { create: meals },
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "DIET_PLAN_CREATE",
      resource: "diet_plan",
      resourceId: createdDiet.id,
      metadata: { memberId: member.id, name: input.name },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export async function updateGymSettingsAction(input: {
  name: string;
  phone: string;
  email: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  gstNumber?: string;
  description?: string;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "settings.manage");

    if (!input.name || !input.phone || !input.email) {
      return { ok: false, error: "Name, phone and email are required" };
    }

    await prisma.gym.update({
      where: { id: ctx.gym.id },
      data: {
        name: input.name.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        address: input.address?.trim() || null,
        city: input.city?.trim() || null,
        state: input.state?.trim() || null,
        country: input.country?.trim() || "India",
        gstNumber: input.gstNumber?.trim() || null,
        description: input.description?.trim() || null,
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "SETTINGS_PROFILE_UPDATE",
      resource: "gym",
      resourceId: ctx.gym.id,
      metadata: { name: input.name.trim() },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function updateGymPreferencesAction(input: {
  timezone?: string;
  currency?: string;
  currencySymbol?: string;
  dateFormat?: string;
  openingTime?: string;
  closingTime?: string;
  workingDays?: string[];
  enableQrCheckin?: boolean;
  enableEmail?: boolean;
  enableSms?: boolean;
  expiryReminder30Days?: boolean;
  expiryReminder15Days?: boolean;
  expiryReminder7Days?: boolean;
  expiryReminder3Days?: boolean;
  expiryReminder1Day?: boolean;
  autoSuspendOnExpiry?: boolean;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "settings.manage");

    const { z } = await import("zod");
    const prefsSchema = z
      .object({
        timezone: z.string().trim().min(1).max(64).optional(),
        currency: z.string().trim().min(1).max(10).optional(),
        currencySymbol: z.string().trim().min(1).max(6).optional(),
        dateFormat: z.string().trim().min(1).max(32).optional(),
        openingTime: z.string().trim().min(1).max(16).optional(),
        closingTime: z.string().trim().min(1).max(16).optional(),
        workingDays: z.array(z.string().trim().min(1).max(16)).max(7).optional(),
        enableQrCheckin: z.boolean().optional(),
        enableEmail: z.boolean().optional(),
        enableSms: z.boolean().optional(),
        expiryReminder30Days: z.boolean().optional(),
        expiryReminder15Days: z.boolean().optional(),
        expiryReminder7Days: z.boolean().optional(),
        expiryReminder3Days: z.boolean().optional(),
        expiryReminder1Day: z.boolean().optional(),
        autoSuspendOnExpiry: z.boolean().optional(),
      })
      .strict();

    const parsed = prefsSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid preferences payload" };
    }

    await prisma.gymSettings.upsert({
      where: { gymId: ctx.gym.id },
      create: {
        gymId: ctx.gym.id,
        ...parsed.data,
      },
      update: {
        ...parsed.data,
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "SETTINGS_PREFERENCES_UPDATE",
      resource: "gym_settings",
      resourceId: ctx.gym.id,
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Group Classes                                                       */
/* ------------------------------------------------------------------ */

export async function addClassAction(input: {
  name: string;
  description?: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  maxCapacity?: number | string;
  trainerId?: string;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "classes.manage");
    await assertPlanFeature(ctx.gym.id, "group_classes");

    if (!input.name || !input.dayOfWeek || !input.startTime || !input.endTime) {
      return { ok: false, error: "Class name, day, start, and end times are required." };
    }

    if (input.trainerId) {
      const trainer = await prisma.trainer.findFirst({
        where: { id: input.trainerId, gymId: ctx.gym.id, deletedAt: null },
        select: { id: true },
      });
      if (!trainer) return { ok: false, error: "Selected trainer not found in this workspace." };
    }

    await prisma.gymClass.create({
      data: {
        gymId: ctx.gym.id,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        dayOfWeek: input.dayOfWeek.toUpperCase(),
        startTime: input.startTime,
        endTime: input.endTime,
        maxCapacity: Number(input.maxCapacity) || 20,
        trainerId: input.trainerId || null,
        isActive: true,
      },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function deleteClassAction(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );

    requirePermission(ctx, "classes.manage");

    const gymClass = await prisma.gymClass.findFirst({
      where: { id, gymId: ctx.gym.id },
    });
    if (!gymClass) return { ok: false, error: "Class not found" };

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "CLASS_DELETE",
      resource: "gym_class",
      resourceId: id,
      metadata: { name: gymClass.name },
    });

    await prisma.gymClass.delete({ where: { id } });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Leads & CRM                                                         */
/* ------------------------------------------------------------------ */

export async function createLeadAction(input: {
  gymCode?: string;
  name: string;
  email?: string;
  phone: string;
  source?: string;
  notes?: string;
  trialDate?: string;
}): Promise<ActionResult> {
  try {
    let gymId: string;
    let source = "WEBSITE_TRIAL";

    if (input.gymCode) {
      // Public trial form: rate limit per IP and resolve the gym on the server.
      const ip = await getClientIp();
      const rl = await checkRateLimit(`lead:${ip}`, 5, 10 * 60);
      if (!rl.success) {
        return {
          ok: false,
          error: `Too many trial requests. Please wait ${Math.ceil(rl.retryAfterSeconds / 60)} minute(s) and try again.`,
        };
      }

      const gym = await prisma.gym.findFirst({
        where: { gymCode: input.gymCode.trim().toUpperCase(), deletedAt: null, status: "ACTIVE" },
        select: { id: true },
      });
      if (!gym) return { ok: false, error: "This gym could not be found." };
      gymId = gym.id;
      if (input.source === "REFERRAL") {
        source = "REFERRAL";
      }
    } else {
      const ctx = await requireWorkspaceAuth(
        ["GYM_OWNER", "GYM_ADMIN", "RECEPTIONIST", "SUPER_ADMIN"],
        { requireEmailVerified: true }
      );
      requirePermission(ctx, "leads.manage");
      gymId = ctx.gym.id;
      if (input.source) source = input.source;
    }

    const parsed = leadSchema.safeParse({
      name: input.name,
      email: input.email || undefined,
      phone: input.phone,
      source,
      notes: input.notes || undefined,
      trialDate: input.trialDate || undefined,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid lead details" };
    }
    const data = parsed.data;

    await prisma.lead.create({
      data: {
        gymId,
        name: data.name,
        email: data.email || null,
        phone: data.phone,
        source: data.source,
        status: "NEW",
        trialDate: data.trialDate ? new Date(data.trialDate) : null,
        notes: data.notes || null,
      },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function updateLeadStatusAction(
  id: string,
  status: string,
  notes?: string
): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "RECEPTIONIST", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );

    requirePermission(ctx, "leads.manage");

    const lead = await prisma.lead.findFirst({ where: { id, gymId: ctx.gym.id } });
    if (!lead) return { ok: false, error: "Lead not found" };

    await prisma.lead.update({
      where: { id },
      data: {
        status,
        ...(notes !== undefined && { notes }),
      },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function convertLeadToMemberAction(input: {
  leadId: string;
  planId?: string;
}): Promise<ActionResult<MemberCredentials>> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );

    requirePermission(ctx, "leads.manage");

    const lead = await prisma.lead.findFirst({
      where: { id: input.leadId, gymId: ctx.gym.id },
    });
    if (!lead) return { ok: false, error: "Lead not found" };

    const email = lead.email || `${lead.phone.replace(/[^0-9]/g, "")}@xyro.local`;

    const res = await addMemberAction({
      name: lead.name,
      email,
      phone: lead.phone,
      planId: input.planId,
    });

    if (res.ok) {
      await prisma.lead.update({
        where: { id: input.leadId },
        data: { status: "CONVERTED" },
      });
    }

    return res;
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Access Control & Scanner Devices                                   */
/* ------------------------------------------------------------------ */

export type AccessDeviceResult = {
  id: string;
  name: string;
  keyPrefix: string;
  isActive: boolean;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

export async function createAccessDeviceAction(
  name: string
): Promise<ActionResult<{ apiKey: string; keyPrefix: string; device: AccessDeviceResult }>> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "access_control.manage");

    if (!name || !name.trim()) {
      return { ok: false, error: "Device name is required (e.g. 'Turnstile Gate 1')." };
    }

    const { apiKey, keyPrefix, device } = await createDeviceApiKey({
      gymId: ctx.gym.id,
      name: name.trim(),
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "ACCESS_DEVICE_CREATE",
      resource: "access_device",
      resourceId: device.id,
      metadata: { name: device.name, keyPrefix },
    });

    return {
      ok: true,
      data: {
        apiKey,
        keyPrefix,
        device: {
          id: device.id,
          name: device.name,
          keyPrefix: device.keyPrefix,
          isActive: device.isActive,
          lastUsedAt: device.lastUsedAt ? device.lastUsedAt.toISOString() : null,
          revokedAt: device.revokedAt ? device.revokedAt.toISOString() : null,
          createdAt: device.createdAt.toISOString(),
        },
      },
    };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function revokeAccessDeviceAction(deviceId: string): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "access_control.manage");

    const device = await prisma.accessDevice.findFirst({
      where: { id: deviceId, gymId: ctx.gym.id },
    });

    if (!device) {
      return { ok: false, error: "Access device not found." };
    }

    await prisma.accessDevice.update({
      where: { id: deviceId },
      data: {
        isActive: false,
        revokedAt: new Date(),
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "ACCESS_DEVICE_REVOKE",
      resource: "access_device",
      resourceId: deviceId,
      metadata: { name: device.name },
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function rotateAccessDeviceAction(
  deviceId: string
): Promise<ActionResult<{ apiKey: string; keyPrefix: string; device: AccessDeviceResult }>> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "access_control.manage");

    const existing = await prisma.accessDevice.findFirst({
      where: { id: deviceId, gymId: ctx.gym.id },
    });

    if (!existing) {
      return { ok: false, error: "Access device not found in this workspace." };
    }

    const { apiKey, keyPrefix, device } = await rotateDeviceApiKey({
      deviceId: existing.id,
      gymId: ctx.gym.id,
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "ACCESS_DEVICE_ROTATE",
      resource: "access_device",
      resourceId: device.id,
      metadata: { name: device.name, keyPrefix },
    });

    return {
      ok: true,
      data: {
        apiKey,
        keyPrefix,
        device: {
          id: device.id,
          name: device.name,
          keyPrefix: device.keyPrefix,
          isActive: device.isActive,
          lastUsedAt: device.lastUsedAt ? device.lastUsedAt.toISOString() : null,
          revokedAt: device.revokedAt ? device.revokedAt.toISOString() : null,
          createdAt: device.createdAt.toISOString(),
        },
      },
    };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function listAccessDevicesAction(): Promise<ActionResult<AccessDeviceResult[]>> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: false }
    );
    requirePermission(ctx, "access_control.manage");

    const devices = await prisma.accessDevice.findMany({
      where: { gymId: ctx.gym.id },
      orderBy: { createdAt: "desc" },
    });

    return {
      ok: true,
      data: devices.map((d) => ({
        id: d.id,
        name: d.name,
        keyPrefix: d.keyPrefix,
        isActive: d.isActive,
        lastUsedAt: d.lastUsedAt ? d.lastUsedAt.toISOString() : null,
        revokedAt: d.revokedAt ? d.revokedAt.toISOString() : null,
        createdAt: d.createdAt.toISOString(),
      })),
    };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Secure Data Export                                                 */
/* ------------------------------------------------------------------ */

export type ExportResourceType = "members" | "payments" | "attendance" | "trainers";

export async function exportTenantDataAction(
  resource: ExportResourceType
): Promise<ActionResult<{ filename: string; rows: Record<string, unknown>[] }>> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "exports.manage");

    // Rate Limit: 10 exports per 15 minutes per user
    const rl = await import("@/lib/ratelimit").then((m) =>
      m.checkRateLimit(`export:${ctx.user.id}`, 10, 15 * 60)
    );
    if (!rl.success) {
      return {
        ok: false,
        error: `Export rate limit reached. Please wait ${Math.ceil(rl.retryAfterSeconds / 60)} minutes before exporting again.`,
      };
    }

    let rows: Record<string, unknown>[] = [];
    const dateStr = new Date().toISOString().split("T")[0];

    if (resource === "members") {
      const members = await prisma.member.findMany({
        where: { gymId: ctx.gym.id, deletedAt: null },
        include: {
          user: { select: { name: true, email: true, phone: true } },
          memberships: {
            where: { status: "ACTIVE" },
            include: { plan: { select: { name: true } } },
            take: 1,
          },
        },
        orderBy: { joinDate: "desc" },
      });

      rows = members.map((m) => ({
        "Member ID": m.memberId,
        "Name": m.user.name,
        "Phone": m.user.phone || "",
        "Email": m.user.email,
        "Status": m.isActive ? "Active" : "Inactive",
        "Plan": m.memberships[0]?.plan?.name || "None",
        "Join Date": m.joinDate.toISOString().split("T")[0],
      }));
    } else if (resource === "payments") {
      const payments = await prisma.payment.findMany({
        where: { gymId: ctx.gym.id },
        include: {
          member: { include: { user: { select: { name: true } } } },
        },
        orderBy: { createdAt: "desc" },
        take: 1000,
      });

      rows = payments.map((p) => ({
        "Payment ID": p.id,
        "Member": p.member.user.name,
        "Amount": Number(p.totalAmount),
        "Status": p.status,
        "Method": p.method,
        "Date": p.createdAt.toISOString().split("T")[0],
      }));
    } else if (resource === "attendance") {
      const logs = await prisma.attendance.findMany({
        where: { gymId: ctx.gym.id },
        include: {
          member: { include: { user: { select: { name: true } } } },
        },
        orderBy: { checkIn: "desc" },
        take: 1000,
      });

      rows = logs.map((l) => ({
        "Member": l.member.user.name,
        "Date": l.date.toISOString().split("T")[0],
        "Check-In Time": l.checkIn.toLocaleTimeString(),
        "Method": l.method,
      }));
    } else if (resource === "trainers") {
      const trainers = await prisma.trainer.findMany({
        where: { gymId: ctx.gym.id, deletedAt: null },
        include: {
          user: { select: { name: true, email: true, phone: true } },
        },
      });

      rows = trainers.map((t) => ({
        "Trainer Name": t.user.name,
        "Email": t.user.email,
        "Phone": t.user.phone || "",
        "Specialization": t.specialization || "General Trainer",
        "Status": t.isActive ? "Active" : "Inactive",
      }));
    }

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "DATA_EXPORT_GENERATED",
      resource: `export_${resource}`,
      metadata: { recordCount: rows.length },
    });

    return {
      ok: true,
      data: {
        filename: `${ctx.gym.slug}_${resource}_${dateStr}`,
        rows,
      },
    };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}


