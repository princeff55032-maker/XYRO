"use server";

import { auth } from "@/lib/auth";
import prisma from "@/lib/db";
import { generateMemberQrToken } from "@/lib/qr-token";
import { checkRateLimit } from "@/lib/ratelimit";
import type { RazorpayCheckout } from "@/lib/payments/razorpay";

export type QrPassActionResult =
  | {
      ok: true;
      qrToken: string;
      memberId: string;
      gymCode: string;
      gymName: string;
      isValid: boolean;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Secure Server Action that generates a fresh, cryptographically signed
 * HMAC-SHA256 JWT dynamic QR token for the authenticated gym member.
 */
export async function getSignedMemberQrPassAction(): Promise<QrPassActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { ok: false, error: "Unauthorized: Active member session required." };
    }

    const member = await prisma.member.findUnique({
      where: { userId: session.user.id },
      include: {
        gym: {
          select: { id: true, gymCode: true, name: true, status: true, deletedAt: true },
        },
        memberships: {
          where: { status: "ACTIVE" },
          select: { id: true, endDate: true },
          orderBy: { endDate: "desc" },
          take: 1,
        },
      },
    });

    if (!member || member.deletedAt) {
      return { ok: false, error: "Member profile not found." };
    }

    if (!member.isActive) {
      return { ok: false, error: "Member account is currently inactive." };
    }

    if (!member.gym || member.gym.status !== "ACTIVE" || member.gym.deletedAt) {
      return { ok: false, error: "Gym facility is inactive or suspended." };
    }

    const activeMembership = member.memberships[0];
    const isMembershipValid = !!activeMembership && activeMembership.endDate >= new Date();

    // Generate cryptographic HMAC-SHA256 token valid for 60 seconds
    const qrToken = generateMemberQrToken({
      memberId: member.id,
      gymId: member.gym?.id || member.gymId,
      memberCode: member.memberId,
      gymCode: member.gym?.gymCode || "XYRO",
      ttlSeconds: 60,
    });

    return {
      ok: true,
      qrToken,
      memberId: member.memberId,
      gymCode: member.gym?.gymCode || "XYRO",
      gymName: member.gym?.name || "Gym",
      isValid: isMembershipValid,
    };
  } catch (error) {
    console.error("Failed to generate signed member QR pass:", error);
    return { ok: false, error: "Internal error generating pass." };
  }
}

