import { describe, expect, it } from "vitest";
import type { Proposal, Session } from "../../src/product/model/types";
import { applyStoreOps, getEntity, listEntities, type StoreOp } from "./store";
import { makeMemoryD1 } from "./testing/memoryD1";

function session(id: string, startsAt: string, endsAt: string): Session {
  return {
    id, proposalId: `proposal-${id}`, buyerId: `buyer-${id}`, expertId: "ruth", startsAt, endsAt,
    totalCents: 15_000, state: "confirmed", meeting: { url: "https://meet.example/test", provider: "Offline", standIn: true },
  };
}

const first = session("a", "2027-01-10T10:00:00Z", "2027-01-10T10:30:00Z");
const overlap = session("b", "2027-01-10T11:15:00+01:00", "2027-01-10T11:45:00+01:00");
const put = (entity: Session): StoreOp => ({ op: "put", kind: "session", entity });
const conflict = { ok: false, status: 409, error: "time-taken" };

function calendar() {
  const env = { DB: makeMemoryD1() };
  return {
    env,
    save: (...ops: StoreOp[]) => applyStoreOps(env, ops, first.expertId, true),
    confirmed: () => listEntities(env, "session", { expertId: first.expertId, state: "confirmed" }, first.expertId, true),
  };
}

describe("Worker session calendar", () => {
  it("commits exactly one of two concurrent requests for overlapping times", async () => {
    const { env, confirmed } = calendar();
    const requests = [first, overlap].map((s) => applyStoreOps(env, [put(s)], s.buyerId, true));
    const results = await Promise.all(requests);
    expect(results).toContainEqual({ ok: true });
    expect(results).toContainEqual(conflict);
    expect(await confirmed()).toEqual([results[0].ok ? first : overlap]);
  });

  it("rolls back the first session and its payment if the next session in the batch overlaps", async () => {
    const { env, save, confirmed } = calendar();
    const payment: StoreOp = {
      op: "put", kind: "payment",
      entity: {
        id: first.proposalId, sessionId: first.id, amountCents: 15_000, feeCents: 1_500,
        owedCents: 13_500, state: "held", standIn: true,
      },
    };
    expect(await save(put(first), payment, put(overlap))).toEqual(conflict);
    expect(await confirmed()).toEqual([]);
    expect(await getEntity(env, "payment", first.proposalId, first.expertId, true)).toEqual({ status: 200, entity: null });
  });

  it("can cancel and replace a reservation within one transaction", async () => {
    const { save, confirmed } = calendar();
    expect(await save(put(first))).toEqual({ ok: true });
    expect(await save(put({ ...first, state: "cancelled" }), put(overlap))).toEqual({ ok: true });
    expect(await confirmed()).toEqual([overlap]);
  });

  it("allows a session to move across its old interval but still protects its new time", async () => {
    const { save, confirmed } = calendar();
    const moved = { ...first, startsAt: overlap.startsAt, endsAt: overlap.endsAt };
    expect(await save(put(first))).toEqual({ ok: true });
    expect(await save(put(moved))).toEqual({ ok: true });
    expect(await save(put(session("c", first.endsAt, "2027-01-10T11:00:00Z")))).toEqual(conflict);
    expect(await confirmed()).toEqual([moved]);
  });

  it("allows adjacent slots and parallel experts, but blocks a one-millisecond overlap across zones", async () => {
    const { save, confirmed } = calendar();
    const adjacent = session("c", "2027-01-10T11:30:00+0100", "2027-01-10T12:00:00+0100");
    const other = { ...overlap, expertId: "dev", buyerId: first.expertId };
    expect(await save(put(first), put(adjacent), put(other))).toEqual({ ok: true });
    const late = session("d", "2027-01-10T11:59:59.999+01:00", "2027-01-10T12:14:59.999+01:00");
    expect(await save(put(late))).toEqual(conflict);
    expect(await confirmed()).toHaveLength(2);
  });

  it.each([
    ["missing zone", "2027-01-10T11:00", "2027-01-10T11:30"],
    ["impossible date", "2027-02-30T11:00Z", "2027-02-30T11:30Z"],
    ["unreadable end", "2027-01-10T11:00Z", "invalid"],
    ["empty duration", "2027-01-10T11:00Z", "2027-01-10T11:00Z"],
    ["reversed interval", "2027-01-10T11:30Z", "2027-01-10T11:00Z"],
    ["partial unit", "2027-01-10T11:00Z", "2027-01-10T11:20Z"],
    ["over eight units", "2027-01-10T11:00Z", "2027-01-10T13:15Z"],
  ])("rejects the whole batch for a confirmed session with %s", async (_, start, end) => {
    const { save, confirmed } = calendar();
    expect(await save(put(first), put(session("bad", start, end)))).toEqual({ ok: false, status: 400, error: "invalid-session-time" });
    expect(await confirmed()).toEqual([]);
  });

  it("requires a session ID and expert so an empty calendar key cannot mask a conflict", async () => {
    const { save, confirmed } = calendar();
    for (const change of [{ id: "" }, { expertId: "  ", buyerId: first.expertId }]) {
      expect(await save(put({ ...first, ...change }))).toEqual({ ok: false, status: 400, error: "invalid-session" });
    }
    expect(await confirmed()).toEqual([]);
  });

  it("recognizes only the exact SQLite conflict marker inside a D1 error", async () => {
    const { env, save } = calendar();
    env.DB.batch = async () => { throw new Error("D1_ERROR: [agely-time-taken]: SQLITE_CONSTRAINT"); };
    expect(await save(put(first))).toEqual(conflict);
    const unrelated = new Error("D1_ERROR: [agely-time-taken-index]: SQLITE_CONSTRAINT");
    env.DB.batch = async () => { throw unrelated; };
    await expect(save(put(first))).rejects.toBe(unrelated);
  });

  it("propagates unrelated database errors instead of reporting a booking conflict", async () => {
    const { env, save } = calendar();
    const error = new Error("D1_ERROR: database unavailable");
    env.DB.batch = async () => { throw error; };
    await expect(save(put(first))).rejects.toBe(error);
  });
});

