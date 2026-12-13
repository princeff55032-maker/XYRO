import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({
  currentUserId: "user_member_1" as string | null,
}));

const db = vi.hoisted(() => ({
  member: { findUnique: vi.fn() },
  membershipPlan: { findFirst: vi.fn() },
  payment: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  notification: { create: vi.fn() },
  membership: { create: vi.fn(), updateMany: vi.fn() },
  gym: { findUnique: vi.fn() },
  $transaction: vi.fn(),
}));

const sendMemberInvoiceEmail = vi.hoisted(() => vi.fn());
const logAuditEvent = vi.hoisted(() => vi.fn());
const razorpay = vi.hoisted(() => ({
  configured: true,
  keyId: "rzp_test_key",
  createOrder: vi.fn(),
}));
const rateLimit = vi.hoisted(() => ({ success: true, retryAfterSeconds: 0 }));

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => ({
    user: session.currentUserId ? { id: session.currentUserId } : undefined,
  })),
}));

vi.mock("@/lib/db", () => ({ default: db }));
vi.mock("@/lib/invoice-email", () => ({ sendMemberInvoiceEmail }));
vi.mock("@/lib/audit", () => ({ logAuditEvent }));
vi.mock("@/lib/payments/razorpay", () => ({
  isRazorpayConfigured: () => razorpay.configured,
  getRazorpayKeyId: () => razorpay.keyId,
  createRazorpayOrder: razorpay.createOrder,
}));
vi.mock("@/lib/ratelimit", () => ({
  checkRateLimit: vi.fn(async () => ({
    success: rateLimit.success,
    limit: 5,
    remaining: 0,
    reset: 0,
    retryAfterSeconds: rateLimit.retryAfterSeconds,
  })),
}));

import { renewMemberPlanOnlineAction } from "@/app/(member)/member/actions";

const plan = {
  id: "plan_1",
  name: "Monthly",
  price: 1500,
  durationDays: 30,
};

const member = {
  id: "member_1",
  userId: "user_member_1",
  gymId: "gym_1",
  isActive: true,
  deletedAt: null,
  gym: { id: "gym_1", name: "Iron Forge", status: "ACTIVE", deletedAt: null },
  memberships: [
    {
      id: "membership_old",
      status: "EXPIRED",
      endDate: new Date("2026-01-01"),
      plan,
    },
  ],
};

beforeEach(() => {
  session.currentUserId = "user_member_1";
  db.member.findUnique.mockReset();
  db.membershipPlan.findFirst.mockReset();
  db.payment.findFirst.mockReset();
  db.payment.create.mockReset();
  db.payment.update.mockReset();
  db.payment.updateMany.mockReset();
  db.membership.updateMany.mockReset();
  db.notification.create.mockReset();
  db.membership.create.mockReset();
  db.gym.findUnique.mockReset();
  db.$transaction.mockReset();
  sendMemberInvoiceEmail.mockReset();
  logAuditEvent.mockReset();
  razorpay.configured = true;
  rateLimit.success = true;
  rateLimit.retryAfterSeconds = 0;
  razorpay.createOrder.mockReset();
  razorpay.createOrder.mockResolvedValue({
    ok: true,
    order: { id: "order_test_1", amount: 150000, currency: "INR" },
  });

  db.member.findUnique.mockResolvedValue(member);
  db.payment.findFirst.mockResolvedValue(null);
  db.membership.create.mockResolvedValue({ id: "membership_pending_1", status: "PENDING" });
  db.payment.create.mockResolvedValue({ id: "payment_pending_1" });
  db.notification.create.mockResolvedValue({ id: "notif_1" });
  db.payment.update.mockResolvedValue({ id: "payment_pending_1" });
  db.gym.findUnique.mockResolvedValue({ name: "Iron Forge" });
  db.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) =>
    fn({
      membership: {
        create: db.membership.create,
        updateMany: db.membership.updateMany,
      },
      payment: {
        create: db.payment.create,
        updateMany: db.payment.updateMany,
      },
    })
  );
  logAuditEvent.mockResolvedValue(undefined);
});

