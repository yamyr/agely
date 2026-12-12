import { matchesSessionPayment } from "../model/booking";
import type { Payment, Session } from "../model/types";
import type { HoldResult, PaymentRecord, SettleResult } from "../ports";
import type { Context } from "./context";

/** A successful retry can return a previously settled key. Check what the provider actually did. */
export function matchesReceipt(result: HoldResult | SettleResult, expected: PaymentRecord): boolean {
  if (result?.ok !== true) return false;
  const receipt = result.payment;
  return receipt?.key === expected.key && receipt.amountCents === expected.amountCents
    && receipt.state === expected.state && receipt.standIn === expected.standIn;
}

export async function sessionPayment(ctx: Context, session: Session): Promise<Payment | null> {
  const payment = await ctx.ports.store.get("payment", session.proposalId);
  return payment && matchesSessionPayment(session, payment) ? payment : null;
}
