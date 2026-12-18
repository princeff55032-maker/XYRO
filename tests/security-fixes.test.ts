import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  default: {},
}));

import { verifyCronRequest } from "@/lib/cron-auth";
import { getPortalRoleMismatchError } from "@/lib/auth-lookup";

describe("verifyCronRequest", () => {
  it("accepts matching Bearer or x-cron-secret headers", () => {
    const bearerReq = new Request("https://example.com/api/cron/reminders", {
      headers: { authorization: "Bearer super-secret-token" },
    });
    const customReq = new Request("https://example.com/api/cron/reminders", {
      headers: { "x-cron-secret": "super-secret-token" },
    });

    expect(verifyCronRequest(bearerReq, "super-secret-token")).toBe(true);
    expect(verifyCronRequest(customReq, "super-secret-token")).toBe(true);
  });

  it("rejects missing, empty, or mismatched secrets", () => {
    const missingReq = new Request("https://example.com/api/cron/reminders");
    const wrongReq = new Request("https://example.com/api/cron/reminders", {
      headers: { authorization: "Bearer wrong-secret" },
    });

    expect(verifyCronRequest(missingReq, "super-secret-token")).toBe(false);
    expect(verifyCronRequest(wrongReq, "super-secret-token")).toBe(false);
    expect(verifyCronRequest(wrongReq, "")).toBe(false);
  });
});

describe("getPortalRoleMismatchError", () => {
  it("enforces GYM, TRAINER, and MEMBER portal boundaries", () => {
    expect(getPortalRoleMismatchError("GYM_OWNER", "GYM")).toBeNull();
    expect(getPortalRoleMismatchError("CUSTOMER", "GYM")).toContain("Gym Member");
    expect(getPortalRoleMismatchError("TRAINER", "GYM")).toContain("Trainer");
    expect(getPortalRoleMismatchError("TRAINER", "TRAINER")).toBeNull();
    expect(getPortalRoleMismatchError("CUSTOMER", "TRAINER")).toContain("not a Trainer");
    expect(getPortalRoleMismatchError("CUSTOMER", "MEMBER")).toBeNull();
    expect(getPortalRoleMismatchError("GYM_OWNER", "MEMBER")).toContain("Gym Admin");
    expect(getPortalRoleMismatchError("SUPER_ADMIN", "MEMBER")).toBeNull();
  });
});
