import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  payment: { findMany: vi.fn(), updateMany: vi.fn() },
  membership: { updateMany: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ default: db }));

import {
  expireStalePendingPayments,
  PENDING_PAYMENT_TTL_HOURS,
} from "@/lib/payments/expire-pending-payments";

beforeEach(() => {
  db.payment.findMany.mockReset().mockResolvedValue([]);
  db.payment.updateMany.mockReset().mockResolvedValue({ count: 0 });
  db.membership.updateMany.mockReset().mockResolvedValue({ count: 0 });
  db.$transaction
    .mockReset()
    .mockImplementation(async (fn: (tx: unknown) => unknown) =>
      fn({ payment: db.payment, membership: db.membership })
    );
});

describe("expire stale pending payments", () => {
  it("does nothing when there is no stale request", async () => {
    const result = await expireStalePendingPayments();
    expect(result).toEqual({ expired: 0 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("looks back exactly the time to live window", async () => {
    const now = new Date("2026-12-12T10:00:00Z");
    await expireStalePendingPayments(now);

    const where = db.payment.findMany.mock.calls[0][0].where;
    const expectedCutoff =
      now.getTime() - PENDING_PAYMENT_TTL_HOURS * 60 * 60 * 1000;
    expect(where.createdAt.lt.getTime()).toBe(expectedCutoff);
    expect(where.status).toBe("PENDING");
    expect(where.method).toBe("ONLINE");
  });

  it("closes the payment and releases the pending membership", async () => {
    db.payment.findMany.mockResolvedValue([
      { id: "pay_1", membershipId: "membership_1" },
      { id: "pay_2", membershipId: null },
    ]);

    const result = await expireStalePendingPayments();
    expect(result).toEqual({ expired: 2 });

    expect(db.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ["pay_1", "pay_2"] }, status: "PENDING" },
        data: expect.objectContaining({ status: "FAILED" }),
      })
    );
    expect(db.membership.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["membership_1"] }, status: "PENDING" },
      data: { status: "CANCELLED" },
    });
  });
});
