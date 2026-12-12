import { contains, overlap } from "../../demo/domain/price";
import type { PriceRange } from "../../demo/domain/types";
import { matchesProposal, matchesSessionPayment, overlaps, sameProposalTerms, sessionConflict, storedTotalCents, verifiedInterval } from "../model/booking";
import { verifiedMeetingUrl } from "../model/meeting";
import { feeCents, owedCents, trySessionTotalCents } from "../model/money";
import { type SessionInterval, compareStartTimes, sessionInterval, validSessionLength } from "../model/times";
import type { Account, Payment, Proposal, Session } from "../model/types";
import { type Result, ok, refuse } from "../model/types";
import type { StorePort } from "../ports";
import { setName } from "./account";
import { myBrief } from "./brief";
import { type AccessError, type Context, actingAccount, owned } from "./context";
import { isMatchable, myMatch, selectedCandidate } from "./match";
import { matchesReceipt, reconcileSettlement, sessionPayment } from "./payment";

// One marketplace runtime shares one StorePort. This queue protects booking reads and writes
// within that runtime; real adapters must enforce these invariants across clients themselves.
const bookingQueues = new WeakMap<StorePort, Promise<void>>();

function bookingOperation<T, E extends string>(ctx: Context, work: (actorContext: Context) => Promise<Result<T, E>>): Promise<Result<T, E | "not-signed-in">> {
  // Observe auth failures immediately, even while a preceding booking is awaiting a service.
  const actor = ctx.ports.auth.current().then(
    (accountId) => ({ ok: true as const, accountId }),
    (error: unknown) => ({ ok: false as const, error }),
  );
  const previous = bookingQueues.get(ctx.ports.store) ?? Promise.resolve();
  const result = previous.then(async () => {
    const captured = await actor;
    if (!captured.ok) throw captured.error;
    const { accountId } = captured;
    if (accountId === null || await ctx.ports.auth.current() !== accountId) return refuse("not-signed-in");
    // Once started, an explicit decision completes for its validated actor, even if sign-in
    // changes during a service call. In particular, setName must not rename the next buyer.
    const actorContext: Context = { ...ctx, ports: { ...ctx.ports, auth: { ...ctx.ports.auth, current: async () => accountId } } };
    return work(actorContext);
  });
  // A service rejection reaches its caller, but cannot poison later decisions or retries.
  bookingQueues.set(ctx.ports.store, result.then(() => undefined, () => undefined));
  return result;
}

export interface ProposalInput {
  readonly units: number;
  /** Whole dollars per 15 minutes. */
  readonly pricePerUnit: number;
  readonly startsAt: string;
  /** What the expert will see the buyer called (R13). */
  readonly buyerName: string;
}

export interface ProposalView {
  readonly proposal: Proposal;
  readonly buyerName: string | null;
  readonly expertName: string | null;
  readonly problem: string;
  /** A saved proposal with invalid terms can still be withdrawn or declined. */
  readonly totalCents: number | null;
  /** Only display the proposed time if the whole session fits on the calendar. */
  readonly startMs: number | null;
  /** The session, once the proposal has been accepted. */
  readonly sessionId: string | null;
}

export interface SessionView {
  readonly session: Session;
  readonly payment: Payment;
  readonly buyerName: string | null;
  readonly expertName: string | null;
  readonly problem: string;
  readonly units: number;
  readonly pricePerUnit: number;
  /** Null when the confirmed times cannot be verified against the accepted proposal. */
  readonly interval: SessionInterval | null;
  /** A missing room must not hide the receipt or prevent cancellation. */
  readonly meetingUrl: string | null;
  /** Where the session stands now. "awaiting" is a confirmed session whose end has passed. */
  readonly phase: "upcoming" | "awaiting" | "unverified" | "held" | "cancelled";
}

/** An unreadable clock cannot establish that a session is still in the future. */
const hasTimeToBook = (ctx: Context, interval: SessionInterval): boolean => ctx.now().getTime() < interval.startMs;

