import { describe, expect, it } from "vitest";
import {
  buildGstr3bCsv,
  buildTallyPrimeXml,
  GYM_SAC_CODE,
  type AccountingPaymentRow,
} from "../src/lib/accounting/tally-export";

const sampleRows: AccountingPaymentRow[] = [
  {
    invoiceNumber: "INV-001",
    date: "2026-12-29",
    tallyDate: "20261229",
    memberName: "Aarav & Co <Test>",
    baseAmount: 1000,
    taxAmount: 180,
    totalAmount: 1180,
    method: "UPI",
    status: "PAID",
  },
  {
    invoiceNumber: "INV-002",
    date: "2026-12-29",
    tallyDate: "20261229",
    memberName: "=SUM(A1:A2)",
    baseAmount: 2000,
    taxAmount: 360,
    totalAmount: 2360,
    method: "CARD",
    status: "PAID",
    isInterstate: true,
  },
  {
    invoiceNumber: "INV-003",
    date: "2026-12-29",
    tallyDate: "20261229",
    memberName: "Pending User",
    baseAmount: 500,
    taxAmount: 0,
    totalAmount: 500,
    method: "CASH",
    status: "PENDING",
  },
];

describe("accounting TallyPrime & GSTR-3B exports", () => {
  it("escapes XML entities, splits CGST/SGST vs IGST, and excludes non-PAID rows", () => {
    const xml = buildTallyPrimeXml("Iron & Steel Gym", sampleRows);
    expect(xml).toContain("<SVCURRENTCOMPANY>Iron &amp; Steel Gym</SVCURRENTCOMPANY>");
    expect(xml).toContain("Aarav &amp; Co &lt;Test&gt;");
    expect(xml).toContain(`SAC ${GYM_SAC_CODE}`);
    expect(xml).toContain("<LEDGERNAME>Output CGST</LEDGERNAME>");
    expect(xml).toContain("<AMOUNT>90.00</AMOUNT>");
    expect(xml).toContain("<LEDGERNAME>Output SGST</LEDGERNAME>");
    expect(xml).toContain("<LEDGERNAME>Output IGST</LEDGERNAME>");
    expect(xml).toContain("<AMOUNT>360.00</AMOUNT>");
    expect(xml).not.toContain("Pending User");
  });

  it("builds GSTR-3B CSV with SAC 999723 and neutralizes spreadsheet formula injection", () => {
    const csv = buildGstr3bCsv(sampleRows);
    const lines = csv.split("\n");
    expect(lines[0]).toContain("SAC Code");
    expect(lines[1]).toContain(`"${GYM_SAC_CODE}"`);
    expect(lines[1]).toContain('"90.00"');
    expect(lines[2]).toContain("\"'=SUM(A1:A2)\"");
    expect(lines[2]).toContain('"360.00"');
  });
});
