import { describe, expect, it } from "vitest";
import { hasPermission, requirePermission } from "@/lib/permissions";

describe("hasPermission", () => {
  it("lets an owner manage every area", () => {
    expect(hasPermission("GYM_OWNER", "members.delete")).toBe(true);
    expect(hasPermission("GYM_OWNER", "settings.manage")).toBe(true);
    expect(hasPermission("GYM_OWNER", "payments.refund")).toBe(true);
  });

  it("keeps a receptionist out of settings and deletes", () => {
    expect(hasPermission("RECEPTIONIST", "analytics.view")).toBe(true);
    expect(hasPermission("RECEPTIONIST", "members.edit")).toBe(true);
    expect(hasPermission("RECEPTIONIST", "members.delete")).toBe(false);
    expect(hasPermission("RECEPTIONIST", "settings.manage")).toBe(false);
    expect(hasPermission("RECEPTIONIST", "payments.refund")).toBe(false);
  });

  it("gives a trainer no billing or settings access", () => {
    expect(hasPermission("TRAINER", "workouts.manage")).toBe(true);
    expect(hasPermission("TRAINER", "payments.view")).toBe(false);
    expect(hasPermission("TRAINER", "settings.manage")).toBe(false);
  });

  it("denies a customer and unknown or missing roles", () => {
    expect(hasPermission("CUSTOMER", "members.view")).toBe(false);
    expect(hasPermission("NOT_A_ROLE", "members.view")).toBe(false);
    expect(hasPermission(undefined, "members.view")).toBe(false);
  });
});

describe("requirePermission", () => {
  it("throws for a role without the permission", () => {
    const ctx = { user: { role: "CUSTOMER" } } as never;
    expect(() => requirePermission(ctx, "payments.view")).toThrow(/Forbidden/);
  });

  it("allows a role with the permission", () => {
    const ctx = { user: { role: "GYM_OWNER" } } as never;
    expect(() => requirePermission(ctx, "payments.view")).not.toThrow();
  });

  it("does not let one role borrow another role's access", () => {
    const trainer = { user: { role: "TRAINER" } } as never;
    expect(() => requirePermission(trainer, "members.delete")).toThrow(/Forbidden/);
    expect(() => requirePermission(trainer, "leads.manage")).toThrow(/Forbidden/);
  });
});