describe("Sent proposal terms", () => {
  const sent: Proposal = {
    id: "proposal", briefId: "brief", buyerId: "sam", expertId: "ruth", units: 2, pricePerUnit: 75,
    startsAt: first.startsAt, state: "waiting",
  };
  const save = (entity: Proposal): StoreOp => ({ op: "put", kind: "proposal", entity });
  const decide = (entity: Proposal): StoreOp => ({ op: "put", kind: "proposal", entity, ifWaiting: true });
  const proposalStore = () => ({ DB: makeMemoryD1(), now: () => Date.parse("2026-12-07T12:00Z") });
  const stale = { ok: false, status: 409, error: "not-waiting" };

  it.each(["withdrawn", "declined", "unavailable"] as const)(
    "rolls back an older client's entire booking when %s wins after the last read", async (state) => {
      const env = proposalStore();
      expect(await applyStoreOps(env, [save(sent)], sent.buyerId, true)).toEqual({ ok: true });
      const winner = { ...sent, state };
      const actor = state === "withdrawn" ? sent.buyerId : sent.expertId;
      const delayed = {
        ...env,
        DB: {
          ...env.DB,
          batch: (async (statements) => {
            expect(await applyStoreOps(env, [decide(winner)], actor, true)).toEqual({ ok: true });
            return env.DB.batch(statements);
          }) satisfies typeof env.DB.batch,
        },
      };
      const session = { ...first, proposalId: sent.id, buyerId: sent.buyerId };
      const payment = {
        id: sent.id, sessionId: session.id, amountCents: session.totalCents, feeCents: 1_500,
        owedCents: 13_500, state: "held" as const, standIn: true,
      };
      const ops = [put(session), save({ ...sent, state: "accepted" }), { op: "put", kind: "payment", entity: payment }] as const;
      expect(await applyStoreOps(delayed, ops, sent.expertId, true)).toEqual(stale);
      expect(await getEntity(env, "proposal", sent.id, actor, true)).toEqual({ status: 200, entity: winner });
      expect(await getEntity(env, "session", session.id, actor, true)).toEqual({ status: 200, entity: null });
      expect(await getEntity(env, "payment", sent.id, actor, true)).toEqual({ status: 200, entity: null });
    },
  );

  it("lets only one competing decision commit and rolls back unrelated writes in the losing batch", async () => {
    const env = proposalStore();
    expect(await applyStoreOps(env, [save(sent)], sent.buyerId, true)).toEqual({ ok: true });
    const accepted = { ...sent, state: "accepted" as const };
    const withdrawn = { ...sent, state: "withdrawn" as const };
    const results = await Promise.all([
      applyStoreOps(env, [decide(withdrawn)], sent.buyerId, true),
      applyStoreOps(env, [put(first), decide(accepted)], sent.expertId, true),
    ]);
    expect(results).toContainEqual({ ok: true });
    expect(results).toContainEqual(stale);
    const winner = results[0].ok ? withdrawn : accepted;
    expect(await getEntity(env, "proposal", sent.id, sent.buyerId, true)).toEqual({ status: 200, entity: winner });
    expect(await getEntity(env, "session", first.id, sent.expertId, true)).toEqual({
      status: 200, entity: results[0].ok ? null : first,
    });
    expect(await applyStoreOps(env, [decide(winner)], results[0].ok ? sent.buyerId : sent.expertId, true)).toEqual(stale);
  });

  it("checks acceptance against the Worker clock after other reads finish", async () => {
    const deadline = Date.parse(sent.startsAt);
    const env = { DB: makeMemoryD1(), now: () => deadline - 1 };
    expect(await applyStoreOps(env, [save(sent)], sent.buyerId, true)).toEqual({ ok: true });
    const decision = decide({ ...sent, state: "accepted" });
    let clockReads = 0;
    env.now = () => clockReads++ === 0 ? deadline - 1 : deadline;
    expect(await applyStoreOps(env, [decision], sent.expertId, true)).toEqual({ ok: false, status: 409, error: "time-in-past" });
    env.now = () => Number.NaN;
    expect(await applyStoreOps(env, [decision], sent.expertId, true)).toEqual({ ok: false, status: 409, error: "time-in-past" });
    env.now = () => deadline - 1;
    expect(await applyStoreOps(env, [decision], sent.expertId, true)).toEqual({ ok: true });
  });

  it("does not recreate missing proposals or accept an invalid decision", async () => {
    const env = proposalStore();
    expect(await applyStoreOps(env, [decide({ ...sent, state: "accepted" })], sent.expertId, true)).toEqual(stale);
    expect(await applyStoreOps(env, [save(sent)], sent.buyerId, true)).toEqual({ ok: true });
    expect(await applyStoreOps(env, [decide(sent)], sent.expertId, true)).toEqual(stale);
    expect(await getEntity(env, "proposal", sent.id, sent.buyerId, true)).toEqual({ status: 200, entity: sent });
  });

  it.each(["accepted", "declined", "withdrawn", "unavailable"] as const)(
    "keeps the %s decision with its proper participant", async (state) => {
      const env = proposalStore();
      const proposal = { ...sent, startsAt: state === "withdrawn" || state === "declined" ? "broken" : sent.startsAt };
      expect(await applyStoreOps(env, [save(proposal)], sent.buyerId, true)).toEqual({ ok: true });
      const actor = state === "withdrawn" ? sent.buyerId : sent.expertId;
      const other = state === "withdrawn" ? sent.expertId : sent.buyerId;
      const op = decide({ ...proposal, state });
      expect(await applyStoreOps(env, [op], other, true)).toMatchObject({ ok: false, status: 403 });
      expect(await applyStoreOps(env, [op], actor, true)).toEqual({ ok: true });
      expect(await getEntity(env, "proposal", sent.id, actor, true)).toEqual({ status: 200, entity: { ...proposal, state } });
    },
  );

  it("checks terms and state at statement execution, even if earlier operations changed them", async () => {
    const env = proposalStore();
    expect(await applyStoreOps(env, [save(sent)], sent.buyerId, true)).toEqual({ ok: true });
    for (const change of [
      { buyerId: "other" }, { expertId: "other" }, { briefId: "different" }, { units: 3 },
      { pricePerUnit: 50 }, { startsAt: first.endsAt }, { state: "declined" as const },
    ]) {
      // Bypass the access preflight to exercise the commit-time check on its own.
      const ops = [save({ ...sent, ...change }), decide({ ...sent, state: "accepted" })];
      expect(await applyStoreOps(env, ops, sent.expertId, false)).toEqual(stale);
      expect(await getEntity(env, "proposal", sent.id, sent.buyerId, true)).toEqual({ status: 200, entity: sent });
    }
  });

  it.each([
    { buyerId: "dev" }, { expertId: "dev" }, { briefId: "other" }, { units: 3 },
    { pricePerUnit: 100 }, { startsAt: first.endsAt },
  ])("preserves the buyer's original offer when a decision changes %j", async (change) => {
    const env = { DB: makeMemoryD1() };
    expect(await applyStoreOps(env, [save(sent)], sent.buyerId, true)).toEqual({ ok: true });
    const altered = { ...sent, ...change, state: "accepted" as const };
    expect(await applyStoreOps(env, [save(altered)], sent.expertId, true)).toMatchObject({ ok: false, status: 403 });
    expect(await getEntity(env, "proposal", sent.id, sent.buyerId, true)).toEqual({ status: 200, entity: sent });
    expect(await applyStoreOps(env, [save({ ...sent, state: "accepted" })], sent.expertId, true)).toEqual({ ok: true });
  });
});
