import { createWorkerHandler } from "../../../worker/src/index";
import { applyStoreOps } from "../../../worker/src/store";
import { makeMemoryD1 } from "../../../worker/src/testing/memoryD1";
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

paymentsContract("remote", () => {
  const h = createTestRemoteHarness();
  const kv = memory();
  const { client, ensureSigned } = bootstrapSignedClient(h, kv);
  const buyerId = "contract-buyer";
  const savedMethod = h.db.prepare(
    "INSERT OR REPLACE INTO buyer_payment_methods (account_id, stripe_customer_id, stripe_payment_method_id, updated_at) VALUES (?, ?, ?, ?)",
  ).bind(buyerId, "cus_contract", "pm_contract", new Date(h.now()).toISOString()).run();
  const proposals = new Map<string, Promise<void>>();
  async function seedProposal(id: string, amountCents: number, expertId: string) {
    await savedMethod;
    const result = await applyStoreOps({ DB: h.db, now: h.now }, [{
      op: "put", kind: "proposal",
      entity: {
        id, briefId: `brief-${id}`, buyerId, expertId, units: 1, pricePerUnit: amountCents / 100,
        startsAt: new Date(h.now() + 3_600_000).toISOString(), state: "waiting",
      },
    }], buyerId, true);
    if (!result.ok) throw new Error(result.error);
  }
  const makePayments = () => {
    const payments = makeRemotePayments(client);
    return {
      status: payments.status,
      async hold(key: string, amountCents: number) {
        const expertId = await ensureSigned();
        // Share the first proposal across concurrent holds, retries and reopened clients.
        if (Number.isSafeInteger(amountCents) && amountCents > 0 && amountCents % 100 === 0) {
          if (!proposals.has(key)) proposals.set(key, seedProposal(key, amountCents, expertId));
          await proposals.get(key);
        }
        return payments.hold(key, amountCents);
      },
      async release(key: string) { await ensureSigned(); return payments.release(key); },
      async lift(key: string) { await ensureSigned(); return payments.lift(key); },
    };
  };
  return {
    payments: makePayments(),
    reopen: makePayments,
    declineNext: h.declineNext,
  };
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
