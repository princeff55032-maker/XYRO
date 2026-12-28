/**
 * CA-ready Indian GST (SAC 999723 - Physical Well-being / Gym Services)
 * and TallyPrime XML voucher export helpers.
 */

export interface AccountingPaymentRow {
  invoiceNumber: string;
  date: string; // YYYY-MM-DD or display date
  tallyDate: string; // YYYYMMDD
  memberName: string;
  baseAmount: number;
  taxAmount: number;
  totalAmount: number;
  method: string;
  status: string;
  isInterstate?: boolean;
}

export const GYM_SAC_CODE = "999723";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  // Guard against spreadsheet formula injection (=, +, -, @)
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Generates a TallyPrime-compatible XML import envelope containing
 * Sales/Receipt vouchers split into Taxable Base + CGST/SGST (or IGST) under SAC 999723.
 */
export function buildTallyPrimeXml(
  gymName: string,
  rows: AccountingPaymentRow[]
): string {
  const paidRows = rows.filter((r) => r.status === "PAID");
  const company = escapeXml(gymName || "XYRO Gym");

  const vouchers = paidRows
    .map((r) => {
      const base = round2(r.baseAmount);
      const tax = round2(r.taxAmount);
      const total = round2(r.totalAmount);
      const cgst = r.isInterstate ? 0 : round2(tax / 2);
      const sgst = r.isInterstate ? 0 : round2(tax - cgst);
      const igst = r.isInterstate ? tax : 0;
      const debitLedger =
        r.method === "CASH"
          ? "Cash"
          : r.method === "UPI" || r.method === "ONLINE"
          ? "Bank / UPI Clearing"
          : "Bank Account";
      const party = escapeXml(r.memberName || "Walk-in Member");
      const inv = escapeXml(r.invoiceNumber);
      const narration = escapeXml(
        `Membership fee (${r.method}) · Invoice ${r.invoiceNumber} · SAC ${GYM_SAC_CODE}`
      );
      const vDate = /^\d{8}$/.test(r.tallyDate) ? r.tallyDate : "20260101";

      const taxEntries = r.isInterstate
        ? igst > 0
          ? `<ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output IGST</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${igst.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`
          : ""
        : tax > 0
        ? `<ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output CGST</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${cgst.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output SGST</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${sgst.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`
        : "";

      return `<TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER VCHTYPE="Sales" ACTION="Create">
          <DATE>${vDate}</DATE>
          <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
          <VOUCHERNUMBER>${inv}</VOUCHERNUMBER>
          <PARTYLEDGERNAME>${party}</PARTYLEDGERNAME>
          <NARRATION>${narration}</NARRATION>
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>${escapeXml(debitLedger)}</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <AMOUNT>-${total.toFixed(2)}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Membership Revenue (SAC ${GYM_SAC_CODE})</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${base.toFixed(2)}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
          ${taxEntries}
        </VOUCHER>
      </TALLYMESSAGE>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
${vouchers}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

/**
 * Generates a GSTR-3B / CA-ready CSV breakdown with SAC 999723 and tax splits.
 */
export function buildGstr3bCsv(rows: AccountingPaymentRow[]): string {
  const header = [
    "Invoice Number",
    "Date",
    "Member",
    "SAC Code",
    "Taxable Value (INR)",
    "CGST (INR)",
    "SGST (INR)",
    "IGST (INR)",
    "Invoice Total (INR)",
    "Payment Method",
    "Status",
  ].join(",");

  const lines = rows.map((r) => {
    const base = round2(r.baseAmount);
    const tax = round2(r.taxAmount);
    const cgst = r.isInterstate ? 0 : round2(tax / 2);
    const sgst = r.isInterstate ? 0 : round2(tax - cgst);
    const igst = r.isInterstate ? tax : 0;

    return [
      r.invoiceNumber,
      r.date,
      r.memberName,
      GYM_SAC_CODE,
      base.toFixed(2),
      cgst.toFixed(2),
      sgst.toFixed(2),
      igst.toFixed(2),
      round2(r.totalAmount).toFixed(2),
      r.method,
      r.status,
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  return [header, ...lines].join("\n");
}
