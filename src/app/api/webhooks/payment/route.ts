import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";
import { sendMemberInvoiceEmail } from "@/lib/invoice-email";

/**
 * Validates cryptographic webhook signatures.
 * - Razorpay signs the raw body with hex HMAC-SHA256.
 * - Cashfree signs `${timestamp}${rawBody}` with base64 HMAC-SHA256. The
 *   timestamp scheme is only tried when the timestamp header is present.
 */
function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  timestampHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;

  if (timestampHeader) {
    const computed = crypto
      .createHmac("sha256", secret)
      .update(`${timestampHeader}${rawBody}`)
      .digest("base64");

    const sigBuffer = Buffer.from(signatureHeader);
    const compBuffer = Buffer.from(computed);
    if (sigBuffer.length === compBuffer.length && crypto.timingSafeEqual(sigBuffer, compBuffer)) {
      return true;
    }
  }

  const hexComputed = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const sigHexBuffer = Buffer.from(signatureHeader);
  const compHexBuffer = Buffer.from(hexComputed);
  return (
    sigHexBuffer.length === compHexBuffer.length &&
    crypto.timingSafeEqual(sigHexBuffer, compHexBuffer)
  );
}

/** How old a signed webhook may be before we treat it as a replay. */
export const WEBHOOK_MAX_AGE_SECONDS = 5 * 60;

const FAILURE_STATUSES = new Set(["FAILED", "FAILURE", "CANCELLED", "CANCELED", "EXPIRED"]);

type PaymentResult = "SUCCESS" | "FAILURE" | "IGNORE";

type NormalisedWebhook = {
  orderId: string;
  paymentId: string;
  reportedAmount: number | null;
  amountUnit: "paise" | "rupees" | "either";
  currency: string;
  result: PaymentResult;
};

function pickEntity(source: unknown): Record<string, unknown> {
  if (!source || typeof source !== "object") return {};
  const entity = (source as Record<string, unknown>).entity;
  return entity && typeof entity === "object" ? (entity as Record<string, unknown>) : {};
}

function toAmount(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : null;
}

/**
 * Reads both payload shapes:
 * - Razorpay: { event, payload: { payment: { entity }, order: { entity } } }
 * - Flat:    { type | event, order_id, payment_id, amount, payment_status }
 */
function normalisePayload(payload: Record<string, unknown>): NormalisedWebhook {
  const nested = payload.payload;

  if (nested && typeof nested === "object") {
    const container = nested as Record<string, unknown>;
    const payment = pickEntity(container.payment);
    const order = pickEntity(container.order);
    const event = String(payload.event ?? "").toLowerCase();
    const status = String(payment.status ?? order.status ?? "").toLowerCase();

    const orderId = String(payment.order_id ?? order.id ?? "");
    const paymentId = String(payment.id ?? orderId ?? "");

    let result: PaymentResult = "IGNORE";
    if (event === "payment.captured" || event === "order.paid" || status === "captured") {
      result = "SUCCESS";
    } else if (event === "payment.failed" || status === "failed") {
      result = "FAILURE";
    }

    return {
      orderId,
      paymentId,
      reportedAmount: toAmount(payment.amount ?? order.amount),
      amountUnit: "paise",
      currency: String(payment.currency ?? order.currency ?? "INR").toUpperCase(),
      result,
    };
  }

  // Flat payloads (Cashfree and older integrations).
  const eventType =
    typeof payload.type === "string"
      ? payload.type
      : typeof payload.event === "string"
        ? payload.event
        : "";
  const orderId = String(payload.order_id ?? payload.orderId ?? payload.paymentId ?? "");
  const paymentId = String(payload.payment_id ?? payload.transactionId ?? payload.referenceId ?? orderId);
  const paymentStatus = String(payload.payment_status ?? payload.status ?? "").toUpperCase();

  let result: PaymentResult = "IGNORE";
  if (paymentStatus === "SUCCESS" || eventType === "PAYMENT_SUCCESS") {
    result = "SUCCESS";
  } else if (
    FAILURE_STATUSES.has(paymentStatus) ||
    /FAILED|CANCELLED|CANCELED|EXPIRED/.test(eventType.toUpperCase())
  ) {
    result = "FAILURE";
  }

  return {
    orderId,
    paymentId,
    reportedAmount: toAmount(payload.order_amount ?? payload.amount),
    // A flat order_amount is rupees. A bare amount may be rupees or paise.
    amountUnit: payload.order_amount !== undefined ? "rupees" : "either",
    currency: String(payload.order_currency ?? payload.currency ?? "INR").toUpperCase(),
    result,
  };
}

