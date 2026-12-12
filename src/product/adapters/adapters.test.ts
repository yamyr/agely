import { expect, it } from "vitest";
import { createWorkerHandler } from "../../../worker/src/index";
import { applyStoreOps, type StoreOp } from "../../../worker/src/store";
import { makeMemoryD1 } from "../../../worker/src/testing/memoryD1";
import { sessionInterval } from "../model/interval";
import { feeCents, owedCents } from "../model/money";
import type { Proposal } from "../model/types";
import { agentContract } from "../ports/contract/agent";
import { authContract } from "../ports/contract/auth";
import { meetingsContract } from "../ports/contract/meetings";
import { paymentsContract } from "../ports/contract/payments";
import { storeContract } from "../ports/contract/store";
import { memory } from "../standins/kv";
import { makeRemoteAgent } from "./agent";
import { makeRemoteAuth } from "./auth";
import { createApiClient } from "./client";
import { makeRemoteMeetings } from "./meetings";
import { makeRemotePayments } from "./payments";
import { makeRemoteStore } from "./store";

function createTestRemoteHarness(enforceOwnership = true) {
  const db = makeMemoryD1();
  let time = Date.parse("2026-11-14T12:00:00.000Z");
  const codes = new Map<string, string>();
  let failNextStripeHold = false;
  let intentSeq = 0;
  const makeIntent = (body: URLSearchParams) => ({
    id: `pi_${++intentSeq}`,
    amount: Number(body.get("amount")),
    currency: "usd",
    capture_method: "manual",
    metadata: { agely_key: body.get("metadata[agely_key]") },
    customer: body.get("customer"),
    payment_method: body.get("payment_method"),
  });
  const intents = new Map<string, ReturnType<typeof makeIntent>>();

  const workerFetch: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const req = input instanceof Request ? input : new Request(url, init);
    return handler(req);
  };

  const handler = createWorkerHandler({
    DB: db,
    SESSION_SECRET: "contract-test-secret-0123456789abcdef",
    STRIPE_SECRET_KEY: "sk_test_contract",
    now: () => time,
    onOtpIssued: (email, code) => { codes.set(email, code); },
    fetchImpl: async (input, init) => {
      const url = String(input);
      if (url === "https://api.stripe.com/v1/payment_intents") {
        if (failNextStripeHold) {
          failNextStripeHold = false;
          return Response.json({ error: { code: "card_declined" } }, { status: 402 });
        }
        const body = new URLSearchParams(typeof init?.body === "string" ? init.body : "");
        const intent = makeIntent(body);
        intents.set(intent.id, intent);
        return Response.json({ ...intent, status: "requires_capture", amount_capturable: intent.amount, amount_received: 0 });
      }
      const action = /^https:\/\/api\.stripe\.com\/v1\/payment_intents\/(pi_\d+)\/(capture|cancel)$/.exec(url);
      const intent = action && intents.get(action[1]);
      if (action && intent) {
        const captured = action[2] === "capture";
        return Response.json({
          ...intent, status: captured ? "succeeded" : "canceled",
          amount_capturable: 0, amount_received: captured ? intent.amount : 0,
        });
      }
      return new Response("Not found", { status: 404 });
    },
  }, { enforceOwnership });

  const makeClient = (kv = memory()) => createApiClient({ baseUrl: "https://api.example", kv, fetchImpl: workerFetch });

  return {
    db,
    now: () => time,
    codes,
    advance: (minutes: number) => { time += minutes * 60_000; },
    declineNext: () => { failNextStripeHold = true; },
    makeClient,
  };
}

authContract("remote", () => {
  const h = createTestRemoteHarness();
  const kv = memory();
  const make = () => makeRemoteAuth(h.makeClient(kv));
  return {
    auth: make(),
    reopen: make,
    advance: h.advance,
    codeFor: (email) => h.codes.get(email.trim().toLowerCase()) ?? "",
  };
});

let lastStoreHarness: ReturnType<typeof createTestRemoteHarness> | null = null;
let lastStoreTokenKv = memory();

function bootstrapSignedClient(h: ReturnType<typeof createTestRemoteHarness>, kv = memory()) {
  const client = h.makeClient(kv);
  // Pre-seed a session by calling request-code + confirm-code lazily before the first store call,
  // or attach an internal helper for contract testing where storeContract calls store directly.
  const auth = makeRemoteAuth(client);
  let ready: Promise<string> | null = null;
  const ensureSigned = async () => {
    if (ready === null) {
      ready = (async () => {
        await auth.requestCode("contract@example.com");
        const signed = await auth.confirmCode("contract@example.com", h.codes.get("contract@example.com") ?? "");
        if (!signed.ok) throw new Error("Contract sign-in failed");
        return signed.accountId;
      })();
    }
    return ready;
  };
  return { client, ensureSigned };
}

storeContract(
  "remote",
  () => {
    const h = createTestRemoteHarness(false);
    lastStoreHarness = h;
    lastStoreTokenKv = memory();
    const { client, ensureSigned } = bootstrapSignedClient(h, lastStoreTokenKv);
    const store = makeRemoteStore(client);
    return {
      status: store.status,
      async get(kind, id) { await ensureSigned(); return store.get(kind, id); },
      async list(kind, where) { await ensureSigned(); return store.list(kind, where); },
      async put(kind, entity) { await ensureSigned(); return store.put(kind, entity); },
      async remove(kind, id) { await ensureSigned(); return store.remove(kind, id); },
      async transaction(work) { await ensureSigned(); return store.transaction(work); },
    };
  },
  () => {
    const h = lastStoreHarness!;
    return makeRemoteStore(h.makeClient(lastStoreTokenKv));
  },
);

