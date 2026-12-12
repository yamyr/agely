import { sessionInterval } from "../../src/product/model/interval";
import { trySessionTotalCents } from "../../src/product/model/money";
import type { HoldResult, SettleResult } from "../../src/product/ports";
import type { WorkerEnv } from "./env";
import { getEntity } from "./store";
import { holdPayment, settlePayment } from "./stripe";

async function paymentTerms(env: WorkerEnv, actorId: string, key: unknown) {
  if (typeof key !== "string" || !key.trim()) return null;
  const result = await getEntity(env, "proposal", key, actorId, true);
  if (result.status !== 200 || !result.entity) return null;
  const proposal = result.entity;
  if (proposal.id !== key || typeof proposal.buyerId !== "string" || !proposal.buyerId.trim()
    || proposal.buyerId === proposal.expertId) return null;
  const amountCents = trySessionTotalCents(proposal.units, proposal.pricePerUnit);
  const interval = sessionInterval(proposal.startsAt, proposal.units);
  return amountCents && interval ? { proposal, amountCents, interval } : null;
}

export async function holdForProposal(env: WorkerEnv, actorId: string, key: unknown, requested: unknown): Promise<HoldResult> {
  if (typeof requested !== "number" || !Number.isSafeInteger(requested) || requested < 1) {
    return { ok: false, error: "invalid-amount" };
  }
  const terms = await paymentTerms(env, actorId, key);
  if (!terms || terms.proposal.expertId !== actorId) return { ok: false, error: "unavailable" };
  const { proposal, amountCents, interval } = terms;
  if (amountCents !== requested) return { ok: false, error: "amount-mismatch" };
  const newHold = proposal.state === "waiting" && interval.startMs > (env.now?.() ?? Date.now());
  if (!newHold && proposal.state !== "accepted") return { ok: false, error: "unavailable" };
  // The expert accepts the booking. Only the buyer's saved method can fund it.
  return holdPayment(env, proposal.id, amountCents, proposal.buyerId, newHold);
}

export async function settleForProposal(
  env: WorkerEnv, actorId: string, key: unknown, target: "released" | "lifted",
): Promise<SettleResult> {
  const terms = await paymentTerms(env, actorId, key);
  if (!terms || (target === "released" && terms.proposal.expertId !== actorId)) {
    return { ok: false, error: "not-held" };
  }
  const { proposal, amountCents } = terms;
  return settlePayment(env, proposal.id, target, { buyerId: proposal.buyerId, amountCents });
}