describe("member online renewal", () => {
  it("does not activate a membership when no payment was verified", async () => {
    const result = await renewMemberPlanOnlineAction({ paymentMethod: "UPI" });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // The action records a request only.
    expect(result.status).toBe("PENDING");

    // The membership is created as PENDING, never ACTIVE, so it grants no access.
    expect(db.membership.create).toHaveBeenCalledTimes(1);
    const membership = db.membership.create.mock.calls[0][0] as {
      data: { status: string };
    };
    expect(membership.data.status).toBe("PENDING");
    expect(membership.data.status).not.toBe("ACTIVE");

    // The payment is PENDING, never PAID.
    expect(db.payment.create).toHaveBeenCalledTimes(1);
    const created = db.payment.create.mock.calls[0][0] as {
      data: { status: string; paidAt?: Date; membershipId?: string | null };
    };
    expect(created.data.status).toBe("PENDING");
    expect(created.data.paidAt).toBeUndefined();

    // No invoice is issued for an unpaid request.
    expect(sendMemberInvoiceEmail).not.toHaveBeenCalled();

    // The audit log records a request, not a renewal.
    expect(logAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: "MEMBERSHIP_RENEWAL_REQUESTED" })
    );
  });

  it("does not create a second request within 15 minutes", async () => {
    db.payment.findFirst.mockResolvedValue({
      id: "payment_pending_1",
      transactionId: "TXN-ABC12345",
    });

    const result = await renewMemberPlanOnlineAction();

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.status).toBe("PENDING");
      expect(result.paymentId).toBe("payment_pending_1");
    }
    expect(db.payment.create).not.toHaveBeenCalled();
    expect(db.membership.create).not.toHaveBeenCalled();
  });

  it("does not reactivate an existing active membership by itself", async () => {
    db.member.findUnique.mockResolvedValue({
      ...member,
      memberships: [
        {
          id: "membership_active",
          status: "ACTIVE",
          endDate: new Date(Date.now() + 20 * 86400000),
          plan,
        },
      ],
    });

    const result = await renewMemberPlanOnlineAction();

    expect(result.ok).toBe(true);
    expect(db.membership.create).toHaveBeenCalledTimes(1);
    const created = db.membership.create.mock.calls[0][0] as {
      data: { status: string; startDate: Date };
    };
    expect(created.data.status).toBe("PENDING");
    // The paid period would start after the current plan ends, not before.
    expect(created.data.startDate.getTime()).toBeGreaterThan(Date.now());
  });

  it("closes the pending rows when the provider refuses the order", async () => {
    razorpay.createOrder.mockResolvedValue({
      ok: false,
      error: "The payment provider refused the order.",
    });
    db.payment.updateMany.mockResolvedValue({ count: 1 });
    db.membership.updateMany.mockResolvedValue({ count: 1 });

    const result = await renewMemberPlanOnlineAction();

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("The payment provider refused the order.");
    }
    expect(db.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: "PENDING" }),
        data: expect.objectContaining({ status: "FAILED" }),
      })
    );
    expect(db.membership.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: "PENDING" }),
        data: { status: "CANCELLED" },
      })
    );
  });

  it("stops a member who asks too often", async () => {
    rateLimit.success = false;
    rateLimit.retryAfterSeconds = 600;

    const result = await renewMemberPlanOnlineAction();

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Too many renewal attempts");
    }
    expect(db.payment.findFirst).not.toHaveBeenCalled();
    expect(db.payment.create).not.toHaveBeenCalled();
    expect(razorpay.createOrder).not.toHaveBeenCalled();
  });

  it("rejects online renewal when the provider is not set up", async () => {
    razorpay.configured = false;

    const result = await renewMemberPlanOnlineAction();

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("Online payment is not set up. Pay at the front desk.");
    expect(db.payment.findFirst).not.toHaveBeenCalled();
    expect(db.payment.create).not.toHaveBeenCalled();
    expect(db.membership.create).not.toHaveBeenCalled();
    expect(razorpay.createOrder).not.toHaveBeenCalled();
  });

  it("rejects a request without a session", async () => {
    session.currentUserId = null;
    db.member.findUnique.mockResolvedValue(member);

    const result = await renewMemberPlanOnlineAction();

    expect(result.ok).toBe(false);
    expect(db.payment.create).not.toHaveBeenCalled();
    expect(db.membership.create).not.toHaveBeenCalled();
  });

  it("rejects a request when no plan is available", async () => {
    db.member.findUnique.mockResolvedValue({ ...member, memberships: [] });
    db.membershipPlan.findFirst.mockResolvedValue(null);

    const result = await renewMemberPlanOnlineAction();

    expect(result.ok).toBe(false);
    expect(db.payment.create).not.toHaveBeenCalled();
    expect(db.membership.create).not.toHaveBeenCalled();
  });
});