export type OnlineRenewalResult =
  | {
      ok: true;
      status: "PENDING";
      planName: string;
      amount: number;
      paymentId: string;
      transactionId: string;
      message: string;
      /** Present only when the payment provider is configured. */
      checkout?: RazorpayCheckout;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Server Action for online member renewal.
 * It records a PENDING request only. A verified payment webhook activates it.
 */
export async function renewMemberPlanOnlineAction(params?: {
  planId?: string;
  paymentMethod?: string;
}): Promise<OnlineRenewalResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { ok: false, error: "Unauthorized: Active member session required." };
    }

    const member = await prisma.member.findUnique({
      where: { userId: session.user.id },
      include: {
        gym: true,
        memberships: {
          include: { plan: true },
          orderBy: { endDate: "desc" },
          take: 1,
        },
      },
    });

    if (!member || member.deletedAt || !member.isActive) {
      return { ok: false, error: "Active member account not found." };
    }

    // A member may try a few times. This stops scripts and stuck retry loops.
    const limit = await checkRateLimit(`renew:${member.id}`, 5, 15 * 60);
    if (!limit.success) {
      const minutes = Math.max(1, Math.ceil(limit.retryAfterSeconds / 60));
      return {
        ok: false,
        error: `Too many renewal attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      };
    }

    // Determine target plan
    let plan = null;
    if (params?.planId) {
      plan = await prisma.membershipPlan.findFirst({
        where: { id: params.planId, gymId: member.gymId, deletedAt: null, isActive: true },
      });
    } else if (member.memberships.length > 0) {
      plan = member.memberships[0].plan;
    } else {
      plan = await prisma.membershipPlan.findFirst({
        where: { gymId: member.gymId, deletedAt: null, isActive: true },
        orderBy: { price: "asc" },
      });
    }

    if (!plan) {
      return { ok: false, error: "No active membership plan available for renewal." };
    }

    const now = new Date();

    // Online renewal needs a configured provider. Without keys we cannot take a
    // payment, so refuse before creating any rows and never show a fake screen.
    const { isRazorpayConfigured, createRazorpayOrder, getRazorpayKeyId } = await import(
      "@/lib/payments/razorpay"
    );

    if (!isRazorpayConfigured()) {
      return {
        ok: false,
        error: "Online payment is not set up. Pay at the front desk.",
      };
    }

    // Reuse a recent unpaid request only when it matches the same plan and price;
    // otherwise close the superseded request so the webhook amount stays exact.
    const existingPending = await prisma.payment.findFirst({
      where: {
        gymId: member.gymId,
        memberId: member.id,
        method: "ONLINE",
        status: "PENDING",
        createdAt: { gte: new Date(now.getTime() - 15 * 60 * 1000) },
      },
      include: { membership: { select: { planId: true } } },
      orderBy: { createdAt: "desc" },
    });

    const pendingPlanId = existingPending?.membership?.planId;
    const pendingTotal = existingPending?.totalAmount;
    const canReusePending =
      Boolean(existingPending) &&
      (pendingPlanId === undefined || pendingPlanId === plan.id) &&
      (pendingTotal === undefined ||
        Math.round(Number(pendingTotal) * 100) === Math.round(Number(plan.price) * 100));

    let paymentId: string;
    let transactionId: string;
    let membershipId: string | null = null;
    const reusedExistingOrder = Boolean(
      canReusePending &&
        existingPending &&
        existingPending.transactionId &&
        existingPending.transactionId.startsWith("order_")
    );

    if (canReusePending && existingPending) {
      paymentId = existingPending.id;
      membershipId = existingPending.membershipId;
      transactionId =
        existingPending.transactionId || `TXN-${Date.now().toString(36).toUpperCase()}`;
    } else {
      transactionId = `TXN-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

      const latest = member.memberships[0];
      const plannedStart = latest && latest.endDate > now ? latest.endDate : now;

      // SECURITY: record a request only. The membership stays PENDING (so it
      // grants no access) and the payment stays PENDING until a verified
      // provider callback marks it PAID.
      const pending = await prisma.$transaction(async (tx) => {
        if (existingPending) {
          await tx.payment.updateMany({
            where: { id: existingPending.id, status: "PENDING" },
            data: {
              status: "FAILED",
              notes: "Superseded by a new plan renewal selection.",
            },
          });
          if (existingPending.membershipId) {
            await tx.membership.updateMany({
              where: { id: existingPending.membershipId, status: "PENDING" },
              data: { status: "CANCELLED" },
            });
          }
        }

        const membership = await tx.membership.create({
          data: {
            gymId: member.gymId,
            memberId: member.id,
            planId: plan.id,
            status: "PENDING",
            startDate: plannedStart,
            endDate: plannedStart,
            daysRemaining: 0,
            autoRenew: false,
          },
        });

        const payment = await tx.payment.create({
          data: {
            gymId: member.gymId,
            memberId: member.id,
            membershipId: membership.id,
            amount: plan.price,
            tax: 0,
            discount: 0,
            totalAmount: plan.price,
            status: "PENDING",
            method: "ONLINE",
            transactionId,
            notes: `Online self-renewal request — ${plan.name} (${params?.paymentMethod || "UPI/Online"}). Awaiting verified payment.`,
          },
        });

        return { paymentId: payment.id, membershipId: membership.id };
      });
      paymentId = pending.paymentId;
      membershipId = pending.membershipId;
    }

    let orderId = transactionId;
    let orderAmount = Math.round(Number(plan.price) * 100);
    let orderCurrency = "INR";

    if (!reusedExistingOrder) {
      await prisma.notification.create({
        data: {
          gymId: member.gymId,
          userId: member.userId,
          type: "PAYMENT_REMINDER",
          title: "Renewal payment pending",
          message: `Your request to renew ${plan.name} (₹${Number(plan.price).toLocaleString("en-IN")}) is recorded. Your plan stays the same until the gym confirms the payment.`,
        },
      });

      const { logAuditEvent } = await import("@/lib/audit");
      await logAuditEvent({
        userId: member.userId,
        gymId: member.gymId,
        action: "MEMBERSHIP_RENEWAL_REQUESTED",
        resource: "payment",
        resourceId: paymentId,
        metadata: {
          planName: plan.name,
          amount: plan.price,
          transactionId,
          status: "PENDING",
        },
      });

      // Open a real checkout for this payment. The amount and the order id come
      // from the server only; the browser never decides what to charge.
      const order = await createRazorpayOrder({
        amountInRupees: Number(plan.price),
        receipt: paymentId,
        notes: { paymentId, planId: plan.id, memberId: member.id },
      });

      if (!order.ok) {
        // No provider order means no way to pay. Close the request so it does
        // not sit in the staff queue as if money were coming.
        await prisma.$transaction(async (tx) => {
          await tx.payment.updateMany({
            where: { id: paymentId, status: "PENDING" },
            data: {
              status: "FAILED",
              notes: "The payment provider did not create an order. No charge was made.",
            },
          });

          if (membershipId) {
            await tx.membership.updateMany({
              where: { id: membershipId, status: "PENDING" },
              data: { status: "CANCELLED" },
            });
          }
        });

        return { ok: false as const, error: order.error };
      }

      await prisma.payment.update({
        where: { id: paymentId },
        data: { transactionId: order.order.id },
      });
      transactionId = order.order.id;
      orderId = order.order.id;
      orderAmount = order.order.amount;
      orderCurrency = order.order.currency;
    }

    const gym = await prisma.gym.findUnique({
      where: { id: member.gymId },
      select: { name: true },
    });

    const checkout: RazorpayCheckout = {
      keyId: getRazorpayKeyId() as string,
      orderId,
      amount: orderAmount,
      currency: orderCurrency,
      gymName: gym?.name || "XYRO Gym",
      description: `Renewal — ${plan.name}`,
    };

    return {
      ok: true,
      status: "PENDING",
      planName: plan.name,
      amount: Number(plan.price),
      paymentId,
      transactionId,
      checkout,
      message:
        "Payment request recorded. Your plan stays the same until the gym confirms the payment.",
    };
  } catch (error) {
    console.error("Failed to renew member plan online:", error);
    return { ok: false, error: "Internal processing error during renewal." };
  }
}