/** Exact comparison, in paise. No rounding slack. */
function amountIsExact(
  expectedRupees: number,
  reported: number,
  unit: "paise" | "rupees" | "either"
): boolean {
  const expectedPaise = Math.round(expectedRupees * 100);
  if (unit === "paise") return Math.round(reported) === expectedPaise;
  if (unit === "rupees") return Math.round(reported * 100) === expectedPaise;
  return Math.round(reported) === expectedPaise || Math.round(reported * 100) === expectedPaise;
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature =
      req.headers.get("x-webhook-signature") ||
      req.headers.get("x-cashfree-signature") ||
      req.headers.get("x-razorpay-signature");
    const timestamp =
      req.headers.get("x-webhook-timestamp") || req.headers.get("x-cashfree-timestamp");

    const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET?.trim() || "";

    // 1. Verify the signature. No secret configured means no accepted webhooks.
    if (!webhookSecret) {
      console.error("[Payment Webhook]: PAYMENT_WEBHOOK_SECRET is not configured.");
      return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
    }

    if (!verifyWebhookSignature(rawBody, signature, timestamp, webhookSecret)) {
      console.warn("[Payment Webhook]: Invalid signature rejected.");
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    // 2. A signed but old message is a replay. Accept only a short window.
    if (timestamp) {
      const sentAt = Number(timestamp);
      const nowSeconds = Math.floor(Date.now() / 1000);
      if (!Number.isFinite(sentAt) || Math.abs(nowSeconds - sentAt) > WEBHOOK_MAX_AGE_SECONDS) {
        console.warn("[Payment Webhook]: Stale timestamp rejected.");
        return NextResponse.json({ error: "Stale webhook" }, { status: 401 });
      }
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Malformed payload" }, { status: 400 });
    }

    const event = normalisePayload(payload);
    const { orderId, paymentId, reportedAmount, amountUnit, currency, result } = event;

    if (!orderId || !paymentId) {
      return NextResponse.json({ error: "Missing order or transaction ID" }, { status: 400 });
    }

    if (result === "IGNORE") {
      return NextResponse.json({
        received: true,
        ignored: true,
        reason: "Event is not a payment result",
      });
    }

    // 3. The server stored the provider order id in transactionId when it
    // created the order. Look up only by that id, so one gym cannot match
    // another gym's payment through free-text notes.
    const existingPayment = await prisma.payment.findFirst({
      where: { transactionId: orderId },
      include: {
        gym: true,
        member: { include: { user: true } },
      },
    });

    if (!existingPayment) {
      console.warn(`[Payment Webhook]: No matching payment record found for order ${orderId}`);
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // 4. A paid payment is final. A repeat webhook for the same order is a
    // duplicate, not a second charge.
    if (existingPayment.status === "PAID") {
      return NextResponse.json({ received: true, status: "ALREADY_PROCESSED" });
    }
    if (result === "FAILURE" && existingPayment.status !== "PENDING") {
      return NextResponse.json({ received: true, status: "ALREADY_PROCESSED" });
    }

    // 5. Money & currency check. A success needs INR, a positive amount, and an exact match.
    if (result === "SUCCESS") {
      if (currency !== "INR") {
        console.error(`[Payment Webhook]: Unexpected currency ${currency} on order ${orderId}.`);
        return NextResponse.json({ error: "Unsupported currency" }, { status: 400 });
      }
      if (existingPayment.status !== "PENDING") {
        return NextResponse.json({ received: true, status: "ALREADY_PROCESSED" });
      }
      const expectedRupees = Number(existingPayment.totalAmount);
      if (
        reportedAmount === null ||
        reportedAmount <= 0 ||
        !Number.isFinite(expectedRupees) ||
        expectedRupees <= 0
      ) {
        console.error(
          `[Payment Webhook]: Missing or invalid amount on order ${orderId}. Expected ${existingPayment.totalAmount}, got ${reportedAmount}.`
        );
        return NextResponse.json({ error: "Missing or invalid amount" }, { status: 400 });
      }

      if (!amountIsExact(expectedRupees, reportedAmount, amountUnit)) {
        console.error(
          `[Payment Webhook]: Amount mismatch on order ${orderId}. Expected ${expectedRupees}, got ${reportedAmount} (${amountUnit}).`
        );
        return NextResponse.json({ error: "Amount mismatch" }, { status: 400 });
      }
    }

    // 6. Failure path: close the request and free the pending membership.
    if (result === "FAILURE") {
      const closed = await prisma.$transaction(async (tx) => {
        const paymentUpdate = await tx.payment.updateMany({
          where: { id: existingPayment.id, status: "PENDING" },
          data: {
            status: "FAILED",
            notes: `Provider reported a failed payment for order ${orderId} (payment ${paymentId}).`,
          },
        });

        if (paymentUpdate.count !== 1) return false;

        if (existingPayment.membershipId) {
          await tx.membership.updateMany({
            where: { id: existingPayment.membershipId, status: "PENDING" },
            data: { status: "CANCELLED" },
          });
        }

        return true;
      });

      if (!closed) {
        return NextResponse.json({ received: true, status: "ALREADY_PROCESSED" });
      }

      await logAuditEvent({
        userId: existingPayment.member.userId,
        gymId: existingPayment.gymId,
        action: "PAYMENT_ONLINE_FAILED",
        resource: "payment",
        resourceId: existingPayment.id,
        metadata: { orderId, paymentId },
      });

      return NextResponse.json({ received: true, status: "FAILED" });
    }

    // 7. Execute the state transition. transactionId keeps the order id, so a
    // later refund or replay can still find this row.
    const transitioned = await prisma.$transaction(async (tx) => {
      const paymentUpdate = await tx.payment.updateMany({
        where: {
          id: existingPayment.id,
          status: "PENDING",
        },
        data: {
          status: "PAID",
          paidAt: new Date(),
          method: "ONLINE",
          notes: existingPayment.notes
            ? `${existingPayment.notes}\nProvider payment ${paymentId} captured.`
            : `Provider payment ${paymentId} captured.`,
        },
      });

      if (paymentUpdate.count !== 1) {
        return false;
      }

      // Activate or extend the membership.
      if (existingPayment.membershipId) {
        const membership = await tx.membership.findUnique({
          where: { id: existingPayment.membershipId },
          include: { plan: true },
        });
        if (membership) {
          const planDays = membership.plan?.durationDays || 30;
          const currentEnd = membership.endDate > new Date() ? membership.endDate : new Date();
          const newEnd = new Date(currentEnd.getTime() + planDays * 86400000);

          await tx.membership.update({
            where: { id: membership.id },
            data: {
              status: "ACTIVE",
              startDate: membership.startDate || new Date(),
              endDate: newEnd,
              daysRemaining: planDays,
            },
          });
        }
      }

      return true;
    });

    if (!transitioned) {
      return NextResponse.json({ received: true, status: "ALREADY_PROCESSED" });
    }

    // 8. Record an audit log.
    await logAuditEvent({
      userId: existingPayment.member.userId,
      gymId: existingPayment.gymId,
      action: "PAYMENT_ONLINE_SUCCESS",
      resource: "payment",
      resourceId: existingPayment.id,
      metadata: {
        orderId,
        paymentId,
        amount: reportedAmount,
        currency,
        memberId: existingPayment.member.memberId,
      },
    });

    // 9. Trigger the invoice email (non-blocking).
    sendMemberInvoiceEmail({
      gymId: existingPayment.gymId,
      memberId: existingPayment.memberId,
      paymentId: existingPayment.id,
      membershipId: existingPayment.membershipId,
    }).catch((err) => console.error("[Webhook Invoice Email Error]:", err));

    return NextResponse.json({
      received: true,
      status: "SUCCESS",
      paymentId: existingPayment.id,
    });
  } catch (error) {
    console.error("[Payment Webhook Error]:", error);
    return NextResponse.json({ error: "Internal processing error" }, { status: 500 });
  }
}