/** Protect both candidate slots when saved times disagree. A single list avoids a request per session. */
async function calendarConflict(store: StorePort, expertId: string, requested: SessionInterval): Promise<"time-taken" | "calendar-unverified" | null> {
  const booked = await store.list("session", { expertId, state: "confirmed" });
  if (booked.length === 0) return null;
  const accepted = await store.list("proposal", { expertId, state: "accepted" });
  const byId = new Map(accepted.map((proposal) => [proposal.id, proposal]));
  for (const session of booked) {
    const conflict = sessionConflict(session, byId.get(session.proposalId), requested);
    if (conflict) return conflict;
  }
  return null;
}

/** The price range the two share right now, or null when they no longer meet. */
async function sharedRange(ctx: Context, expertId: string, budget: PriceRange): Promise<PriceRange | null> {
  const profile = await ctx.ports.store.get("profile", expertId);
  return profile === null || !isMatchable(profile) || profile.priceRange === null ? null : overlap(profile.priceRange, budget);
}

type SendError = AccessError | "empty-name" | "no-match" | "stale-match" | "already-proposed" | "invalid-length" | "price-outside-range" | "time-in-past";

/** Explicit: the buyer proposes; nothing is booked, charged or held (FR-013, FR-014). */
export function sendProposal(ctx: Context, briefId: string, input: ProposalInput): Promise<Result<Proposal, SendError>> {
  return bookingOperation(ctx, (actorContext) => send(actorContext, briefId, input));
}

async function send(ctx: Context, briefId: string, input: ProposalInput): Promise<Result<Proposal, SendError>> {
  const found = await myBrief(ctx, briefId);
  if (!found.ok) return found;
  const brief = found.value;
  const view = await myMatch(ctx, briefId);
  if (!view.ok) return view;
  const chosen = view.value === null ? null : selectedCandidate(view.value.match);
  if (chosen === null) return refuse("no-match");
  if (view.value?.stale) return refuse("stale-match");
  const expertId = chosen.expert.id;

  if (input.buyerName.trim() === "") return refuse("empty-name");
  if (!validSessionLength(input.units)) return refuse("invalid-length");
  const shared = await sharedRange(ctx, expertId, brief.budget);
  if (shared === null) return refuse("stale-match");
  if (trySessionTotalCents(input.units, input.pricePerUnit) === null || !contains(shared, input.pricePerUnit)) return refuse("price-outside-range");
  const interval = sessionInterval(input.startsAt, input.units);
  if (interval === null) return refuse("time-in-past");
  const open = await ctx.ports.store.list("proposal", { briefId });
  if (!hasTimeToBook(ctx, interval)) return refuse("time-in-past");
  if (open.some((p) => p.state === "waiting" || p.state === "accepted")) return refuse("already-proposed");

  await setName(ctx, input.buyerName);
  // Saving the name can take a round trip. The proposed time must still be in the future.
  if (!hasTimeToBook(ctx, interval)) return refuse("time-in-past");
  const proposal: Proposal = { id: ctx.newId(), briefId, buyerId: brief.buyerId, expertId, units: input.units, pricePerUnit: input.pricePerUnit, startsAt: new Date(interval.startMs).toISOString(), state: "waiting" };
  await ctx.ports.store.put("proposal", proposal);
  return ok(proposal);
}

async function proposalFor(ctx: Context, id: string, who: (p: Proposal) => readonly string[]): Promise<Result<{ proposal: Proposal; account: Account }, AccessError>> {
  const acting = await actingAccount(ctx);
  if (!acting.ok) return acting;
  const mine = owned(await ctx.ports.store.get("proposal", id), acting.value, who);
  return mine.ok ? ok({ proposal: mine.value, account: acting.value }) : mine;
}

async function settle(ctx: Context, id: string, who: (p: Proposal) => readonly string[], to: "withdrawn" | "declined"): Promise<Result<Proposal, AccessError | "not-waiting">> {
  const found = await proposalFor(ctx, id, who);
  if (!found.ok) return found;
  if (found.value.proposal.state !== "waiting") return refuse("not-waiting");
  const { proposal } = found.value;
  try {
    await ctx.ports.store.transaction((tx) => tx.decideProposal(proposal, to));
    return ok({ ...proposal, state: to });
  } catch (error) {
    if (error instanceof Error && error.message === "not-waiting") return refuse("not-waiting");
    throw error;
  }
}

