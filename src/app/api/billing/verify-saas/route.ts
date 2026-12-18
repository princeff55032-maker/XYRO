import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { requireWorkspaceAuth } from "@/lib/tenant";
import { requirePermission } from "@/lib/permissions";
import { PLAN_CONFIGS } from "@/lib/subscriptions";

export async function POST(req: Request) {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "billing.manage");

    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keyId || !keySecret) {
      return NextResponse.json({ ok: false, error: "Razorpay keys are not configured." }, { status: 503 });
    }

    const body = await req.json().catch(() => ({}));
    const orderId = String(body.orderId || "").trim();
    const paymentId = String(body.paymentId || "").trim();
    const signature = String(body.signature || "").trim();
    const plan = String(body.plan || "").toUpperCase();

    if (!orderId || !paymentId || !signature || (plan !== "STARTER" && plan !== "PRO")) {
      return NextResponse.json({ ok: false, error: "Missing payment verification fields." }, { status: 400 });
    }

    const expectedSig = crypto
      .createHmac("sha256", keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return NextResponse.json({ ok: false, error: "Invalid Razorpay payment signature." }, { status: 401 });
    }

    const existingUpgrade = await prisma.auditLog.findFirst({
      where: {
        gymId: ctx.gym.id,
        action: "SAAS_PLAN_UPGRADED",
        resource: "subscription",
        metadata: { path: ["orderId"], equals: orderId },
      },
      select: { id: true },
    });
    if (existingUpgrade) {
      return NextResponse.json({ ok: true, plan, alreadyProcessed: true });
    }

    // Re-verify the order directly with Razorpay API so an order from another gym
    // or wrong amount cannot be replayed.
    const orderRes = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
      headers: {
        authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      },
      cache: "no-store",
    });

    if (!orderRes.ok) {
      return NextResponse.json({ ok: false, error: "Could not verify order with Razorpay." }, { status: 502 });
    }

    const remoteOrder = (await orderRes.json()) as {
      id: string;
      amount: number;
      status: string;
      notes?: Record<string, string>;
    };

    const config = PLAN_CONFIGS[plan];
    const expectedPaise = Math.round(config.price * 100);

    if (
      remoteOrder.status !== "paid" ||
      remoteOrder.amount !== expectedPaise ||
      remoteOrder.notes?.type !== "SAAS_UPGRADE" ||
      remoteOrder.notes?.gymId !== ctx.gym.id ||
      remoteOrder.notes?.plan !== plan
    ) {
      return NextResponse.json({ ok: false, error: "Order validation failed." }, { status: 400 });
    }

    const now = new Date();
    const nextMonth = new Date(now.getTime() + 30 * 86400000);

    const outcome = await prisma.$transaction(async (tx) => {
      const processed = await tx.auditLog.findFirst({
        where: {
          gymId: ctx.gym.id,
          action: "SAAS_PLAN_UPGRADED",
          resource: "subscription",
          metadata: { path: ["orderId"], equals: orderId },
        },
        select: { id: true },
      });
      if (processed) {
        return { alreadyProcessed: true as const };
      }

      await tx.gymSubscription.upsert({
        where: { gymId: ctx.gym.id },
        create: {
          gymId: ctx.gym.id,
          plan,
          status: "ACTIVE",
          price: config.price,
          startDate: now,
          endDate: nextMonth,
          lastPaymentAt: now,
          nextPaymentAt: nextMonth,
        },
        update: {
          plan,
          status: "ACTIVE",
          price: config.price,
          startDate: now,
          endDate: nextMonth,
          lastPaymentAt: now,
          nextPaymentAt: nextMonth,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: ctx.user.id,
          gymId: ctx.gym.id,
          action: "SAAS_PLAN_UPGRADED",
          resource: "subscription",
          resourceId: ctx.gym.id,
          metadata: { plan, price: config.price, orderId, paymentId },
        },
      });

      return { alreadyProcessed: false as const };
    });

    return NextResponse.json({ ok: true, plan, alreadyProcessed: outcome.alreadyProcessed });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Verification error";
    const status = msg.startsWith("Unauthorized") ? 401 : msg.startsWith("Forbidden") ? 403 : 500;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}
