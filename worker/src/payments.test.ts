import { describe, expect, it } from "vitest";
import type { Payment, Proposal, Session } from "../../src/product/model/types";
import type { WorkerEnv } from "./env";
import { holdForProposal, receiptForProposal, settleForProposal } from "./payments";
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

async function fixture(withHold = true) {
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
  if (withHold) expect(await holdForProposal(env, proposal.expertId, proposal.id, intent.amount)).toMatchObject({ ok: true });

  const records = (s: Session, p: Payment): StoreOp[] => [
    { op: "put", kind: "session", entity: s },
    { op: "put", kind: "payment", entity: p },
  ];
  const book = (s: Session = session, p: Payment = payment) =>
    save({ op: "put", kind: "proposal", entity: proposal }, ...records(s, p));
  const update = (s: Session, p: Payment) => save(...records(s, p));
  const readOnly: WorkerEnv = {
    ...env,
    DB: {
      prepare(query) {
        if (!query.trimStart().startsWith("SELECT")) throw new Error("Receipt lookup attempted a write");
        return env.DB.prepare(query);
      },
      batch() { throw new Error("Receipt lookup attempted a batch"); },
    },
    fetchImpl: async () => { calls++; throw new Error("Receipt lookup contacted the provider"); },
  };
  return {
    book, update, save, calls: () => calls, db: env.DB,
    receipt: () => receiptForProposal(readOnly, proposal.buyerId, proposal.id),
    settle(target: "released" | "lifted", at: number) {
      now = at;
      return settleForProposal(env, proposal.expertId, proposal.id, target);
    },
  };
}

describe("Worker receipt lookup", () => {
  it.each(["released", "lifted"] as const)("reads a %s receipt only for compatible bookings", async (target) => {
    const { book, update, settle, receipt, calls } = await fixture();
    await book();
    expect(await settle(target, target === "released" ? end : start - 1)).toMatchObject({ ok: true });
    const record = { key: proposal.id, amountCents: payment.amountCents, state: target, standIn: false };
    expect(await receipt()).toEqual(record);
    await update({ ...session, state: target === "released" ? "held" : "cancelled" }, { ...payment, state: target });
    expect(await receipt()).toEqual(record);
    await update({ ...session, state: target === "released" ? "cancelled" : "held" },
      { ...payment, state: target === "released" ? "lifted" : "released" });
    expect(await receipt()).toBeNull();
    expect(calls()).toBe(1);
  });

  it.each([
    { buyer: "different" }, { amount: 1 }, { id: " " }, { state: "processing" },
  ])("hides missing or mismatched ledger data (%j)", async (override) => {
    const { book, receipt, db, calls } = await fixture(false);
    await book();
    expect(await receipt()).toBeNull();
    const row = { buyer: proposal.buyerId, amount: payment.amountCents, id: "pi_booking", state: "held", ...override };
    await db.prepare(
      "INSERT INTO payment_intents (key, stripe_intent_id, amount_cents, state, buyer_id, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(key) DO NOTHING",
    ).bind(proposal.id, row.id, row.amount, row.state, row.buyer, session.startsAt).run();
    expect(await receipt()).toBeNull();
    expect(calls()).toBe(0);
  });

  it("does not treat a damaged session state as a confirmed booking", async () => {
    const { book, receipt, calls } = await fixture();
    await book({ ...session, state: ["confirmed"] as unknown as Session["state"] });
    expect(await receipt()).toBeNull();
    expect(calls()).toBe(0);
  });

  it("rejects missing, unaccepted, inconsistent and simulated booking data", async () => {
    const { book, update, save, receipt, calls } = await fixture();
    expect(await receipt()).toBeNull();
    await save({ op: "put", kind: "session", entity: session }, { op: "put", kind: "payment", entity: payment });
    expect(await receipt()).toBeNull();
    await book({ ...session, endsAt: "2027-01-10T11:00:00Z" });
    expect(await receipt()).toBeNull();
    await update(session, { ...payment, standIn: true });
    expect(await receipt()).toBeNull();
    await update({ ...session, state: "cancelled" }, { ...payment, state: "lifted" });
    expect(await receipt()).toBeNull();
    expect(calls()).toBe(0);
  });
});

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
    const { book, update, save, settle, calls } = await fixture();
    // Simulate incomplete history without trying to remove a decided proposal.
    if (kind === "proposal") await update(session, payment);
    else await book();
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
      const { book, update, settle, calls } = await fixture();
      await book();
      // The session uses another time zone and has no working meeting link.
      const result = await settle(target, when);
      expect(result).toMatchObject({ ok: true, payment: { state: target, key: proposal.id } });
      expect(await settle(target, end)).toEqual(result);
      await update({ ...session, state: phase }, { ...payment, state: target });
      expect(await settle(target, end)).toEqual(result);
      expect(await settle(target === "released" ? "lifted" : "released", end)).toEqual(refused);
      expect(calls()).toBe(1);
    });
  }
});
