import { canSettleAt } from "../model/booking";
import { compareStartTimes } from "../model/times";
import type { Payment, Session } from "../model/types";
import { type Result, ok, refuse } from "../model/types";
import { type SessionView, mySession, sessionView } from "./booking";
import { type AccessError, type Context, actingAccount } from "./context";
import { matchesReceipt } from "./payment";

/** Persist the verified decision together. A retry can reuse the provider receipt after a failed save. */
async function settle(ctx: Context, view: SessionView, state: "cancelled" | "held"): Promise<Result<SessionView, "not-confirmed">> {
  const { payments, store } = ctx.ports;
  const { payment } = view;
  const usingStandIn = !payments.status.connected;
  if (payment.standIn !== usingStandIn) return refuse("not-confirmed");
  const target = state === "cancelled" ? "lifted" : "released";
  const result = target === "lifted" ? await payments.lift(payment.id) : await payments.release(payment.id);
  if (!matchesReceipt(result, { key: payment.id, amountCents: payment.amountCents, state: target, standIn: payment.standIn })) {
    return refuse("not-confirmed");
  }
  const session: Session = { ...view.session, state };
  const settled: Payment = { ...payment, state: target };
  await store.transaction(async (tx) => {
    await tx.put("session", session);
    await tx.put("payment", settled);
  });
  return ok({ ...view, session, payment: settled, phase: state });
}

/**
 * Explicit, by either person, before the session starts. The hold is lifted and the buyer is
 * not charged (FR-018). Afterwards the expert's time is free again.
 */
export async function cancelSession(ctx: Context, id: string): Promise<Result<SessionView, AccessError | "not-confirmed" | "already-started">> {
  const found = await mySession(ctx, id);
  if (!found.ok) return found;
  const { session, interval } = found.value;
  if (session.state !== "confirmed" || !interval) return refuse("not-confirmed");
  const now = ctx.now().getTime();
  if (!Number.isFinite(now)) return refuse("not-confirmed");
  if (!canSettleAt("lifted", interval, now)) return refuse("already-started");
  return settle(ctx, found.value, "cancelled");
}

/**
 * Explicit, by the expert, once the session has ended. The payment is released, and what the
 * expert is owed after Agely's fee is recorded (FR-018, FR-019). Saying it again changes nothing.
 */
export async function markSessionHeld(ctx: Context, id: string): Promise<Result<SessionView, AccessError | "not-confirmed" | "not-finished">> {
  const found = await mySession(ctx, id, "expert");
  if (!found.ok) return found;
  const { session, interval } = found.value;
  if (session.state === "held") return found;
  if (session.state !== "confirmed" || !interval) return refuse("not-confirmed");
  const now = ctx.now().getTime();
  if (!Number.isFinite(now)) return refuse("not-confirmed");
  if (!canSettleAt("released", interval, now)) return refuse("not-finished");
  return settle(ctx, found.value, "held");
}

export interface Earnings {
  /** Sessions the expert marked as held, newest first. */
  readonly released: readonly SessionView[];
  /** What buyers paid for those sessions. */
  readonly paidCents: number;
  readonly feeCents: number;
  /** What the expert is owed. This version records it; payouts are made by hand (FR-019). */
  readonly owedCents: number;
  /** Held for confirmed sessions that have not been marked as held. */
  readonly pendingCents: number;
}

/** The acting person's earnings as an expert. A buyer has none. */
export async function myEarnings(ctx: Context): Promise<Result<Earnings, "not-signed-in">> {
  const acting = await actingAccount(ctx);
  if (!acting.ok) return acting;
  const released: SessionView[] = [];
  let pendingCents = 0;
  for (const session of await ctx.ports.store.list("session", { expertId: acting.value.id })) {
    const view = await sessionView(ctx, session);
    if (view === null) continue;
    if (view.payment.state === "released") released.push(view);
    else if (view.payment.state === "held") pendingCents += view.payment.amountCents;
  }
  released.sort((a, b) => compareStartTimes(a.interval?.startMs ?? null, b.interval?.startMs ?? null, "latest"));
  const sum = (pick: (p: Payment) => number): number => released.reduce((n, v) => n + pick(v.payment), 0);
  return ok({ released, paidCents: sum((p) => p.amountCents), feeCents: sum((p) => p.feeCents), owedCents: sum((p) => p.owedCents), pendingCents });
}
