import { describe, expect, it } from "vitest";
import type { WorkerEnv } from "./env";
import { holdPayment, settlePayment } from "./stripe";
import { makeMemoryD1 } from "./testing/memoryD1";

const key = "proposal-test";
const amount = 15_000;
const settlement = { buyerId: "buyer", amountCents: amount, canStart: () => true };
const held = {
  id: "pi_test", customer: "cus_buyer", payment_method: "pm_buyer", amount, currency: "usd", capture_method: "manual", status: "requires_capture",
  amount_capturable: amount, amount_received: 0, metadata: { agely_key: key },
};

function fixture(...replies: unknown[]) {
  const env: WorkerEnv = {
    DB: makeMemoryD1(),
    STRIPE_SECRET_KEY: "offline-fixture",
    fetchImpl: async () => {
      if (!replies.length) throw new Error("Unexpected provider call");
      const reply = replies.shift();
      if (reply instanceof Error) throw reply;
      return reply instanceof Response ? reply : Response.json(reply);
    },
  };
  const saveMethod = async () => {
    await env.DB.prepare(
      "INSERT OR REPLACE INTO buyer_payment_methods (account_id, stripe_customer_id, stripe_payment_method_id, updated_at) VALUES (?, ?, ?, ?)",
    ).bind("buyer", held.customer, held.payment_method, "2026-12-07T12:00:00Z").run();
  };
  return {
    env, saveMethod,
    hold: (cents = amount, buyer = "buyer") => holdPayment(env, key, cents, buyer),
    settle: (target: "released" | "lifted") => settlePayment(env, key, target, settlement),
    state: async () => (await env.DB.prepare(
      "SELECT stripe_intent_id, amount_cents, state, buyer_id FROM payment_intents WHERE key = ?",
    ).bind(key).first())?.state,
  };
}

describe("Worker payment receipts", () => {
  it.each([
    ["transport failure", new Error("offline")],
    ["invalid JSON", new Response("unavailable")],
    ["redirect", Response.json(held, { status: 302 })],
    ["wrong customer", { ...held, customer: "cus_other" }],
    ["wrong method", { ...held, payment_method: "pm_other" }],
    ["null body", null],
    ["ID only", { id: held.id }],
    ["blank ID", { ...held, id: " " }],
    ["null amount", { ...held, amount: null }],
    ["amount encoded as a string", { ...held, amount: String(amount) }],
    ["wrong amount", { ...held, amount: amount + 1 }],
    ["partial authorization", { ...held, amount_capturable: amount - 1 }],
    ["another currency", { ...held, currency: "eur" }],
    ["automatic capture", { ...held, capture_method: "automatic" }],
    ["another proposal", { ...held, metadata: { agely_key: "other" } }],
    ["payment method required", { ...held, status: "requires_payment_method" }],
    ["action required", { ...held, status: "requires_action" }],
    ["processing", { ...held, status: "processing" }],
  ])("only records the hold after a complete response following %s", async (_, reply) => {
    const { hold, state, saveMethod } = fixture(reply, held);
    await saveMethod();
    expect(await hold()).toMatchObject({ ok: false });
    expect(await state()).toBeUndefined();
    expect(await hold()).toMatchObject({ ok: true, payment: { state: "held", amountCents: amount } });
    expect(await state()).toBe("held");
  });

  it("keeps a replayed incomplete response unconfirmed for the same proposal", async () => {
    const pending = { ...held, status: "processing", amount_capturable: 0 };
    const { hold, state, saveMethod } = fixture(pending, pending);
    await saveMethod();
    expect(await hold()).toEqual({ ok: false, error: "unavailable" });
    expect(await hold()).toEqual({ ok: false, error: "unavailable" });
    expect(await state()).toBeUndefined();
  });

  it("does not share a pending hold with a request for a different amount", async () => {
    const { hold, saveMethod } = fixture(held);
    await saveMethod();
    const [first, second] = await Promise.all([hold(), hold(amount + 1)]);
    expect(first).toMatchObject({ ok: true, payment: { amountCents: amount } });
    expect(second).toEqual({ ok: false, error: "amount-mismatch" });
  });

  it("waits for a saved method before creating a provider intent", async () => {
    const { env, hold, saveMethod, state } = fixture(held);
    let calls = 0;
    const withoutMethod = { ...env, fetchImpl: async () => { calls++; return Response.json(held); } };
    expect(await holdPayment(withoutMethod, key, amount, "buyer")).toEqual({ ok: false, error: "unavailable" });
    expect(calls).toBe(0);
    expect(await state()).toBeUndefined();
    await saveMethod();
    expect(await hold()).toMatchObject({ ok: true });
  });

  it("keeps a pending and persisted hold tied to its original buyer", async () => {
    const { hold, saveMethod } = fixture(held);
    await saveMethod();
    const [original, other] = await Promise.all([hold(), hold(amount, "another")]);
    expect(original).toMatchObject({ ok: true });
    expect(other).toEqual({ ok: false, error: "unavailable" });
    expect(await hold(amount, "another")).toEqual(other);
  });

  it("a late hold response from another Worker cannot reopen a settled payment", async () => {
    const complete = { ...held, status: "succeeded", amount_capturable: 0, amount_received: amount };
    const { env, hold, settle, state, saveMethod } = fixture(held, complete);
    await saveMethod();
    const delayedWorker = {
      ...env, DB: { ...env.DB },
      fetchImpl: async () => {
        await hold();
        await settle("released");
        return Response.json(held);
      },
    };
    const late = await holdPayment(delayedWorker, key, amount, "buyer");
    expect(await state()).toBe("released");
    expect(late).toMatchObject({ ok: true, payment: { state: "released" } });
  });

  it("a late cancellation cannot overwrite a completed release", async () => {
    const complete = { ...held, status: "succeeded", amount_capturable: 0, amount_received: amount };
    const { env, hold, settle, state, saveMethod } = fixture(held, complete);
    await saveMethod();
    await hold();
    const delayedWorker = {
      ...env,
      fetchImpl: async () => {
        await settle("released");
        return Response.json({ ...held, status: "canceled", amount_capturable: 0 });
      },
    };
    expect(await settlePayment(delayedWorker, key, "lifted", settlement)).toEqual({ ok: false, error: "not-held" });
    expect(await state()).toBe("released");
  });

  for (const target of ["released", "lifted"] as const) {
    const complete = {
      ...held, status: target === "released" ? "succeeded" : "canceled",
      amount_capturable: 0, amount_received: target === "released" ? amount : 0,
    };
    it.each([
      ["null body", null],
      ["invalid JSON", new Response("unavailable")],
      ["transport failure", new Error("offline")],
      ["another currency", { ...complete, currency: "eur" }],
      ["another proposal", { ...complete, metadata: { agely_key: "other" } }],
      ["empty body", {}],
      ["another intent", { ...complete, id: "pi_other" }],
      ["wrong status", { ...complete, status: "processing" }],
      ["wrong amount", { ...complete, amount: amount + 1 }],
      ["partial receipt", { ...complete, amount_received: amount - 1 }],
    ])(`keeps the hold retryable when the ${target} reply has %s`, async (_, reply) => {
      const { hold, settle, state, saveMethod } = fixture(held, reply, complete);
      await saveMethod();
      expect(await hold()).toMatchObject({ ok: true });
      expect(await settle(target)).toMatchObject({ ok: false });
      expect(await state()).toBe("held");
      expect(await settle(target)).toMatchObject({ ok: true, payment: { state: target, amountCents: amount } });
      expect(await state()).toBe(target);
    });
  }
});
