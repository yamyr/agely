import { recordedInterval, sessionInterval, validSessionLength, type SessionInterval } from "./interval";
import { feeCents, trySessionTotalCents } from "./money";
import type { Payment, Proposal, Session } from "./types";

export function storedTotalCents(proposal: Proposal): number | null {
  return validSessionLength(proposal.units) ? trySessionTotalCents(proposal.units, proposal.pricePerUnit) : null;
}

/** A decision can change the state of a sent offer, never its terms. */
export function sameProposalTerms(a: Proposal, b: Proposal): boolean {
  return a.id === b.id && a.briefId === b.briefId && a.buyerId === b.buyerId && a.expertId === b.expertId
    && a.units === b.units && a.pricePerUnit === b.pricePerUnit && a.startsAt === b.startsAt;
}

export function matchesProposal(session: Session, proposal: Proposal): boolean {
  const amount = storedTotalCents(proposal);
  return amount !== null && proposal.state === "accepted" && proposal.id === session.proposalId
    && proposal.buyerId === session.buyerId && proposal.expertId === session.expertId
    && amount === session.totalCents;
}

export const overlaps = (a: SessionInterval, b: SessionInterval): boolean => a.startMs < b.endMs && b.startMs < a.endMs;

/** When the agreement and the recorded booking disagree, protect both candidate slots. */
export function sessionConflict(session: Session, proposal: Proposal | undefined, requested: SessionInterval) {
  const recorded = recordedInterval(session.startsAt, session.endsAt);
  const agreed = proposal && matchesProposal(session, proposal) ? sessionInterval(proposal.startsAt, proposal.units) : null;
  if (!recorded && !agreed) return "calendar-unverified";
  if ((recorded && overlaps(recorded, requested)) || (agreed && overlaps(agreed, requested))) return "time-taken";
  return null;
}

export function verifiedInterval(session: Session, proposal: Proposal): SessionInterval | null {
  const booked = recordedInterval(session.startsAt, session.endsAt);
  const agreed = sessionInterval(proposal.startsAt, proposal.units);
  return booked && agreed && booked.startMs === agreed.startMs && booked.endMs === agreed.endMs ? booked : null;
}

const paymentState: Record<Session["state"], Payment["state"]> = {
  confirmed: "held",
  held: "released",
  cancelled: "lifted",
};

/** Keep a receipt tied to the same booking at every stage, including after a retry. */
export function matchesSessionPayment(session: Session, payment: Payment): boolean {
  if (!session.id || payment.id !== session.proposalId || payment.sessionId !== session.id) return false;
  if (typeof session.state !== "string" || !payment.state || payment.state !== paymentState[session.state] || typeof payment.standIn !== "boolean") return false;
  const amount = payment.amountCents;
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount !== session.totalCents) return false;
  return payment.feeCents === feeCents(amount) && payment.owedCents === amount - payment.feeCents;
}

/** A session in progress permits neither operation. */
export function canSettleAt(target: "lifted" | "released", interval: SessionInterval, nowMs: number): boolean {
  return Number.isFinite(nowMs) && (target === "lifted" ? nowMs < interval.startMs : nowMs >= interval.endMs);
}
