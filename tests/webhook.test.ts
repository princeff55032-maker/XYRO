import crypto from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const payment = vi.hoisted(() => ({
  findFirst: vi.fn(),
  updateMany: vi.fn(),
}));
const membership = vi.hoisted(() => ({
  findUnique: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
}));
const transaction = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  default: {
    payment,
    membership,
    $transaction: transaction,
  },
}));

vi.mock("@/lib/audit", () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/invoice-email", () => ({
  sendMemberInvoiceEmail: vi.fn().mockResolvedValue(undefined),
}));

import { POST } from "@/app/api/webhooks/payment/route";

const SECRET = "test-webhook-secret";

function sign(body: string): string {
  return crypto.createHmac("sha256", SECRET).update(body).digest("hex");
}

function request(body: string, signature?: string, timestamp?: string): Request {
  return new Request("http://localhost/api/webhooks/payment", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(signature ? { "x-webhook-signature": signature } : {}),
      ...(timestamp ? { "x-webhook-timestamp": timestamp } : {}),
    },
    body,
  });
}

beforeEach(() => {
  payment.findFirst.mockReset();
  payment.updateMany.mockReset();
  membership.findUnique.mockReset();
  membership.update.mockReset();
  membership.updateMany.mockReset();
  transaction.mockReset();
  transaction.mockImplementation(async (fn: (tx: unknown) => unknown) =>
    fn({ payment: { updateMany: payment.updateMany }, membership })
  );
  process.env.PAYMENT_WEBHOOK_SECRET = SECRET;
});