/** Explicit, by the buyer. */
export const withdrawProposal = (ctx: Context, id: string): Promise<Result<Proposal, AccessError | "not-waiting">> => bookingOperation(ctx, (actorContext) => settle(actorContext, id, (p) => [p.buyerId], "withdrawn"));

/** Explicit, by the expert the proposal was sent to. Nothing is held (FR-014). */
export const declineProposal = (ctx: Context, id: string): Promise<Result<Proposal, AccessError | "not-waiting">> => bookingOperation(ctx, (actorContext) => settle(actorContext, id, (p) => [p.expertId], "declined"));

type AcceptError = AccessError | "not-waiting" | "price-outside-range" | "time-in-past" | "time-taken" | "calendar-unverified" | "meeting-unavailable" | "payment-failed" | "payment-unverified";

type Acceptance = Result<{ session: Session; payment: Payment }, AcceptError>;

// Only a waiting proposal can initiate a hold. A damaged booking needs reconciliation.
async function savedAcceptance(ctx: Context, proposal: Proposal): Promise<Acceptance> {
  const { store } = ctx.ports;
  const sessions = await store.list("session", { proposalId: proposal.id });
  if (sessions.length !== 1) return refuse("payment-unverified");
  let [session] = sessions;
  if (!matchesProposal(session, proposal)) return refuse("payment-unverified");
  if (!verifiedInterval(session, proposal)) return refuse("calendar-unverified");
  const payment = await store.get("payment", proposal.id);
  if (!payment || payment.sessionId !== session.id) return refuse("payment-unverified");
  // A cancellation or release can commit between these two reads. Only follow
  // the same booking, and require the stored session to confirm the change.
  if (session.state === "confirmed" && (payment.state === "lifted" || payment.state === "released")) {
    const current = await store.list("session", { proposalId: proposal.id });
    if (current.length !== 1 || current[0].id !== session.id || !matchesProposal(current[0], proposal)) return refuse("payment-unverified");
    if (!verifiedInterval(current[0], proposal)) return refuse("calendar-unverified");
    session = current[0];
  }
  return matchesSessionPayment(session, payment) ? ok({ session, payment }) : refuse("payment-unverified");
}

/** Only a still-waiting, unchanged offer can proceed after a service call. */
async function competingDecision(ctx: Context, offer: Proposal): Promise<Acceptance | null> {
  const current = await ctx.ports.store.get("proposal", offer.id);
  if (!current || !sameProposalTerms(current, offer)) return refuse("not-waiting");
  if (current.state === "accepted") return savedAcceptance(ctx, current);
  return current.state === "waiting" ? null : refuse("not-waiting");
}

/**
 * Explicit, by the expert the proposal was sent to. Prepare the room before requesting a
 * hold. Only a verified hold can confirm the session (FR-015). The proposal keys both
 * operations so a retry can reuse the room and payment (FR-016).
 */
export function acceptProposal(ctx: Context, id: string): Promise<Acceptance> {
  return bookingOperation(ctx, (actorContext) => accept(actorContext, id));
}

async function accept(ctx: Context, id: string): Promise<Acceptance> {
  const found = await proposalFor(ctx, id, (p) => [p.expertId]);
  if (!found.ok) return found;
  const { proposal } = found.value;
  if (proposal.id !== id) return refuse("not-yours");
  if (proposal.state === "accepted") return savedAcceptance(ctx, proposal);
  if (proposal.state !== "waiting") return refuse("not-waiting");

  // Another device can finish while we read the calendar or wait for a service.
  // Even our own commit may have succeeded before its reply was lost. Check the
  // original offer once on failure, without repeating or reversing a hold.
  let result: Acceptance;
  try {
    result = await acceptWaiting(ctx, proposal);
  } catch (error) {
    const decision = await competingDecision(ctx, proposal).catch(() => null);
    if (decision) return decision;
    throw error;
  }
  return result.ok ? result : await competingDecision(ctx, proposal) ?? result;
}

