import { describe, expect, it } from "vitest";
import type { Proposal, Session } from "../../src/product/model/types";
import { createWorkerHandler } from "./index";
import { applyStoreOps } from "./store";
import { makeMemoryD1 } from "./testing/memoryD1";

async function signWebhook(secret: string, timestamp: number, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${payload}`));
  const hex = Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
  return `t=${timestamp},v1=${hex}`;
}

describe("Agely marketplace Worker", () => {
  it("enforces OTP auth, redacts other accounts' emails, rejects cross-user mutations, and guards overlapping bookings", async () => {
    const db = makeMemoryD1();
    const codes = new Map<string, string>();
    let time = Date.parse("2026-12-07T12:00:00.000Z");
    const app = createWorkerHandler({
      DB: db,
      SESSION_SECRET: "test-session-secret-0123456789abcdef",
      now: () => time,
      onOtpIssued: (email, code) => { codes.set(email, code); },
    });

    const req = (path: string, init: RequestInit = {}, token?: string) =>
      app(new Request(`https://api.example${path}`, {
        ...init,
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...(init.headers ?? {}),
        },
      }));

    // Sign in Ruth (expert) and Sam (buyer).
    await req("/api/auth/request-code", { method: "POST", body: JSON.stringify({ email: "ruth@example.com" }) });
    const ruthAuth = await (await req("/api/auth/confirm-code", { method: "POST", body: JSON.stringify({ email: "ruth@example.com", code: codes.get("ruth@example.com") }) })).json() as { ok: true; accountId: string; token: string };
    await req("/api/auth/request-code", { method: "POST", body: JSON.stringify({ email: "sam@example.com" }) });
    const samAuth = await (await req("/api/auth/confirm-code", { method: "POST", body: JSON.stringify({ email: "sam@example.com", code: codes.get("sam@example.com") }) })).json() as { ok: true; accountId: string; token: string };

    await req("/api/store/account", { method: "PUT", body: JSON.stringify({ entity: { id: ruthAuth.accountId, email: "ruth@example.com", name: "Ruth Adeyemi", roles: ["expert"], activeRole: "expert", createdAt: "2026-12-07T12:00:00.000Z" } }) }, ruthAuth.token);
    await req("/api/store/profile", { method: "PUT", body: JSON.stringify({ entity: { id: ruthAuth.accountId, headline: "Procurement", location: "Ohio", yearsExperience: 34, skills: [{ id: "s1", tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "", source: { kind: "interview", turn: 1 } }], exampleProblems: [], priceRange: { min: 60, max: 90 }, priceConfirmed: true, state: "published", selfDeclared: true } }) }, ruthAuth.token);

    // Sam reads Ruth's public account and sees redacted email, and cannot overwrite Ruth's profile.
    const samReadRuth = await (await req(`/api/store/account/${ruthAuth.accountId}`, { method: "GET" }, samAuth.token)).json() as { entity: { email: string; name: string } };
    expect(samReadRuth.entity.name).toBe("Ruth Adeyemi");
    expect(samReadRuth.entity.email).toBe("");

    const forbidden = await req("/api/store/profile", { method: "PUT", body: JSON.stringify({ entity: { id: ruthAuth.accountId, headline: "Tampered", location: "", yearsExperience: 1, skills: [], exampleProblems: [], priceRange: null, priceConfirmed: false, state: "draft", selfDeclared: true } }) }, samAuth.token);
    expect(forbidden.status).toBe(403);

    // Sam writes a brief; an unrelated user (Ruth, with no proposal) cannot read it directly.
    await req("/api/store/brief", { method: "PUT", body: JSON.stringify({ entity: { id: "brief-sam", buyerId: samAuth.accountId, problem: "Private brief", skillTag: "contract-manufacturing", units: 2, budget: { min: 50, max: 100 }, state: "confirmed", createdAt: "2026-12-07T12:00:00.000Z" } }) }, samAuth.token);
    const ruthReadPrivateBrief = await req("/api/store/brief/brief-sam", { method: "GET" }, ruthAuth.token);
    expect(ruthReadPrivateBrief.status).toBe(403);
    const ruthForgePayment = await req("/api/store/payment", { method: "PUT", body: JSON.stringify({ entity: { id: "pay-rogue", sessionId: "none", amountCents: 100, feeCents: 10, owedCents: 90, state: "held", standIn: false } }) }, ruthAuth.token);
    expect(ruthForgePayment.status).toBe(403);

    // Atomic transaction rejects overlapping confirmed sessions for the same expert.
    const tx1 = await req("/api/store/transaction", {
      method: "POST",
      body: JSON.stringify({
        ops: [{
          op: "put",
          kind: "session",
          entity: { id: "sess-1", proposalId: "prop-1", buyerId: samAuth.accountId, expertId: ruthAuth.accountId, startsAt: "2026-12-10T15:00:00.000Z", endsAt: "2026-12-10T15:30:00.000Z", totalCents: 15_000, meeting: { url: "https://meet.jit.si/agely-1", provider: "Jitsi Meet", standIn: false }, state: "confirmed" },
        }],
      }),
    }, ruthAuth.token);
    expect(tx1.status).toBe(200);

    const txOverlap = await req("/api/store/transaction", {
      method: "POST",
      body: JSON.stringify({
        ops: [{
          op: "put",
          kind: "session",
          entity: { id: "sess-2", proposalId: "prop-2", buyerId: samAuth.accountId, expertId: ruthAuth.accountId, startsAt: "2026-12-10T15:15:00.000Z", endsAt: "2026-12-10T15:45:00.000Z", totalCents: 15_000, meeting: { url: "https://meet.jit.si/agely-2", provider: "Jitsi Meet", standIn: false }, state: "confirmed" },
        }],
      }),
    }, ruthAuth.token);
    expect(txOverlap.status).toBe(409);
    expect(await txOverlap.json()).toEqual({ ok: false, error: "time-taken" });

    // A direct put must enforce the same calendar rules as a transaction.
    const invalid = await req("/api/store/session", {
      method: "PUT",
      body: JSON.stringify({ entity: {
        id: "invalid-session", buyerId: samAuth.accountId, expertId: ruthAuth.accountId, state: "confirmed",
        startsAt: "2027-02-30T15:00Z", endsAt: "2027-02-30T15:30Z",
      } }),
    }, ruthAuth.token);
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toEqual({ ok: false, error: "invalid-session-time" });
  });

  async function paymentFixture() {
    const intent = {
      id: "pi_123", amount: 15_000, currency: "usd", metadata: { agely_key: "prop-1" },
      customer: "cus_buyer", payment_method: "pm_buyer", capture_method: "manual",
      status: "requires_capture", amount_capturable: 15_000, amount_received: 0,
    };
    const released = { ...intent, status: "succeeded", amount_capturable: 0, amount_received: intent.amount };
    const db = makeMemoryD1();
    const codes = new Map<string, string>();
    let now = Date.parse("2026-12-07T12:00:00.000Z");
    const stripeCalls: { url: string; method: string; body: string }[] = [];
    const app = createWorkerHandler({
      DB: db,
      SESSION_SECRET: "test-session-secret-0123456789abcdef",
      now: () => now,
      STRIPE_SECRET_KEY: "sk_test_fake",
      STRIPE_WEBHOOK_SECRET: "whsec_test_secret",
      LLM_API_KEY: "llm_test_key",
      onOtpIssued: (email, code) => { codes.set(email, code); },
      fetchImpl: async (input, init) => {
        const url = String(input);
        const body = typeof init?.body === "string" ? init.body : "";
        if (url.startsWith("https://api.stripe.com/v1/payment_intents")) {
          stripeCalls.push({ url, method: init?.method ?? "GET", body });
          if (url.endsWith("/capture")) return Response.json(released);
          if (url.endsWith("/cancel")) return Response.json({ ...intent, status: "canceled", amount_capturable: 0 });
          return Response.json(intent);
        }
        if (url.includes("/chat/completions")) {
          return Response.json({
            choices: [{
              message: {
                content: JSON.stringify({
                  headline: "30 years overseeing factory production.",
                  location: "Chicago",
                  yearsExperience: 30,
                  skills: [
                    { tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "Factory agreements", sourceTurn: 1 },
                    { tag: "invented-tag-ignored", label: "Hallucinated", description: "", sourceTurn: 1 },
                  ],
                  exampleProblems: ["Negotiated MOQ reduction for first hardware batch."],
                }),
              },
            }],
          });
        }
        return new Response("Not found", { status: 404 });
      },
    });

    const signIn = async (email: string) => {
      const post = (path: string, code?: string) => app(new Request(`https://api.example/api/auth/${path}`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, code }),
      }));
      await post("request-code");
      return await (await post("confirm-code", codes.get(email))).json() as { token: string; accountId: string };
    };
    const auth = await signIn("ruth@example.com");
    const buyer = await signIn("sam@example.com");
    const proposal: Proposal = {
      id: "prop-1", briefId: "brief-1", buyerId: buyer.accountId, expertId: auth.accountId,
      units: 2, pricePerUnit: 75, startsAt: "2026-12-08T15:00:00.000Z", state: "waiting",
    };
    expect(await applyStoreOps({ DB: db }, [
      { op: "put", kind: "proposal", entity: proposal },
      { op: "put", kind: "proposal", entity: { ...proposal, id: "expired", startsAt: "2026-12-07T12:00:00Z" } },
      { op: "put", kind: "proposal", entity: { ...proposal, id: "withdrawn", state: "withdrawn" } },
      { op: "put", kind: "proposal", entity: { ...proposal, id: "other-expert", expertId: "another-expert" } },
    ], proposal.buyerId, true)).toEqual({ ok: true });
    await db.prepare(
      "INSERT OR REPLACE INTO buyer_payment_methods (account_id, stripe_customer_id, stripe_payment_method_id, updated_at) VALUES (?, ?, ?, ?)",
    ).bind(proposal.buyerId, "cus_buyer", "pm_buyer", "2026-12-07T12:00:00.000Z").run();

    const hold = (key: string, amountCents: number | string) => app(new Request("https://api.example/api/payments/hold", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${auth.token}` },
      body: JSON.stringify({ key, amountCents }),
    }));
    const settle = async (action: "release" | "lift", actor: "expert" | "buyer", at: number) => {
      now = at;
      const token = actor === "expert" ? auth.token : buyer.token;
      const response = await app(new Request(`https://api.example/api/payments/${action}`, {
        method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ key: proposal.id }),
      }));
      expect(response.status).toBe(200);
      return response.json();
    };
    const receipt = (token: string, body = JSON.stringify({ key: proposal.id })) =>
      app(new Request("https://api.example/api/payments/receipt", {
        method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body,
      }));
    return { app, auth, buyer, db, hold, proposal, receipt, released, settle, signIn, stripeCalls };
  }

  it.each([
    { key: "missing", amount: 15_000, error: "unavailable" },
    { key: "expired", amount: 15_000, error: "unavailable" },
    { key: "withdrawn", amount: 15_000, error: "unavailable" },
    { key: "other-expert", amount: 15_000, error: "unavailable" },
    { key: "prop-1", amount: 15_001, error: "amount-mismatch" },
    { key: "prop-1", amount: "15000", error: "invalid-amount" },
  ])("rejects $key with amount $amount before contacting Stripe", async ({ key, amount, error }) => {
    const { hold, stripeCalls } = await paymentFixture();
    const response = await hold(key, amount);
    expect(response.status).toBe(200);
    expect(stripeCalls).toHaveLength(0);
    expect(await response.json()).toEqual({ ok: false, error });
  });

  it.each([true, false])("only reads existing holds after acceptance (receipt exists: %s)", async (exists) => {
    const { hold, proposal, db, stripeCalls } = await paymentFixture();
    if (exists) expect(await (await hold(proposal.id, 15_000)).json()).toMatchObject({ ok: true });
    const decision = { ...proposal, state: "accepted" as const };
    expect(await applyStoreOps({ DB: db }, [
      { op: "put", kind: "proposal", entity: decision },
    ], proposal.expertId, true)).toEqual({ ok: true });
    expect(await (await hold(proposal.id, 15_000)).json()).toMatchObject({ ok: exists });
    expect(stripeCalls).toHaveLength(exists ? 1 : 0);
  });

  async function bookedPayment() {
    const fixture = await paymentFixture();
    const { hold, db, proposal } = fixture;
    expect(await (await hold(proposal.id, 15_000)).json()).toMatchObject({ ok: true });
    const session: Session = {
      id: "session-1", proposalId: proposal.id, buyerId: proposal.buyerId, expertId: proposal.expertId,
      startsAt: proposal.startsAt, endsAt: "2026-12-08T15:30:00.000Z", totalCents: 15_000, state: "confirmed",
      meeting: { url: "https://meet.example/1", provider: "Offline", standIn: false },
    };
    expect(await applyStoreOps({ DB: db }, [
      { op: "put", kind: "proposal", entity: { ...proposal, state: "accepted" } },
      { op: "put", kind: "session", entity: session },
      { op: "put", kind: "payment", entity: {
        id: proposal.id, sessionId: session.id, amountCents: session.totalCents,
        feeCents: 1_500, owedCents: 13_500, state: "held", standIn: false,
      } },
    ], proposal.expertId, true)).toEqual({ ok: true });
    return { ...fixture, start: Date.parse(session.startsAt), end: Date.parse(session.endsAt) };
  }

  const refused = { ok: false, error: "not-held" };

  it("shows only the stored receipt to both participants, including a cancellation before the booking save", async () => {
    const { receipt, settle, auth, buyer, start, stripeCalls } = await bookedPayment();
    const expected = { key: "prop-1", amountCents: 15_000, standIn: false };
    for (const actor of [buyer, auth]) {
      const response = await receipt(actor.token);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ payment: { ...expected, state: "held" } });
    }
    expect(stripeCalls).toHaveLength(1);
    expect(await settle("lift", "buyer", start - 1)).toMatchObject({ ok: true });
    for (const actor of [buyer, auth]) {
      expect(await (await receipt(actor.token)).json()).toEqual({ payment: { ...expected, state: "lifted" } });
    }
    expect(stripeCalls).toHaveLength(2);
  });

  it("returns no receipt to an outsider or for an invalid request", async () => {
    const { auth, receipt, signIn, stripeCalls } = await bookedPayment();
    expect((await receipt("")).status).toBe(401);
    const outsider = await signIn("other@example.com");
    expect(await (await receipt(outsider.token)).json()).toEqual({ payment: null });
    for (const body of ["{", "null", "{}", '{"key":42}', '{"key":[]}', '{"key":" "}', '{"key":"missing"}']) {
      const response = await receipt(auth.token, body);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ payment: null });
    }
    expect(stripeCalls).toHaveLength(1);
  });

  it.each(["release", "lift"] as const)("refuses %s on a hold without a booking", async (action) => {
    const { hold, proposal, settle, stripeCalls } = await paymentFixture();
    expect(await (await hold(proposal.id, 15_000)).json()).toMatchObject({ ok: true });
    const at = Date.parse(proposal.startsAt) + (action === "release" ? 30 * 60_000 : -1);
    expect(await settle(action, "expert", at)).toEqual(refused);
    expect(stripeCalls).toHaveLength(1);
  });

  it("only lets the expert release at session end and reuses that receipt on retry", async () => {
    const { settle, stripeCalls, end } = await bookedPayment();
    expect(await settle("release", "expert", end - 1)).toEqual(refused);
    expect(await settle("release", "buyer", end)).toEqual(refused);
    expect(stripeCalls).toHaveLength(1);
    const receipt = { ok: true, payment: { key: "prop-1", amountCents: 15_000, state: "released", standIn: false } };
    expect(await settle("release", "expert", end)).toEqual(receipt);
    expect(await settle("release", "expert", end + 1)).toEqual(receipt);
    expect(stripeCalls).toHaveLength(2);
    expect(stripeCalls[1].url).toMatch(/\/pi_123\/capture$/);
  });

  it.each(["buyer", "expert"] as const)("lets the %s cancel just before the start and retry once", async (actor) => {
    const { settle, stripeCalls, start } = await bookedPayment();
    const receipt = { ok: true, payment: { key: "prop-1", amountCents: 15_000, state: "lifted", standIn: false } };
    expect(await settle("lift", actor, start - 1)).toEqual(receipt);
    expect(await settle("lift", actor, start - 1)).toEqual(receipt);
    expect(stripeCalls).toHaveLength(2);
    expect(stripeCalls[1].url).toMatch(/\/pi_123\/cancel$/);
  });

  it.each(["buyer", "expert"] as const)("refuses a new cancellation by the %s at session start", async (actor) => {
    const { settle, stripeCalls, start } = await bookedPayment();
    expect(await settle("lift", actor, start)).toEqual(refused);
    expect(stripeCalls).toHaveLength(1);
  });

  it("keeps an authorization held after a partial capture event and preserves its final decision", async () => {
    const { hold, app, released, db } = await paymentFixture();
    await hold("prop-1", 15_000);
    const event = async (type: string, object: typeof released) => {
      const payload = JSON.stringify({ type, data: { object } });
      const timestamp = Date.parse("2026-12-07T12:00:00.000Z") / 1000;
      const signature = await signWebhook("whsec_test_secret", timestamp, payload);
      const response = await app(new Request("https://api.example/api/webhooks/stripe", {
        method: "POST", headers: { "stripe-signature": signature }, body: payload,
      }));
      expect(response.status).toBe(200);
      return db.prepare(
        "SELECT stripe_intent_id, amount_cents, state, buyer_id FROM payment_intents WHERE key = ?",
      ).bind("prop-1").first();
    };

    const partial = { ...released, amount_received: 10 };
    expect(await event("payment_intent.succeeded", partial)).toMatchObject({ state: "held" });
    expect(await event("payment_intent.succeeded", released)).toMatchObject({ state: "released" });
    const late = { ...released, status: "canceled", amount_received: 0 };
    expect(await event("payment_intent.canceled", late)).toMatchObject({ state: "released" });
  });

  it("creates Stripe manual-capture PaymentIntents, verifies webhook signatures, and validates LLM tags", async () => {
    const { app, auth, db, hold, proposal, released, stripeCalls } = await paymentFixture();
    const held = await (await hold("prop-1", 15_000)).json();
    expect(held).toEqual({ ok: true, payment: { key: "prop-1", amountCents: 15_000, state: "held", standIn: false } });
    expect(stripeCalls).toHaveLength(1);
    const params = new URLSearchParams(stripeCalls[0].body);
    expect(params.get("capture_method")).toBe("manual");
    expect(params.get("customer")).toBe("cus_buyer");
    expect(params.get("payment_method")).toBe("pm_buyer");
    expect(params.get("confirm")).toBe("true");

    const saved = () => db.prepare(
      "SELECT stripe_intent_id, amount_cents, state, buyer_id FROM payment_intents WHERE key = ?",
    ).bind("prop-1").first();
    // Bad webhook signature rejected.
    const payload = JSON.stringify({ type: "payment_intent.succeeded", data: { object: released } });
    const badHook = await app(new Request("https://api.example/api/webhooks/stripe", {
      method: "POST",
      headers: { "stripe-signature": "t=1700000000,v1=deadbeef" },
      body: payload,
    }));
    expect(badHook.status).toBe(400);
    expect(await saved()).toMatchObject({ state: "held", buyer_id: proposal.buyerId });

    // Valid webhook updates payment state to released.
    const ts = Date.parse("2026-12-07T12:00:00.000Z") / 1000;
    const sig = await signWebhook("whsec_test_secret", ts, payload);
    const okHook = await app(new Request("https://api.example/api/webhooks/stripe", {
      method: "POST",
      headers: { "stripe-signature": sig },
      body: payload,
    }));
    expect(okHook.status).toBe(200);
    expect(await saved()).toMatchObject({ state: "released", stripe_intent_id: released.id, amount_cents: released.amount });

    // Unlisted Origin does not get reflected when ALLOWED_ORIGIN is configured.
    const corsApp = createWorkerHandler({ DB: db, SESSION_SECRET: "test-session-secret-0123456789abcdef", ALLOWED_ORIGIN: "https://agely.dev" });
    const evilCors = await corsApp(new Request("https://api.example/api/auth/current", { headers: { origin: "https://evil.example" } }));
    expect(evilCors.headers.get("access-control-allow-origin")).toBe("https://agely.dev");
    const goodCors = await corsApp(new Request("https://api.example/api/auth/current", { headers: { origin: "https://agely.dev" } }));
    expect(goodCors.headers.get("access-control-allow-origin")).toBe("https://agely.dev");

    // LLM draft ignores hallucinated tags and keeps valid catalogue tags + exampleProblems.
    const drafted = await (await app(new Request("https://api.example/api/agent/draft-profile", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${auth.token}` },
      body: JSON.stringify({ answers: [{ questionId: "work", text: "Oversaw hardware plants for 30 years." }], locale: "en" }),
    }))).json() as { skills: { tag: string }[]; exampleProblems: string[] };
    expect(drafted.skills.map((s) => s.tag)).toEqual(["contract-manufacturing"]);
    expect(drafted.exampleProblems).toEqual(["Negotiated MOQ reduction for first hardware batch."]);
  });
});
