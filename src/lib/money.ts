import { toNumber, type MoneyLike } from "@/lib/utils";

/**
 * Money helpers. All results are rounded to paise, on the server, once.
 * The database stores money as DECIMAL(12,2).
 */

export type DiscountType = "PERCENTAGE" | "FIXED";

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Turn a plan price into a base amount, a discount and a total. */
export function applyDiscount(
  baseAmount: number,
  type?: DiscountType | string | null,
  value?: number | null
): { base: number; discount: number; total: number } {
  const base = roundMoney(Math.max(0, baseAmount));
  const raw = Math.max(0, Number(value) || 0);

  let discount = 0;
  if (type === "PERCENTAGE") {
    discount = (base * Math.min(100, raw)) / 100;
  } else if (type === "FIXED") {
    discount = Math.min(base, raw);
  }

  discount = roundMoney(discount);
  return { base, discount, total: roundMoney(Math.max(0, base - discount)) };
}

/** Split a GST amount into the two equal halves. */
export function splitGst(
  amount: number,
  gstPercent = 18
): { tax: number; cgst: number; sgst: number } {
  const tax = roundMoney((amount * gstPercent) / 100);
  const cgst = roundMoney(tax / 2);
  // Put the odd paisa in SGST so cgst + sgst always equals tax.
  const sgst = roundMoney(tax - cgst);
  return { tax, cgst, sgst };
}

/** Amount still due after a part refund. */
export function refundRemainder(total: number, refunded: number): number {
  return roundMoney(Math.max(0, total - refunded));
}

/** Sum money values that may be numbers, strings or Prisma Decimal values. */
export function sumMoney(values: MoneyLike[]): number {
  return roundMoney(values.reduce<number>((acc, value) => acc + toNumber(value), 0));
}