async function acceptWaiting(ctx: Context, proposal: Proposal): Promise<Acceptance> {
  const { id } = proposal;
  const { store } = ctx.ports;
  const brief = await store.get("brief", proposal.briefId);
  const shared = brief === null ? null : await sharedRange(ctx, proposal.expertId, brief.budget);
  const totalCents = storedTotalCents(proposal);
  if (totalCents === null || shared === null || !contains(shared, proposal.pricePerUnit)) return refuse("price-outside-range");
  const interval = sessionInterval(proposal.startsAt, proposal.units);
  if (interval === null) return refuse("time-in-past");
  const conflict = await calendarConflict(store, proposal.expertId, interval);
  if (!hasTimeToBook(ctx, interval)) return refuse("time-in-past");
  if (conflict) return refuse(conflict);

  const startsAt = new Date(interval.startMs).toISOString();
  const endsAt = new Date(interval.endMs).toISOString();
  // Use a stable room key across interruptions. Keep the session's storage ID
  // independent so concurrent attempts cannot replace another confirmed booking.
  const { meetings } = ctx.ports;
  const meeting = await meetings.createLink(`proposal:${id}`, startsAt, endsAt);
  if (!verifiedMeetingUrl(meeting, meetings.status.connected)) return refuse("meeting-unavailable");

  const decision = await competingDecision(ctx, proposal);
  if (decision) return decision;
  if (!hasTimeToBook(ctx, interval)) return refuse("time-in-past");

  const standIn = !ctx.ports.payments.status.connected;
  const held = await ctx.ports.payments.hold(id, totalCents);
  if (held?.ok === false && held.error === "declined") return refuse("payment-failed");
  if (!matchesReceipt(held, { key: id, amountCents: totalCents, state: "held", standIn })) return refuse("payment-unverified");

  // A verified hold is a receipt for the payment request. The other device may have
  // decided this proposal or booked the slot while that request was in flight.
  try {
    return await store.transaction(async (tx): Promise<Acceptance> => {
      const [conflict, waiting] = await Promise.all([
        calendarConflict(tx, proposal.expertId, interval),
        tx.list("proposal", { expertId: proposal.expertId, state: "waiting" }),
      ]);
      const winner = await competingDecision({ ...ctx, ports: { ...ctx.ports, store: tx } }, proposal);
      if (winner) return winner;
      if (!hasTimeToBook(ctx, interval)) return refuse("time-in-past");
      if (conflict) return refuse(conflict);

      const sessionId = ctx.newId();
      const session: Session = { id: sessionId, proposalId: id, buyerId: proposal.buyerId, expertId: proposal.expertId, startsAt, endsAt, totalCents, meeting, state: "confirmed" };
      const payment: Payment = { id, sessionId, amountCents: totalCents, feeCents: feeCents(totalCents), owedCents: owedCents(totalCents), state: "held", standIn };

      await tx.decideProposal(proposal, "accepted");
      await tx.put("session", session);
      await tx.put("payment", payment);
      for (const other of waiting) {
        if (other.id === id) continue;
        const otherInterval = sessionInterval(other.startsAt, other.units);
        if (otherInterval && overlaps(interval, otherInterval)) await tx.decideProposal(other, "unavailable");
      }
      return ok({ session, payment });
    });
  } catch (error) {
    // Only translate conflicts from the store, never similarly named service errors.
    if (!(error instanceof Error)) throw error;
    const reason = error.message;
    if (reason !== "not-waiting" && reason !== "time-taken" && reason !== "time-in-past" && reason !== "calendar-unverified") throw error;
    return refuse(reason);
  }
}

async function nameOf(ctx: Context, accountId: string): Promise<string | null> {
  const account = await ctx.ports.store.get("account", accountId);
  return account?.name ?? null;
}

