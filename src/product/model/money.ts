import { formatMoney, type Locale } from "../../../site/i18n/core.js";
import { proposalTotal } from "../../demo/domain/proposal";

/**
 * Money for the product. Prices per 15 minutes stay whole dollars, as in the walkthrough; session
 * totals, the fee and what an expert is owed are integer cents (FR-020, research R9).
 */

/** Agely's fee as a percentage of the session price. Defined once. */
export const FEE_PERCENT = 10;

/** A price can fit in whole dollars while its session total no longer fits in cents. */
export function trySessionTotalCents(units: number, pricePerUnitDollars: number): number | null {
  const dollars = proposalTotal(units, pricePerUnitDollars);
  if (dollars === null) return null;
  const cents = dollars * 100;
  return Number.isSafeInteger(cents) ? cents : null;
}

export function sessionTotalCents(units: number, pricePerUnitDollars: number): number {
  const cents = trySessionTotalCents(units, pricePerUnitDollars);
  if (cents === null) throw new RangeError("The session total must be a positive, safe whole number of cents");
  return cents;
}

/** Round half up. The intermediate percentage product can exceed the safe integer range. */
export function feeCents(amountCents: number): number {
  if (!Number.isSafeInteger(amountCents) || amountCents < 1) throw new RangeError("The amount must be a positive, safe whole number of cents");
  return Number((BigInt(amountCents) * BigInt(FEE_PERCENT) + 50n) / 100n);
}

export function owedCents(amountCents: number): number {
  return amountCents - feeCents(amountCents);
}

/** "$150", "$58.50", "$1,234.56". */
export function formatCents(cents: number, locale: Locale = "en"): string {
  if (cents % 100 === 0) return formatMoney(cents / 100, locale);
  if (!Number.isSafeInteger(cents)) return formatMoney(cents / 100, locale, 2);
  // Give Intl the exact decimal string. Dividing large cent amounts by 100 can lose a cent.
  const digits = String(Math.abs(cents)).padStart(3, "0");
  const amount = `${cents < 0 ? "-" : ""}${digits.slice(0, -2)}.${digits.slice(-2)}`;
  return formatMoney(amount, locale, 2);
}