/* ------------------------------------------------------------------ */
/* Daily Member Progress & Health Tracker                             */
/* ------------------------------------------------------------------ */

export type LogProgressInput = {
  weight?: number;
  height?: number;
  bodyFat?: number;
  chest?: number;
  waist?: number;
  arms?: number;
  thighs?: number;
  calories?: number;
  waterLiters?: number;
  notes?: string;
};

export async function logMemberDailyProgressAction(
  input: LogProgressInput
): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { ok: false, error: "Unauthorized: Active member session required." };
    }

    const member = await prisma.member.findUnique({
      where: { userId: session.user.id },
      select: { id: true, gymId: true, isActive: true, deletedAt: true },
    });

    if (!member || member.deletedAt || !member.isActive) {
      return { ok: false, error: "Active member account not found." };
    }

    // Calculate BMI if height and weight are provided
    let bmi: number | undefined = undefined;
    if (input.weight && input.height && input.height > 0) {
      const heightInMeters = input.height / 100;
      bmi = parseFloat((input.weight / (heightInMeters * heightInMeters)).toFixed(1));
    }

    await prisma.progressRecord.create({
      data: {
        memberId: member.id,
        date: new Date(),
        weight: input.weight ? Number(input.weight) : null,
        height: input.height ? Number(input.height) : null,
        bodyFat: input.bodyFat ? Number(input.bodyFat) : null,
        chest: input.chest ? Number(input.chest) : null,
        waist: input.waist ? Number(input.waist) : null,
        arms: input.arms ? Number(input.arms) : null,
        thighs: input.thighs ? Number(input.thighs) : null,
        calories: input.calories ? Number(input.calories) : null,
        waterLiters: input.waterLiters ? Number(input.waterLiters) : null,
        bmi: bmi || null,
        notes: input.notes?.trim() || null,
      },
    });

    return { ok: true };
  } catch (error) {
    console.error("Failed to log daily progress:", error);
    return { ok: false, error: "Failed to record daily progress." };
  }
}

export async function deleteMemberProgressRecordAction(
  recordId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { ok: false, error: "Unauthorized: Active member session required." };
    }

    const member = await prisma.member.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });

    if (!member) {
      return { ok: false, error: "Member profile not found." };
    }

    const record = await prisma.progressRecord.findFirst({
      where: { id: recordId, memberId: member.id },
    });

    if (!record) {
      return { ok: false, error: "Progress entry not found." };
    }

    await prisma.progressRecord.delete({
      where: { id: recordId },
    });

    return { ok: true };
  } catch (error) {
    console.error("Failed to delete progress record:", error);
    return { ok: false, error: "Failed to delete entry." };
  }
}


