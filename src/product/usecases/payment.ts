import { feeCents } from "../model/money";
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

const paymentState: Record<Session["state"], Payment["state"]> = {
  confirmed: "held",
  held: "released",
  cancelled: "lifted",
};

/** Never apply a payment to a different session or report inconsistent amounts as earnings. */
export async function sessionPayment(ctx: Context, session: Session): Promise<Payment | null> {
  const payment = await ctx.ports.store.get("payment", session.proposalId);
  if (!payment || payment.id !== session.proposalId || payment.sessionId !== session.id) return null;
  if (!payment.state || payment.state !== paymentState[session.state] || typeof payment.standIn !== "boolean") return null;
  const amount = payment.amountCents;
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount !== session.totalCents) return null;
  if (payment.feeCents !== feeCents(amount) || payment.owedCents !== amount - payment.feeCents) return null;
  return payment;
}
