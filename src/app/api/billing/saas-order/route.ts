import { NextResponse } from "next/server";
import { requireWorkspaceAuth } from "@/lib/tenant";
import { requirePermission } from "@/lib/permissions";
import { PLAN_CONFIGS, SELLABLE_PLANS } from "@/lib/subscriptions";
import { createRazorpayOrder, getRazorpayKeyId, isRazorpayConfigured } from "@/lib/payments/razorpay";

export async function POST(req: Request) {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "billing.manage");

    if (!isRazorpayConfigured()) {
      return NextResponse.json(
        { ok: false, error: "Online billing is not configured yet. Contact XYRO support." },
        { status: 503 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const requestedPlan = String(body.plan || "").toUpperCase();

    if (
      requestedPlan === "FREE" ||
      !SELLABLE_PLANS.includes(requestedPlan as (typeof SELLABLE_PLANS)[number])
    ) {
      return NextResponse.json({ ok: false, error: "Invalid paid subscription tier." }, { status: 400 });
    }

    const planKey = requestedPlan as "STARTER" | "PRO";
    const config = PLAN_CONFIGS[planKey];

    const orderResult = await createRazorpayOrder({
      amountInRupees: config.price,
      receipt: `saas_${ctx.gym.id.slice(0, 12)}_${Date.now().toString(36)}`,
      notes: {
        type: "SAAS_UPGRADE",
        gymId: ctx.gym.id,
        plan: planKey,
        userId: ctx.user.id,
      },
    });

    if (!orderResult.ok) {
      return NextResponse.json({ ok: false, error: orderResult.error }, { status: 502 });
    }

    return NextResponse.json({
      ok: true,
      checkout: {
        keyId: getRazorpayKeyId() as string,
        orderId: orderResult.order.id,
        amount: orderResult.order.amount,
        currency: orderResult.order.currency,
        gymName: "XYRO Platform Billing",
        description: `${config.name} — Monthly License`,
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to initiate upgrade checkout";
    const status = msg.startsWith("Unauthorized") ? 401 : msg.startsWith("Forbidden") ? 403 : 500;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}
