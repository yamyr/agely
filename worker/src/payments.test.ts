import { describe, expect, it } from "vitest";
import type { Payment, Proposal, Session } from "../../src/product/model/types";
import type { WorkerEnv } from "./env";
import { holdForProposal, settleForProposal } from "./payments";
import { applyStoreOps, type StoreOp } from "./store";
import { makeMemoryD1 } from "./testing/memoryD1";

const proposal: Proposal = {
  id: "offer", briefId: "brief", expertId: "ruth", buyerId: "sam", units: 2, pricePerUnit: 75,
  startsAt: "2027-01-10T10:00:00Z", state: "accepted",
};
const session: Session = {
  id: "session", proposalId: proposal.id, buyerId: proposal.buyerId, expertId: proposal.expertId,
  startsAt: "2027-01-10T15:30:00+05:30", endsAt: "2027-01-10T16:00:00+05:30", totalCents: 15_000,
  state: "confirmed", meeting: { url: "", provider: "Offline", standIn: false },
};
const payment: Payment = {
  id: proposal.id, sessionId: session.id, amountCents: 15_000, feeCents: 1_500, owedCents: 13_500,
  state: "held", standIn: false,
};
const start = Date.parse(session.startsAt);
const end = Date.parse(session.endsAt);
const refused = { ok: false, error: "not-held" };

async function fixture() {
  let now = start - 1;
  let calls = 0;
  const intent = {
    id: "pi_booking", metadata: { agely_key: proposal.id }, amount: payment.amountCents, currency: "usd",
    customer: "cus_buyer", payment_method: "pm_buyer", capture_method: "manual",
  };
  const env: WorkerEnv = {
    DB: makeMemoryD1(), now: () => now, STRIPE_SECRET_KEY: "offline-fixture",
    fetchImpl: async (input) => {
      const url = String(input);
      if (url.endsWith("/payment_intents")) {
        return Response.json({ ...intent, status: "requires_capture", amount_capturable: intent.amount, amount_received: 0 });
      }
      calls++;
      const captured = url.endsWith("/capture");
      return Response.json({
        ...intent, status: captured ? "succeeded" : "canceled", amount_capturable: 0,
        amount_received: captured ? intent.amount : 0,
      });
    },
  };
  const save = async (...ops: StoreOp[]) => {
    expect(await applyStoreOps(env, ops, proposal.buyerId, true)).toEqual({ ok: true });
  };
  await save({ op: "put", kind: "proposal", entity: { ...proposal, state: "waiting" } });
  await env.DB.prepare(
    "INSERT OR REPLACE INTO buyer_payment_methods (account_id, stripe_customer_id, stripe_payment_method_id, updated_at) VALUES (?, ?, ?, ?)",
  ).bind(proposal.buyerId, intent.customer, intent.payment_method, new Date(now).toISOString()).run();
  expect(await holdForProposal(env, proposal.expertId, proposal.id, intent.amount)).toMatchObject({ ok: true });

  const book = (s: Session = session, p: Payment = payment) => save(
    { op: "put", kind: "proposal", entity: proposal },
    { op: "put", kind: "session", entity: s },
    { op: "put", kind: "payment", entity: p },
  );
  return {
    book, save, calls: () => calls,
    settle(target: "released" | "lifted", at: number) {
      now = at;
      return settleForProposal(env, proposal.expertId, proposal.id, target);
    },
  };
}

describe("Worker settlement for a saved booking", () => {
  it.each([
    { buyerId: "different" }, { expertId: "different" }, { proposalId: "different" },
    { endsAt: "2027-01-10T10:45:00Z" }, { totalCents: 50 }, { state: "cancelled" as const },
  ])("rejects a session that differs from the agreement (%j)", async (change) => {
    const { book, save, settle, calls } = await fixture();
    await book();
    await save({ op: "put", kind: "session", entity: { ...session, ...change } });
    expect(await settle("released", end)).toEqual(refused);
    expect(await settle("lifted", start - 1)).toEqual(refused);
    expect(calls()).toBe(0);
  });

  it.each([
    { sessionId: "other" }, { amountCents: 1 }, { owedCents: 1 }, { feeCents: 1 },
    { standIn: true }, { state: "released" as const }, { state: "lifted" as const },
  ])("rejects an inconsistent payment record (%j)", async (change) => {
    const { book, settle, calls } = await fixture();
    await book(session, { ...payment, ...change });
    expect(await settle("released", end)).toEqual(refused);
    expect(await settle("lifted", start - 1)).toEqual(refused);
    expect(calls()).toBe(0);
  });

  it.each(["session", "payment", "proposal"] as const)("rejects a missing %s", async (kind) => {
    const { book, save, settle, calls } = await fixture();
    await book();
    await save({ op: "remove", kind, id: kind === "session" ? session.id : proposal.id });
    expect(await settle("released", end)).toEqual(refused);
    expect(calls()).toBe(0);
  });

  it("requires an accepted proposal even if the other two records match", async () => {
    const { save, settle, calls } = await fixture();
    await save({ op: "put", kind: "session", entity: session }, { op: "put", kind: "payment", entity: payment });
    expect(await settle("released", end)).toEqual(refused);
    expect(calls()).toBe(0);
  });

  it("rejects an ambiguous second session even when the receipt points to the first", async () => {
    const { book, save, settle, calls } = await fixture();
    await book();
    await save({ op: "put", kind: "session", entity: { ...session, id: "previous", state: "cancelled" } });
    expect(await settle("released", end)).toEqual(refused);
    expect(calls()).toBe(0);
  });

  for (const target of ["released", "lifted"] as const) {
    const phase = target === "released" ? "held" : "cancelled";
    const when = target === "released" ? end : start - 1;

    it(`a local ${phase} flag alone cannot initiate a provider request`, async () => {
      const { book, settle, calls } = await fixture();
      await book({ ...session, state: phase }, { ...payment, state: target });
      expect(await settle(target, when)).toEqual(refused);
      expect(calls()).toBe(0);
    });

    it(`repeats a verified ${target} receipt before and after saving the session decision`, async () => {
      const { book, settle, calls } = await fixture();
      await book();
      // The session uses another time zone and has no working meeting link.
      const result = await settle(target, when);
      expect(result).toMatchObject({ ok: true, payment: { state: target, key: proposal.id } });
      expect(await settle(target, end)).toEqual(result);
      await book({ ...session, state: phase }, { ...payment, state: target });
      expect(await settle(target, end)).toEqual(result);
      expect(await settle(target === "released" ? "lifted" : "released", end)).toEqual(refused);
      expect(calls()).toBe(1);
    });
  }
});
