import { beforeEach, describe, expect, it, vi } from "vitest";

const findUnique = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  default: {
    gymSubscription: {
      findUnique,
    },
  },
}));

import { getGymSubscription } from "@/lib/subscriptions";

describe("getGymSubscription", () => {
  beforeEach(() => {
    findUnique.mockReset();
  });

  it("returns the paid plan when status is ACTIVE and endDate is in the future", async () => {
    findUnique.mockResolvedValue({
      plan: "PRO",
      status: "ACTIVE",
      endDate: new Date(Date.now() + 10 * 86400000),
    });

    const result = await getGymSubscription("gym_1");
    expect(result.plan).toBe("PRO");
    expect(result.isTrial).toBe(false);
  });

  it("falls back to FREE when an ACTIVE subscription's endDate has passed", async () => {
    findUnique.mockResolvedValue({
      plan: "PRO",
      status: "ACTIVE",
      endDate: new Date(Date.now() - 86400000),
    });

    const result = await getGymSubscription("gym_1");
    expect(result.plan).toBe("FREE");
    expect(result.isTrial).toBe(true);
  });

  it("falls back to FREE when no subscription record exists", async () => {
    findUnique.mockResolvedValue(null);

    const result = await getGymSubscription("gym_1");
    expect(result.plan).toBe("FREE");
    expect(result.isTrial).toBe(true);
  });
});
