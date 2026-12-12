import { describe, expect, it } from "vitest";
import { applyDiscount, refundRemainder, roundMoney, splitGst, sumMoney } from "@/lib/money";
import { invoiceNumberFor } from "@/lib/utils";

describe("money", () => {
  it("rounds to two places", () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundMoney(2499.005)).toBe(2499.01);
    expect(roundMoney(Number.NaN)).toBe(0);
  });

  it("applies a percentage discount", () => {
    expect(applyDiscount(2499, "PERCENTAGE", 10)).toEqual({
      base: 2499,
      discount: 249.9,
      total: 2249.1,
    });
  });

  it("never discounts more than the base", () => {
    expect(applyDiscount(500, "FIXED", 900)).toEqual({ base: 500, discount: 500, total: 0 });
    expect(applyDiscount(500, "PERCENTAGE", 150)).toEqual({
      base: 500,
      discount: 500,
      total: 0,
    });
  });

  it("splits 18% GST into two equal halves without losing a paisa", () => {
    const split = splitGst(1000, 18);
    expect(split.tax).toBe(180);
    expect(split.cgst).toBe(90);
    expect(split.sgst).toBe(90);
    expect(roundMoney(split.cgst + split.sgst)).toBe(split.tax);

    const odd = splitGst(999.99, 18);
    expect(roundMoney(odd.cgst + odd.sgst)).toBe(odd.tax);
  });

  it("keeps a part refund honest", () => {
    expect(refundRemainder(2499, 999.5)).toBe(1499.5);
    expect(refundRemainder(100, 150)).toBe(0);
  });

  it("sums decimal strings without float drift", () => {
    expect(sumMoney(["0.1", "0.2", 0.3])).toBe(0.6);
    expect(sumMoney([1499, 2499, 3499])).toBe(7497);
  });

  it("builds a unique, stable invoice number per payment", () => {
    const first = invoiceNumberFor("pay_abc123");
    expect(first).toBe("INV-PAYABC123");
    expect(invoiceNumberFor("pay_abc123")).toBe(first);
    expect(invoiceNumberFor("pay_xyz789")).not.toBe(first);
  });
});
