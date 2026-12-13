import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  gymSubscription: { findUnique: vi.fn() },
  member: { count: vi.fn() },
  trainer: { count: vi.fn() },
}));

vi.mock("@/lib/db", () => ({ default: db }));

import { assertMemberQuota, assertPlanFeature, assertTrainerQuota } from "@/lib/subscriptions";

function activePlan(plan: "FREE" | "STARTER" | "PRO") {
  db.gymSubscription.findUnique.mockResolvedValue({ gymId: "gym_1", plan, status: "ACTIVE" });
}

beforeEach(() => {
  db.gymSubscription.findUnique.mockReset();
  db.member.count.mockReset();
  db.trainer.count.mockReset();
});

describe("member quota", () => {
  it("blocks the next member at the free limit of 50", async () => {
    activePlan("FREE");
    db.member.count.mockResolvedValue(50);
    await expect(assertMemberQuota("gym_1")).rejects.toThrow(/PlanLimitReached/);
  });

  it("allows a member below the limit", async () => {
    activePlan("FREE");
    db.member.count.mockResolvedValue(49);
    await expect(assertMemberQuota("gym_1")).resolves.toBeUndefined();
  });
});

describe("trainer quota", () => {
  it("blocks the second trainer on the free plan", async () => {
    activePlan("FREE");
    db.trainer.count.mockResolvedValue(1);
    await expect(assertTrainerQuota("gym_1")).rejects.toThrow(/PlanLimitReached/);
  });

  it("allows a coach below the limit", async () => {
    activePlan("FREE");
    db.trainer.count.mockResolvedValue(0);
    await expect(assertTrainerQuota("gym_1")).resolves.toBeUndefined();
  });
});

describe("plan features", () => {
  it("blocks GST invoicing on the free plan", async () => {
    activePlan("FREE");
    await expect(assertPlanFeature("gym_1", "gst_invoicing")).rejects.toThrow(
      /Single Facility \(Starter\)/
    );
  });

  it("allows GST invoicing on the pro plan", async () => {
    activePlan("PRO");
    const config = await assertPlanFeature("gym_1", "gst_invoicing");
    expect(config.plan).toBe("PRO");
  });
});
