import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  membership: { findMany: vi.fn(), updateMany: vi.fn() },
  gymSettings: { findMany: vi.fn() },
  member: { updateMany: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ default: db }));

import { expireOverdueMemberships } from "@/lib/memberships/expire-memberships";

beforeEach(() => {
  db.membership.findMany.mockReset().mockResolvedValue([]);
  db.membership.updateMany.mockReset().mockResolvedValue({ count: 0 });
  db.gymSettings.findMany.mockReset().mockResolvedValue([]);
  db.member.updateMany.mockReset().mockResolvedValue({ count: 0 });
  db.$transaction
    .mockReset()
    .mockImplementation(async (fn: (tx: unknown) => unknown) =>
      fn({
        membership: db.membership,
        member: db.member,
      })
    );
});

describe("expire overdue memberships", () => {
  it("does nothing when no active membership is past endDate", async () => {
    const result = await expireOverdueMemberships(new Date("2026-12-14T10:00:00Z"));
    expect(result).toEqual({ expiredMemberships: 0, autoSuspendedMembers: 0 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("marks overdue memberships EXPIRED and suspends members only in auto-suspend gyms without another active plan", async () => {
    const now = new Date("2026-12-14T10:00:00Z");

    db.membership.findMany
      .mockResolvedValueOnce([
        { id: "ms_1", gymId: "gym_suspend", memberId: "mem_suspend" },
        { id: "ms_2", gymId: "gym_suspend", memberId: "mem_renewed" },
        { id: "ms_3", gymId: "gym_keep", memberId: "mem_keep" },
      ])
      // Second call inside transaction: members who still have another active plan
      .mockResolvedValueOnce([{ memberId: "mem_renewed" }]);

    db.gymSettings.findMany.mockResolvedValue([{ gymId: "gym_suspend" }]);
    db.membership.updateMany.mockResolvedValue({ count: 3 });
    db.member.updateMany.mockResolvedValue({ count: 1 });

    const result = await expireOverdueMemberships(now);

    expect(result).toEqual({ expiredMemberships: 3, autoSuspendedMembers: 1 });
    expect(db.membership.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["ms_1", "ms_2", "ms_3"] }, status: "ACTIVE" },
      data: { status: "EXPIRED", daysRemaining: 0 },
    });
    expect(db.member.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["mem_suspend"] }, isActive: true },
      data: { isActive: false },
    });
  });
});