describe("payment webhook", () => {
  it("refuses to run when no secret is configured", async () => {
    delete process.env.PAYMENT_WEBHOOK_SECRET;
    const res = await POST(request("{}", "anything"));
    expect(res.status).toBe(503);
  });

  it("rejects a missing or wrong signature", async () => {
    expect((await POST(request("{}"))).status).toBe(401);
    expect((await POST(request("{}", "deadbeef"))).status).toBe(401);
    expect(payment.findFirst).not.toHaveBeenCalled();
  });

  it("rejects a signed but malformed body", async () => {
    const body = "not json";
    const res = await POST(request(body, sign(body)));
    expect(res.status).toBe(400);
  });

  it("rejects a stale signed webhook", async () => {
    const body = JSON.stringify({ order_id: "order_1", payment_id: "pay_1", payment_status: "SUCCESS" });
    const oldTimestamp = String(Math.floor(Date.now() / 1000) - 3600);
    const res = await POST(request(body, sign(body), oldTimestamp));
    expect(res.status).toBe(401);
    expect(payment.findFirst).not.toHaveBeenCalled();
  });

  it("accepts a fresh signed webhook", async () => {
    payment.findFirst.mockResolvedValue(null);
    const body = JSON.stringify({ order_id: "order_1", payment_id: "pay_1", payment_status: "SUCCESS" });
    const freshTimestamp = String(Math.floor(Date.now() / 1000));
    const res = await POST(request(body, sign(body), freshTimestamp));
    expect(res.status).toBe(404); // no order, so the timestamp check passed
  });

  it("answers 404 for an unknown order", async () => {
    payment.findFirst.mockResolvedValue(null);
    const body = JSON.stringify({ order_id: "order_1", payment_id: "pay_1", payment_status: "SUCCESS" });
    const res = await POST(request(body, sign(body)));
    expect(res.status).toBe(404);
    // No note or id search: only the stored order id is trusted.
    expect(payment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { transactionId: "order_1" } })
    );
  });

  it("is idempotent for an already paid order", async () => {
    payment.findFirst.mockResolvedValue({ id: "pay_1", status: "PAID" });
    const body = JSON.stringify({ order_id: "order_1", payment_id: "pay_1", payment_status: "SUCCESS" });
    const res = await POST(request(body, sign(body)));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "ALREADY_PROCESSED" });
  });

  it("ignores an event that is not a payment result", async () => {
    const body = JSON.stringify({
      type: "payment.authorized",
      order_id: "order_1",
      payment_id: "pay_1",
      payment_status: "PENDING",
    });
    const res = await POST(request(body, sign(body)));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ignored: true });
    expect(payment.findFirst).not.toHaveBeenCalled();
  });

  it("rejects an amount that does not match the order", async () => {
    payment.findFirst.mockResolvedValue({
      id: "pay_1",
      status: "PENDING",
      membershipId: "membership_1",
      totalAmount: 1500,
      gymId: "gym_1",
      member: { userId: "user_1", memberId: "GYM_001-M-000001" },
    });

    const body = JSON.stringify({
      order_id: "pay_1",
      payment_id: "pay_1",
      payment_status: "SUCCESS",
      amount: 900,
    });
    const res = await POST(request(body, sign(body)));
    expect(res.status).toBe(400);
    expect(payment.updateMany).not.toHaveBeenCalled();
  });

  it("activates a pending renewal only with a valid signature", async () => {
    payment.findFirst.mockResolvedValue({
      id: "pay_1",
      status: "PENDING",
      membershipId: "membership_1",
      totalAmount: 1500,
      gymId: "gym_1",
      member: { userId: "user_1", memberId: "GYM_001-M-000001" },
    });
    payment.updateMany.mockResolvedValue({ count: 1 });
    membership.findUnique.mockResolvedValue({
      id: "membership_1",
      startDate: new Date(),
      endDate: new Date(Date.now() - 1000),
      plan: { durationDays: 30 },
    });
    membership.update.mockResolvedValue({});

    const body = JSON.stringify({
      order_id: "pay_1",
      payment_id: "pay_1",
      payment_status: "SUCCESS",
      amount: 1500,
    });
    const res = await POST(request(body, sign(body)));

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "SUCCESS" });
    expect(membership.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "ACTIVE", daysRemaining: 30 }),
      })
    );
  });

  it("accepts the same amount when the provider sends paise", async () => {
    payment.findFirst.mockResolvedValue({
      id: "pay_1",
      status: "PENDING",
      membershipId: "membership_1",
      totalAmount: 1500,
      gymId: "gym_1",
      member: { userId: "user_1", memberId: "GYM_001-M-000001" },
    });
    payment.updateMany.mockResolvedValue({ count: 1 });
    membership.findUnique.mockResolvedValue({
      id: "membership_1",
      startDate: new Date(),
      endDate: new Date(),
      plan: { durationDays: 30 },
    });
    membership.update.mockResolvedValue({});

    const body = JSON.stringify({
      order_id: "pay_1",
      payment_id: "pay_1",
      payment_status: "SUCCESS",
      amount: 150000,
    });
    const res = await POST(request(body, sign(body)));
    expect(res.status).toBe(200);
  });

  it("accepts a real Razorpay captured payload", async () => {
    payment.findFirst.mockResolvedValue({
      id: "pay_row_1",
      status: "PENDING",
      membershipId: null,
      totalAmount: 1500,
      gymId: "gym_1",
      notes: "Online self-renewal request",
      member: { userId: "user_1", memberId: "GYM_001-M-000001" },
    });
    payment.updateMany.mockResolvedValue({ count: 1 });

    const body = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_rzp_1",
            order_id: "order_rzp_1",
            amount: 150000,
            currency: "INR",
            status: "captured",
          },
        },
        order: { entity: { id: "order_rzp_1", amount: 150000, currency: "INR" } },
      },
    });
    const res = await POST(request(body, sign(body)));

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "SUCCESS" });

    // The lookup uses the provider order id only.
    expect(payment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { transactionId: "order_rzp_1" } })
    );

    // The order id stays on the row, so later events can find it again.
    const update = payment.updateMany.mock.calls[0][0] as {
      data: { transactionId?: string; notes?: string; status?: string };
    };
    expect(update.data.transactionId).toBeUndefined();
    expect(update.data.status).toBe("PAID");
    expect(update.data.notes).toContain("pay_rzp_1");
  });

  it("ignores a Razorpay event that is not a payment result", async () => {
    const body = JSON.stringify({
      event: "payment.authorized",
      payload: {
        payment: {
          entity: { id: "pay_rzp_1", order_id: "order_rzp_1", amount: 150000 },
        },
      },
    });
    const res = await POST(request(body, sign(body)));

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ignored: true });
    expect(payment.findFirst).not.toHaveBeenCalled();
  });

  it("rejects a captured payment that reports no amount", async () => {
    payment.findFirst.mockResolvedValue({
      id: "pay_row_1",
      status: "PENDING",
      membershipId: null,
      totalAmount: 1500,
      gymId: "gym_1",
      member: { userId: "user_1", memberId: "GYM_001-M-000001" },
    });

    const body = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: "pay_rzp_1", order_id: "order_rzp_1" } } },
    });
    const res = await POST(request(body, sign(body)));

    expect(res.status).toBe(400);
    expect(payment.updateMany).not.toHaveBeenCalled();
  });

  it("closes a pending payment when the provider reports failure", async () => {
    payment.findFirst.mockResolvedValue({
      id: "pay_1",
      status: "PENDING",
      membershipId: "membership_1",
      totalAmount: 1500,
      gymId: "gym_1",
      member: { userId: "user_1", memberId: "GYM_001-M-000001" },
    });
    payment.updateMany.mockResolvedValue({ count: 1 });
    membership.updateMany.mockResolvedValue({ count: 1 });

    const body = JSON.stringify({
      order_id: "pay_1",
      payment_id: "pay_1",
      payment_status: "FAILED",
      amount: 1500,
    });
    const res = await POST(request(body, sign(body)));

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "FAILED" });
    expect(payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "FAILED" }) })
    );
    expect(membership.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: "PENDING" }),
        data: { status: "CANCELLED" },
      })
    );
    expect(membership.update).not.toHaveBeenCalled();
  });

  it("does not activate a pending renewal without a valid signature", async () => {
    const body = JSON.stringify({
      order_id: "pay_1",
      payment_id: "pay_1",
      payment_status: "SUCCESS",
      amount: 1500,
    });
    const res = await POST(request(body, "wrong-signature"));

    expect(res.status).toBe(401);
    expect(membership.update).not.toHaveBeenCalled();
    expect(payment.updateMany).not.toHaveBeenCalled();
  });

  it("rejects a non-INR currency on success", async () => {
    payment.findFirst.mockResolvedValue({
      id: "pay_1",
      status: "PENDING",
      membershipId: "membership_1",
      totalAmount: 1500,
      gymId: "gym_1",
      member: { userId: "user_1", memberId: "GYM_001-M-000001" },
    });

    const body = JSON.stringify({
      order_id: "pay_1",
      payment_id: "pay_1",
      payment_status: "SUCCESS",
      amount: 1500,
      currency: "USD",
    });
    const res = await POST(request(body, sign(body)));

    expect(res.status).toBe(400);
    expect(payment.updateMany).not.toHaveBeenCalled();
  });

  it("does not resurrect a FAILED or REFUNDED payment back to PAID", async () => {
    for (const status of ["FAILED", "REFUNDED"] as const) {
      payment.findFirst.mockResolvedValue({
        id: "pay_1",
        status,
        membershipId: "membership_1",
        totalAmount: 1500,
        gymId: "gym_1",
        member: { userId: "user_1", memberId: "GYM_001-M-000001" },
      });

      const body = JSON.stringify({
        order_id: "pay_1",
        payment_id: "pay_1",
        payment_status: "SUCCESS",
        amount: 1500,
        currency: "INR",
      });
      const res = await POST(request(body, sign(body)));

      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ status: "ALREADY_PROCESSED" });
      expect(payment.updateMany).not.toHaveBeenCalled();
    }
  });
});
