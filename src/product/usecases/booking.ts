import { contains, overlap } from "../../demo/domain/price";
import type { PriceRange } from "../../demo/domain/types";
import { feeCents, owedCents, trySessionTotalCents } from "../model/money";
import { type SessionInterval, sessionInterval } from "../model/times";
import type { Account, Payment, Proposal, Session } from "../model/types";
import { type Result, ok, refuse } from "../model/types";
import type { StorePort } from "../ports";
import { setName } from "./account";
import { myBrief } from "./brief";
import { type AccessError, type Context, actingAccount, owned } from "./context";
import { isMatchable, myMatch, selectedCandidate } from "./match";
import { matchesReceipt, sessionPayment } from "./payment";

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
  /** Where the session stands now. "awaiting" is a confirmed session whose end has passed. */
  readonly phase: "upcoming" | "awaiting" | "held" | "cancelled";
}

const overlaps = (a: SessionInterval, b: SessionInterval): boolean => a.startMs < b.endMs && b.startMs < a.endMs;

const validLength = (units: number): boolean => Number.isInteger(units) && units >= 1 && units <= 8;

function storedTotalCents(proposal: Proposal): number | null {
  return validLength(proposal.units) ? trySessionTotalCents(proposal.units, proposal.pricePerUnit) : null;
}

function storedInterval(proposal: Proposal): SessionInterval | null {
  return validLength(proposal.units) ? sessionInterval(proposal.startsAt, proposal.units) : null;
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
  if (!validLength(input.units)) return refuse("invalid-length");
  const shared = await sharedRange(ctx, expertId, brief.budget);
  if (shared === null) return refuse("stale-match");
  if (trySessionTotalCents(input.units, input.pricePerUnit) === null || !contains(shared, input.pricePerUnit)) return refuse("price-outside-range");
  const interval = sessionInterval(input.startsAt, input.units);
  if (interval === null) return refuse("time-in-past");
  const open = await ctx.ports.store.list("proposal", { briefId });
  if (interval.startMs <= ctx.now().getTime()) return refuse("time-in-past");
  if (open.some((p) => p.state === "waiting" || p.state === "accepted")) return refuse("already-proposed");

  await setName(ctx, input.buyerName);
  // Saving the name can take a round trip. The proposed time must still be in the future.
  if (interval.startMs <= ctx.now().getTime()) return refuse("time-in-past");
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
  const updated: Proposal = { ...found.value.proposal, state: to };
  await ctx.ports.store.put("proposal", updated);
  return ok(updated);
}

/** Explicit, by the buyer. */
export const withdrawProposal = (ctx: Context, id: string): Promise<Result<Proposal, AccessError | "not-waiting">> => bookingOperation(ctx, (actorContext) => settle(actorContext, id, (p) => [p.buyerId], "withdrawn"));

/** Explicit, by the expert the proposal was sent to. Nothing is held (FR-014). */
export const declineProposal = (ctx: Context, id: string): Promise<Result<Proposal, AccessError | "not-waiting">> => bookingOperation(ctx, (actorContext) => settle(actorContext, id, (p) => [p.expertId], "declined"));

type AcceptError = AccessError | "not-waiting" | "price-outside-range" | "time-in-past" | "time-taken" | "payment-failed" | "payment-unverified";

/**
 * Explicit, by the expert the proposal was sent to. Holds the buyer's payment first, keyed by
 * the proposal so it can only ever be held once (FR-016), and confirms the session only if the
 * hold succeeded (FR-015). Submitting it again, or after an interruption, returns the same
 * session.
 */
export function acceptProposal(ctx: Context, id: string): Promise<Result<{ session: Session; payment: Payment }, AcceptError>> {
  return bookingOperation(ctx, (actorContext) => accept(actorContext, id));
}

