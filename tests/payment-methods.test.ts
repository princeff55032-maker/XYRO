import { describe, expect, it } from "vitest";
import { canStaffChangePaymentStatus, isManualPaymentMethod } from "@/lib/validations";

describe("manual payment methods", () => {
  it("accepts the four methods staff record by hand", () => {
    expect(isManualPaymentMethod("CASH")).toBe(true);
    expect(isManualPaymentMethod("UPI")).toBe(true);
    expect(isManualPaymentMethod("CARD")).toBe(true);
    expect(isManualPaymentMethod("BANK_TRANSFER")).toBe(true);
  });

  it("refuses provider-only methods", () => {
    expect(isManualPaymentMethod("ONLINE")).toBe(false);
    expect(isManualPaymentMethod("STRIPE")).toBe(false);
    expect(isManualPaymentMethod("CRYPTO")).toBe(false);
  });

  it("lets staff change the status of a manual payment", () => {
    expect(canStaffChangePaymentStatus("CASH", "PENDING", "PAID")).toBe(true);
    expect(canStaffChangePaymentStatus("UPI", "PAID", "REFUNDED")).toBe(true);
  });

  it("does not let staff close an online payment by hand", () => {
    expect(canStaffChangePaymentStatus("ONLINE", "PENDING", "PAID")).toBe(false);
    expect(canStaffChangePaymentStatus("ONLINE", "PENDING", "FAILED")).toBe(false);
  });

  it("allows an edit that keeps the online status the same", () => {
    expect(canStaffChangePaymentStatus("ONLINE", "PAID", "PAID")).toBe(true);
  });
});
