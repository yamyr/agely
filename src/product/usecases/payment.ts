import { canSettleAt, matchesProposal, matchesSessionPayment, verifiedInterval } from "../model/booking";
import { type Payment, type Result, type Session, ok, refuse } from "../model/types";
import type { HoldResult, PaymentRecord, SettleResult } from "../ports";
import { paymentReceipt } from "../ports/paymentReceipt";
import type { SessionView } from "./booking";
import type { Context } from "./context";

/** A successful retry can return a previously settled key. Check what the provider actually did. */
export function matchesReceipt(result: HoldResult | SettleResult, expected: PaymentRecord): boolean {
  if (result?.ok !== true) return false;
  const receipt = paymentReceipt(result.payment, expected.key, expected.standIn);
  return receipt?.amountCents === expected.amountCents && receipt.state === expected.state;
}

export async function sessionPayment(ctx: Context, session: Session): Promise<Payment | null> {
  const payment = await ctx.ports.store.get("payment", session.proposalId);
  return payment && matchesSessionPayment(session, payment) ? payment : null;
}

type Decision = "lifted" | "released";

/** Recheck the booking after a slow lookup or command. Never recreate a deleted row or undo a decision. */
export function saveSettlement(ctx: Context, view: SessionView, target: Decision): Promise<SessionView | null> {
  return ctx.ports.store.transaction(async (tx) => {
    const [current, payment, proposal] = await Promise.all([
      tx.get("session", view.session.id), tx.get("payment", view.payment.id), tx.get("proposal", view.session.proposalId),
    ]);
    if (!current || !payment || !proposal || !view.interval
      || current.id !== view.session.id || current.proposalId !== view.session.proposalId
      || current.buyerId !== view.session.buyerId || current.expertId !== view.session.expertId
      || payment.amountCents !== view.payment.amountCents || payment.standIn !== view.payment.standIn
      || !matchesSessionPayment(current, payment) || !matchesProposal(current, proposal)) return null;
    const interval = verifiedInterval(current, proposal);
    if (interval?.startMs !== view.interval.startMs || interval.endMs !== view.interval.endMs) return null;
    const state = target === "lifted" ? "cancelled" : "held";
    if (current.state !== "confirmed" && current.state !== state) return null;
    const session: Session = { ...current, state };
    const settled: Payment = { ...payment, state: target };
    if (current.state === "confirmed") {
      await tx.put("session", session);
      await tx.put("payment", settled);
    }
    return { ...view, session, payment: settled, phase: state };
  });
}

/** Only copy a completed decision. A late read can recover a lift but can never initiate one. */
export async function reconcileSettlement(ctx: Context, view: SessionView): Promise<Result<SessionView, "unavailable" | "changed">> {
  const { payments } = ctx.ports;
  const { payment, interval, session } = view;
  if (session.state !== "confirmed") return ok(view);
  if (!interval || payment.standIn !== !payments.status.connected) return refuse("unavailable");
  const record = await payments.readReceipt(payment.id).catch(() => null);
  const receipt = paymentReceipt(record, payment.id, payment.standIn);
  if (!receipt || receipt.amountCents !== payment.amountCents) return refuse("unavailable");
  if (receipt.state === "held") return ok(view);
  const now = ctx.now().getTime();
  if (!Number.isFinite(now) || (receipt.state === "released" && !canSettleAt("released", interval, now))) return refuse("unavailable");
  const saved = await saveSettlement(ctx, view, receipt.state);
  return saved ? ok(saved) : refuse("changed");
}