function remotePaymentsHarness() {
  const h = createTestRemoteHarness();
  const kv = memory();
  const { client, ensureSigned } = bootstrapSignedClient(h, kv);
  const buyerId = "contract-buyer";
  const savedMethod = h.db.prepare(
    "INSERT OR REPLACE INTO buyer_payment_methods (account_id, stripe_customer_id, stripe_payment_method_id, updated_at) VALUES (?, ?, ?, ?)",
  ).bind(buyerId, "cus_contract", "pm_contract", new Date(h.now()).toISOString()).run();
  async function save(actorId: string, ...ops: StoreOp[]) {
    await savedMethod;
    const result = await applyStoreOps({ DB: h.db, now: h.now }, ops, actorId, true);
    if (!result.ok) throw new Error(result.error);
  }
  let nextStart = h.now();
  function seedBooking(id: string, amountCents: number, expertId: string) {
    const startsAt = new Date(Math.max(nextStart, h.now() + 3_600_000)).toISOString();
    const proposal: Proposal = {
      id, briefId: `brief-${id}`, buyerId, expertId, units: 1, pricePerUnit: amountCents / 100, startsAt, state: "waiting",
    };
    const interval = sessionInterval(startsAt, proposal.units);
    if (!interval) throw new Error("Invalid contract booking interval");
    const { endMs } = interval;
    nextStart = endMs;
    const sessionId = `session-${id}`;
    let confirmation: Promise<void> | undefined;
    return {
      ready: save(buyerId, { op: "put", kind: "proposal", entity: proposal }),
      confirm() {
        return confirmation ??= save(expertId,
          { op: "put", kind: "proposal", entity: { ...proposal, state: "accepted" } },
          { op: "put", kind: "session", entity: {
            id: sessionId, proposalId: id, buyerId, expertId, startsAt, endsAt: new Date(endMs).toISOString(),
            totalCents: amountCents, state: "confirmed", meeting: { url: "https://example.com/room", provider: "Offline", standIn: false },
          } },
          { op: "put", kind: "payment", entity: {
            id, sessionId, amountCents, feeCents: feeCents(amountCents), owedCents: owedCents(amountCents), state: "held", standIn: false,
          } },
        );
      },
      async advanceToEnd() {
        if (!confirmation) return;
        await confirmation;
        if (h.now() < endMs) h.advance((endMs - h.now()) / 60_000);
      },
    };
  }
  const bookings = new Map<string, ReturnType<typeof seedBooking>>();
  const makePayments = () => {
    const payments = makeRemotePayments(client);
    return {
      status: payments.status,
      async hold(key: string, amountCents: number) {
        const expertId = await ensureSigned();
        // Share the first proposal across concurrent holds, retries and reopened clients.
        let booking = bookings.get(key);
        if (!booking && Number.isSafeInteger(amountCents) && amountCents > 0 && amountCents % 100 === 0) {
          booking = seedBooking(key, amountCents, expertId);
          bookings.set(key, booking);
        }
        await booking?.ready;
        const result = await payments.hold(key, amountCents);
        if (result.ok && result.payment.state === "held") await booking?.confirm();
        return result;
      },
      async readReceipt(key: string) {
        await ensureSigned();
        return payments.readReceipt(key);
      },
      async release(key: string) {
        await ensureSigned();
        await bookings.get(key)?.advanceToEnd();
        return payments.release(key);
      },
      async lift(key: string) { await ensureSigned(); return payments.lift(key); },
    };
  };
  return {
    payments: makePayments(),
    reopen: makePayments,
    declineNext: h.declineNext,
  };
}

paymentsContract("remote", remotePaymentsHarness);

it("releases the first remote booking and lifts a later one before it starts", async () => {
  const { payments, reopen } = remotePaymentsHarness();
  // Opposite-action refusals alone would also pass if either booking were missing.
  expect(await payments.hold("r", 1_000)).toMatchObject({ ok: true, payment: { state: "held" } });
  expect(await payments.release("r")).toMatchObject({ ok: true, payment: { state: "released" } });
  expect(await payments.hold("l", 1_000)).toMatchObject({ ok: true, payment: { state: "held" } });
  expect(await payments.lift("l")).toMatchObject({ ok: true, payment: { state: "lifted" } });
  expect(await reopen().hold("r", 1_000)).toMatchObject({ ok: true, payment: { state: "released" } });
  expect(await reopen().hold("l", 1_000)).toMatchObject({ ok: true, payment: { state: "lifted" } });
});

meetingsContract("remote", () => {
  const h = createTestRemoteHarness();
  const { client, ensureSigned } = bootstrapSignedClient(h);
  const meetings = makeRemoteMeetings(client);
  return {
    status: meetings.status,
    async createLink(sessionId, startsAt, endsAt) {
      await ensureSigned();
      return meetings.createLink(sessionId, startsAt, endsAt);
    },
  };
});

agentContract("remote", () => {
  const h = createTestRemoteHarness();
  return makeRemoteAgent(h.makeClient());
});