async function accept(ctx: Context, id: string): Promise<Result<{ session: Session; payment: Payment }, AcceptError>> {
  const found = await proposalFor(ctx, id, (p) => [p.expertId]);
  if (!found.ok) return found;
  const { proposal } = found.value;
  const { store } = ctx.ports;

  if (proposal.state === "accepted") {
    // Only a waiting proposal can initiate a hold. A damaged booking needs reconciliation.
    const sessions = await store.list("session", { proposalId: id });
    if (sessions.length !== 1) return refuse("payment-unverified");
    const [session] = sessions;
    if (session.buyerId !== proposal.buyerId || session.expertId !== proposal.expertId
      || session.totalCents !== storedTotalCents(proposal)) return refuse("payment-unverified");
    const payment = await sessionPayment(ctx, session);
    return payment === null ? refuse("payment-unverified") : ok({ session, payment });
  }
  if (proposal.state !== "waiting") return refuse("not-waiting");

  const brief = await store.get("brief", proposal.briefId);
  const shared = brief === null ? null : await sharedRange(ctx, proposal.expertId, brief.budget);
  const totalCents = storedTotalCents(proposal);
  if (totalCents === null || shared === null || !contains(shared, proposal.pricePerUnit)) return refuse("price-outside-range");
  const interval = storedInterval(proposal);
  if (interval === null) return refuse("time-in-past");
  const booked = await store.list("session", { expertId: proposal.expertId, state: "confirmed" });
  if (interval.startMs <= ctx.now().getTime()) return refuse("time-in-past");
  if (booked.some((s) => overlaps(interval, { startMs: Date.parse(s.startsAt), endMs: Date.parse(s.endsAt) }))) return refuse("time-taken");

  const startsAt = new Date(interval.startMs).toISOString();
  const endsAt = new Date(interval.endMs).toISOString();
  const standIn = !ctx.ports.payments.status.connected;
  const held = await ctx.ports.payments.hold(id, totalCents);
  if (held?.ok === false && held.error === "declined") return refuse("payment-failed");
  if (!matchesReceipt(held, { key: id, amountCents: totalCents, state: "held", standIn })) return refuse("payment-unverified");

  const sessionId = ctx.newId();
  const session: Session = { id: sessionId, proposalId: id, buyerId: proposal.buyerId, expertId: proposal.expertId, startsAt, endsAt, totalCents, meeting: await ctx.ports.meetings.createLink(sessionId, startsAt, endsAt), state: "confirmed" };
  const payment: Payment = { id, sessionId, amountCents: totalCents, feeCents: feeCents(totalCents), owedCents: owedCents(totalCents), state: "held", standIn };

  await store.transaction(async (tx) => {
    await tx.put("proposal", { ...proposal, state: "accepted" });
    await tx.put("session", session);
    await tx.put("payment", payment);
    // The other buyers who asked for an overlapping time are told it has gone.
    for (const other of await tx.list("proposal", { expertId: proposal.expertId, state: "waiting" })) {
      if (other.id === id) continue;
      const otherInterval = storedInterval(other);
      if (otherInterval !== null && overlaps(interval, otherInterval)) await tx.put("proposal", { ...other, state: "unavailable" });
    }
  });
  return ok({ session, payment });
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
      startMs: storedInterval(proposal)?.startMs ?? null, sessionId: session?.id ?? null,
    });
  }
  return ok(views.sort((a, b) => {
    if (a.startMs === b.startMs) return 0;
    if (a.startMs === null) return 1;
    if (b.startMs === null) return -1;
    return b.startMs - a.startMs;
  }));
}

export async function sessionView(ctx: Context, session: Session): Promise<SessionView | null> {
  const { store } = ctx.ports;
  const payment = await sessionPayment(ctx, session);
  const proposal = await store.get("proposal", session.proposalId);
  if (payment === null || proposal === null) return null;
  const brief = await store.get("brief", proposal.briefId);
  const phase = session.state === "held" ? "held" : session.state === "cancelled" ? "cancelled" : ctx.now().getTime() >= new Date(session.endsAt).getTime() ? "awaiting" : "upcoming";
  return { session, payment, buyerName: await nameOf(ctx, session.buyerId), expertName: await nameOf(ctx, session.expertId), problem: brief?.problem ?? "", units: proposal.units, pricePerUnit: proposal.pricePerUnit, phase };
}

/** One session, for its buyer or its expert only (FR-004). */
export async function mySession(ctx: Context, id: string): Promise<Result<SessionView, AccessError>> {
  const acting = await actingAccount(ctx);
  if (!acting.ok) return acting;
  const mine = owned(await ctx.ports.store.get("session", id), acting.value, (s) => [s.buyerId, s.expertId]);
  if (!mine.ok) return mine;
  const view = await sessionView(ctx, mine.value);
  return view === null ? refuse("not-yours") : ok(view);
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
  return ok(views.sort((a, b) => a.session.startsAt.localeCompare(b.session.startsAt)));
}
