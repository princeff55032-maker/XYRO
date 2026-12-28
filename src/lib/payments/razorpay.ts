import "server-only";

/**
 * Razorpay order creation.
 *
 * The browser never decides the amount and never marks a payment as paid.
 * This module only asks the provider for an order. The signed webhook at
 * /api/webhooks/payment is the only path that activates a plan.
 */

const RAZORPAY_API = "https://api.razorpay.com/v1";

export type RazorpayOrder = {
  id: string;
  amount: number; // paise
  currency: string;
  receipt?: string;
};

export type RazorpayCheckout = {
  keyId: string;
  orderId: string;
  amount: number; // paise
  currency: string;
  gymName: string;
  description: string;
};

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()
  );
}

export function getRazorpayKeyId(): string | null {
  return process.env.RAZORPAY_KEY_ID?.trim() || null;
}

export async function createRazorpayOrder(input: {
  amountInRupees: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{ ok: true; order: RazorpayOrder } | { ok: false; error: string }> {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (!keyId || !keySecret) {
    return { ok: false, error: "Razorpay keys are not configured." };
  }

  // Razorpay takes the smallest currency unit. Round once, on the server.
  const amount = Math.round(input.amountInRupees * 100);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "Order amount must be more than zero." };
  }

  try {
    const response = await fetch(`${RAZORPAY_API}/orders`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        amount,
        currency: "INR",
        receipt: input.receipt,
        notes: input.notes ?? {},
        payment_capture: 1,
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("[Razorpay] Order creation failed:", response.status, detail.slice(0, 300));
      return { ok: false, error: "The payment provider refused the order." };
    }

    const order = (await response.json()) as RazorpayOrder;
    if (!order?.id) {
      return { ok: false, error: "The payment provider returned no order." };
    }

    return { ok: true, order };
  } catch (error) {
    console.error("[Razorpay] Order creation error:", error);
    return { ok: false, error: "The payment provider is not reachable." };
  }
}
