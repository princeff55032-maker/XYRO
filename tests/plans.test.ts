import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ default: {} }));

import { PLAN_CONFIGS, SELLABLE_PLANS } from "@/lib/subscriptions";

describe("subscription plans", () => {
  it("sells only FREE, STARTER and PRO", () => {
    expect([...SELLABLE_PLANS].sort()).toEqual(["FREE", "PRO", "STARTER"]);
    for (const plan of SELLABLE_PLANS) {
      expect(PLAN_CONFIGS[plan]).toBeDefined();
    }
  });

  it("keeps BUSINESS only as a legacy tier", () => {
    expect(SELLABLE_PLANS).not.toContain("BUSINESS");
    expect(PLAN_CONFIGS.BUSINESS).toBeDefined();
  });

  it("no longer lists WhatsApp automations", () => {
    for (const config of Object.values(PLAN_CONFIGS)) {
      expect(Object.keys(config.features)).not.toContain("whatsapp_automations");
    }
  });
});
