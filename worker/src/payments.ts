import { canSettleAt, matchesProposal, matchesSessionPayment, storedTotalCents, verifiedInterval } from "../../src/product/model/booking";
import { sessionInterval } from "../../src/product/model/interval";
import type { Proposal } from "../../src/product/model/types";
import type { HoldResult, PaymentRecord, SettleResult } from "../../src/product/ports";
import type { WorkerEnv } from "./env";
import { getEntity, getSettlementBooking } from "./store";
import { holdPayment, readStoredReceipt, settlePayment } from "./stripe";

function hasPaymentParties(proposal: Proposal): boolean {
  return typeof proposal.buyerId === "string" && proposal.buyerId.trim().length > 0
    && typeof proposal.expertId === "string" && proposal.expertId.trim().length > 0
    && proposal.buyerId !== proposal.expertId;
}

async function holdTerms(env: WorkerEnv, actorId: string, key: unknown) {
  if (typeof key !== "string" || !key.trim()) return null;
  const result = await getEntity(env, "proposal", key, actorId, true);
  if (result.status !== 200 || !result.entity) return null;
  const proposal = result.entity;
  if (proposal.id !== key || !hasPaymentParties(proposal)) return null;
  const amountCents = storedTotalCents(proposal);
  const interval = sessionInterval(proposal.startsAt, proposal.units);
  return amountCents && interval ? { proposal, amountCents, interval } : null;
}

export async function holdForProposal(env: WorkerEnv, actorId: string, key: unknown, requested: unknown): Promise<HoldResult> {
  if (typeof requested !== "number" || !Number.isSafeInteger(requested) || requested < 1) {
    return { ok: false, error: "invalid-amount" };
  }
  const terms = await holdTerms(env, actorId, key);
  if (!terms || terms.proposal.expertId !== actorId) return { ok: false, error: "unavailable" };
  const { proposal, amountCents, interval } = terms;
  if (amountCents !== requested) return { ok: false, error: "amount-mismatch" };
  const newHold = proposal.state === "waiting" && interval.startMs > (env.now?.() ?? Date.now());
  if (!newHold && proposal.state !== "accepted") return { ok: false, error: "unavailable" };
  // The expert accepts the booking. Only the buyer's saved method can fund it.
  return holdPayment(env, proposal.id, amountCents, proposal.buyerId, newHold);
}

async function settlementTerms(env: WorkerEnv, actorId: string, key: unknown) {
  if (typeof key !== "string" || !key.trim()) return null;
  const booking = await getSettlementBooking(env, key, actorId);
  if (!booking) return null;
  const { proposal, session, payment } = booking;
  if (!hasPaymentParties(proposal) || !matchesProposal(session, proposal)) return null;
  if (!matchesSessionPayment(session, payment) || payment.standIn) return null;
  const interval = verifiedInterval(session, proposal);
  return interval ? { proposal, session, payment, interval } : null;
}

export async function receiptForProposal(env: WorkerEnv, actorId: string, key: unknown): Promise<PaymentRecord | null> {
  const terms = await settlementTerms(env, actorId, key);
  if (!terms) return null;
  const { proposal, payment } = terms;
  const receipt = await readStoredReceipt(env, proposal.id, payment.amountCents, proposal.buyerId);
  // The ledger can be ahead of an interrupted booking save, but cannot undo a saved decision.
  if (!receipt.ok || (payment.state !== "held" && payment.state !== receipt.payment.state)) return null;
  return receipt.payment;
}

export async function settleForProposal(
  env: WorkerEnv, actorId: string, key: unknown, target: "released" | "lifted",
): Promise<SettleResult> {
  const refused = { ok: false, error: "not-held" } as const;
  const terms = await settlementTerms(env, actorId, key);
  if (!terms) return refused;
  const { proposal, session, payment, interval } = terms;
  if (target === "released" && proposal.expertId !== actorId) return refused;
  if (payment.state !== "held" && payment.state !== target) return refused;

  // A matching terminal receipt may be replayed even if the client lost the save or the deadline passed.
  return settlePayment(env, proposal.id, target, {
    buyerId: proposal.buyerId,
    amountCents: payment.amountCents,
    canStart: () => session.state === "confirmed" && canSettleAt(target, interval, env.now?.() ?? Date.now()),
  });
}
