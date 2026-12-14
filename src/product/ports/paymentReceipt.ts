import type { PaymentRecord } from "./index";

/** Validate and copy a stored or remote receipt, discarding fields outside the public contract. */
export function paymentReceipt(value: unknown, key: string, standIn: boolean): PaymentRecord | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Partial<PaymentRecord>;
  const { amountCents, state } = record;
  if (record.key !== key || record.standIn !== standIn) return null;
  if (typeof amountCents !== "number" || !Number.isSafeInteger(amountCents) || amountCents < 1) return null;
  if (state !== "held" && state !== "released" && state !== "lifted") return null;
  return { key, amountCents, state, standIn };
}
