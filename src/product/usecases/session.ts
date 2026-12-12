import { canSettleAt } from "../model/booking";
import { compareStartTimes } from "../model/times";
import type { Payment } from "../model/types";
import { type Result, ok, refuse } from "../model/types";
import { type SessionView, ownedSession, sessionView } from "./booking";
import { type AccessError, type Context, actingAccount } from "./context";
import { matchesReceipt, reconcileSettlement, saveSettlement } from "./payment";

/** Recover a completed decision first. The deadline only governs starting a new command. */
async function settle<E extends "already-started" | "not-finished">(
  ctx: Context, view: SessionView, target: "lifted" | "released", timingError: E,
): Promise<Result<SessionView, "not-confirmed" | E>> {
  const { session, payment, interval } = view;
  if (session.state !== "confirmed" || !interval) return refuse("not-confirmed");
  const checked = await reconcileSettlement(ctx, view);
  if (checked.ok && checked.value.payment.state !== "held") {
    return checked.value.payment.state === target ? checked : refuse("not-confirmed");
  }
  if (!checked.ok && checked.error === "changed") return refuse("not-confirmed");
  // A missing ledger cannot prove a prior decision. Keep the deadline message once it passes.
  const now = ctx.now().getTime();
  if (!Number.isFinite(now)) return refuse("not-confirmed");
  if (!canSettleAt(target, interval, now)) return refuse(timingError);
  if (!checked.ok) return refuse("not-confirmed");

  const { payments } = ctx.ports;
  const result = target === "lifted" ? await payments.lift(payment.id) : await payments.release(payment.id);
  if (!matchesReceipt(result, { key: payment.id, amountCents: payment.amountCents, state: target, standIn: payment.standIn })) {
    return refuse("not-confirmed");
  }
  const saved = await saveSettlement(ctx, view, target);
  return saved ? ok(saved) : refuse("not-confirmed");
}

/**
 * Explicit, by either person, before the session starts. The hold is lifted and the buyer is
 * not charged (FR-018). Afterwards the expert's time is free again.
 */
export async function cancelSession(ctx: Context, id: string): Promise<Result<SessionView, AccessError | "not-confirmed" | "already-started">> {
  const found = await ownedSession(ctx, id);
  return found.ok ? settle(ctx, found.value, "lifted", "already-started") : found;
}

/**
 * Explicit, by the expert, once the session has ended. The payment is released, and what the
 * expert is owed after Agely's fee is recorded (FR-018, FR-019). Saying it again changes nothing.
 */
export async function markSessionHeld(ctx: Context, id: string): Promise<Result<SessionView, AccessError | "not-confirmed" | "not-finished">> {
  const found = await ownedSession(ctx, id, "expert");
  if (!found.ok || found.value.session.state === "held") return found;
  return settle(ctx, found.value, "released", "not-finished");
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
