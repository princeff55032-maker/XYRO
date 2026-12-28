import { describe, expect, it } from "vitest";
import { invoiceNumberFor } from "@/lib/utils";

describe("invoiceNumberFor", () => {
  it("gives two payments different invoice numbers even with a shared suffix", () => {
    const a = invoiceNumberFor("cm3abc0000xyzdef123456");
    const b = invoiceNumberFor("cm3abc0000xyzdif123456");
    expect(a).not.toBe(b);
  });

  it("uses the full payment id, not the last six characters", () => {
    const id = "clx9f0aa10000qwer789456";
    const number = invoiceNumberFor(id);
    expect(number).toBe(`INV-${id.toUpperCase()}`);
    expect(number.length).toBe(id.length + 4);
  });

  it("strips characters that are not letters or digits and is stable", () => {
    expect(invoiceNumberFor("abc-def_ghi")).toBe("INV-ABCDEFGHI");
    expect(invoiceNumberFor("abc-def_ghi")).toBe(invoiceNumberFor("abcdefghi"));
  });

  it("keeps the INV- prefix even when input has no alphanumeric characters", () => {
    expect(invoiceNumberFor("---")).toBe("INV-");
  });
});