/** Proposals the acting person sent or received, newest session time first. Email addresses never leave. */
export async function myProposals(ctx: Context): Promise<Result<ProposalView[], "not-signed-in">> {
  const acting = await actingAccount(ctx);
  if (!acting.ok) return acting;
  const { store } = ctx.ports;
  const all = [...(await store.list("proposal", { buyerId: acting.value.id })), ...(await store.list("proposal", { expertId: acting.value.id }))];
  const views: ProposalView[] = [];
  for (const proposal of all) {
    const brief = await store.get("brief", proposal.briefId);
    const [session] = proposal.state === "accepted" ? await store.list("session", { proposalId: proposal.id }) : [];
    views.push({
      proposal, buyerName: await nameOf(ctx, proposal.buyerId), expertName: await nameOf(ctx, proposal.expertId),
      problem: brief?.problem ?? "", totalCents: storedTotalCents(proposal),
      startMs: sessionInterval(proposal.startsAt, proposal.units)?.startMs ?? null, sessionId: session?.id ?? null,
    });
  }
  return ok(views.sort((a, b) => compareStartTimes(a.startMs, b.startMs, "latest")));
}

export async function sessionView(ctx: Context, session: Session): Promise<SessionView | null> {
  const { store } = ctx.ports;
  const [payment, proposal] = await Promise.all([sessionPayment(ctx, session), store.get("proposal", session.proposalId)]);
  if (!payment || !proposal || !matchesProposal(session, proposal)) return null;
  const [brief, buyerName, expertName] = await Promise.all([
    store.get("brief", proposal.briefId), nameOf(ctx, session.buyerId), nameOf(ctx, session.expertId),
  ]);
  const interval = verifiedInterval(session, proposal);
  const phase = session.state !== "confirmed" ? session.state
    : interval === null ? "unverified"
    : ctx.now().getTime() >= interval.endMs ? "awaiting" : "upcoming";
  return {
    session, payment, buyerName, expertName, interval, phase,
    meetingUrl: verifiedMeetingUrl(session.meeting, ctx.ports.meetings.status.connected),
    problem: brief?.buyerId === session.buyerId ? brief.problem : "",
    units: proposal.units, pricePerUnit: proposal.pricePerUnit,
  };
}

/** A session belongs to both participants. Only its expert can confirm completion (FR-004, FR-018). */
export async function ownedSession(ctx: Context, id: string, access: "participant" | "expert" = "participant"): Promise<Result<SessionView, AccessError>> {
  const acting = await actingAccount(ctx);
  if (!acting.ok) return acting;
  const mine = owned(await ctx.ports.store.get("session", id), acting.value, (s) => access === "expert" ? [s.expertId] : [s.buyerId, s.expertId]);
  if (!mine.ok) return mine;
  if (mine.value.id !== id) return refuse("not-yours");
  const view = await sessionView(ctx, mine.value);
  return view === null ? refuse("not-yours") : ok(view);
}

/** Repair an interrupted save on detail open. Lists stay local, and a missing receipt does not hide a booking. */
export async function mySession(ctx: Context, id: string, access: "participant" | "expert" = "participant"): Promise<Result<SessionView, AccessError>> {
  const found = await ownedSession(ctx, id, access);
  if (!found.ok) return found;
  const checked = await reconcileSettlement(ctx, found.value);
  if (checked.ok) return checked;
  return checked.error === "changed" ? refuse("not-yours") : found;
}

export async function mySessions(ctx: Context): Promise<Result<SessionView[], "not-signed-in">> {
  const acting = await actingAccount(ctx);
  if (!acting.ok) return acting;
  const { store } = ctx.ports;
  const sessions = [...(await store.list("session", { buyerId: acting.value.id })), ...(await store.list("session", { expertId: acting.value.id }))];
  const views: SessionView[] = [];
  for (const session of sessions) {
    const view = await sessionView(ctx, session);
    if (view !== null) views.push(view);
  }
  return ok(views.sort((a, b) => compareStartTimes(a.interval?.startMs ?? null, b.interval?.startMs ?? null, "earliest")));
}
