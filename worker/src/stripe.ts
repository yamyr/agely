import type { HoldResult, SettleResult } from "../../src/product/ports";
import { verifyHmacSha256Hex } from "./crypto";
import type { WorkerEnv } from "./env";

const inflightHolds = new WeakMap<object, Map<string, Promise<HoldResult>>>();

function holdMapFor(db: object): Map<string, Promise<HoldResult>> {
  let map = inflightHolds.get(db);
  if (!map) {
    map = new Map();
    inflightHolds.set(db, map);
  }
  return map;
}

async function stripeRequest(
  env: WorkerEnv,
  path: string,
  params: URLSearchParams,
  idempotencyKey?: string,
): Promise<{ readonly status: number; readonly json: Record<string, unknown> }> {
  const secret = env.STRIPE_SECRET_KEY?.trim();
  if (!secret) throw new Error("Missing STRIPE_SECRET_KEY");
  const doFetch = env.fetchImpl ?? fetch;
  const response = await doFetch(`https://api.stripe.com/v1${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: params.toString(),
  });
  const json = (await response.json()) as Record<string, unknown>;
  return { status: response.status, json };
}

export function holdPayment(env: WorkerEnv, key: string, amountCents: number, buyerId: string): Promise<HoldResult> {
  if (!Number.isSafeInteger(amountCents) || amountCents < 1) {
    return Promise.resolve({ ok: false, error: "invalid-amount" });
  }
  const map = holdMapFor(env.DB);
  const existingPromise = map.get(key);
  if (existingPromise) return existingPromise;

  const work = (async (): Promise<HoldResult> => {
    const existing = await env.DB.prepare(
      "SELECT stripe_intent_id, amount_cents, state, buyer_id FROM payment_intents WHERE key = ?",
    )
      .bind(key)
      .first<{ stripe_intent_id: string; amount_cents: number; state: string; buyer_id: string | null }>();

    if (existing !== null) {
      if (existing.amount_cents !== amountCents) return { ok: false, error: "amount-mismatch" };
      return {
        ok: true,
        payment: {
          key,
          amountCents: existing.amount_cents,
          state: existing.state as "held" | "released" | "lifted",
          standIn: false,
        },
      };
    }

    const savedMethod = await env.DB.prepare(
      "SELECT stripe_customer_id, stripe_payment_method_id FROM buyer_payment_methods WHERE account_id = ?",
    )
      .bind(buyerId)
      .first<{ stripe_customer_id: string; stripe_payment_method_id: string | null }>();

    const params = new URLSearchParams({
      amount: String(amountCents),
      currency: "usd",
      capture_method: "manual",
      "metadata[agely_key]": key,
    });
    if (savedMethod?.stripe_customer_id) params.set("customer", savedMethod.stripe_customer_id);
    if (savedMethod?.stripe_payment_method_id) {
      params.set("payment_method", savedMethod.stripe_payment_method_id);
      params.set("confirm", "true");
      params.set("off_session", "true");
    }

    let stripeRes: { readonly status: number; readonly json: Record<string, unknown> };
    try {
      stripeRes = await stripeRequest(env, "/payment_intents", params, `agely-hold-${key}`);
    } catch {
      return { ok: false, error: "unavailable" };
    }

    if (stripeRes.status >= 400 || typeof stripeRes.json.id !== "string") {
      const errObj = stripeRes.json.error as { code?: string } | undefined;
      return {
        ok: false,
        error: errObj?.code === "card_declined" || stripeRes.status === 402 ? "declined" : "unavailable",
      };
    }

    const nowIso = new Date(env.now?.() ?? Date.now()).toISOString();
    await env.DB.prepare(
      "INSERT OR REPLACE INTO payment_intents (key, stripe_intent_id, amount_cents, state, buyer_id, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
      .bind(key, stripeRes.json.id, amountCents, "held", buyerId, nowIso)
      .run();

    return { ok: true, payment: { key, amountCents, state: "held", standIn: false } };
  })();

  map.set(key, work);
  work.finally(() => map.delete(key));
  return work;
}

export async function settlePayment(env: WorkerEnv, key: string, target: "released" | "lifted"): Promise<SettleResult> {
  const existing = await env.DB.prepare(
    "SELECT stripe_intent_id, amount_cents, state, buyer_id FROM payment_intents WHERE key = ?",
  )
    .bind(key)
    .first<{ stripe_intent_id: string; amount_cents: number; state: string; buyer_id: string | null }>();

  if (existing === null) return { ok: false, error: "not-held" };
  if (existing.state === target) {
    return { ok: true, payment: { key, amountCents: existing.amount_cents, state: target, standIn: false } };
  }
  if (existing.state !== "held") return { ok: false, error: "not-held" };

  const action = target === "released" ? "capture" : "cancel";
  const res = await stripeRequest(env, `/payment_intents/${encodeURIComponent(existing.stripe_intent_id)}/${action}`, new URLSearchParams(), `agely-${action}-${key}`);
  if (res.status >= 400) return { ok: false, error: "not-held" };

  const nowIso = new Date(env.now?.() ?? Date.now()).toISOString();
  await env.DB.prepare(
    "INSERT OR REPLACE INTO payment_intents (key, stripe_intent_id, amount_cents, state, buyer_id, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(key, existing.stripe_intent_id, existing.amount_cents, target, existing.buyer_id, nowIso)
    .run();

  return { ok: true, payment: { key, amountCents: existing.amount_cents, state: target, standIn: false } };
}

export async function createSetupIntent(env: WorkerEnv, accountId: string, email: string): Promise<{ readonly clientSecret: string; readonly customerId: string }> {
  let saved = await env.DB.prepare(
    "SELECT stripe_customer_id, stripe_payment_method_id FROM buyer_payment_methods WHERE account_id = ?",
  )
    .bind(accountId)
    .first<{ stripe_customer_id: string; stripe_payment_method_id: string | null }>();

  if (saved === null) {
    const customerRes = await stripeRequest(
      env,
      "/customers",
      new URLSearchParams({ email, "metadata[agely_account_id]": accountId }),
      `agely-customer-${accountId}`,
    );
    if (customerRes.status >= 400 || typeof customerRes.json.id !== "string") {
      throw new Error("Could not create Stripe customer");
    }
    saved = { stripe_customer_id: customerRes.json.id, stripe_payment_method_id: null };
    await env.DB.prepare(
      "INSERT OR REPLACE INTO buyer_payment_methods (account_id, stripe_customer_id, stripe_payment_method_id, updated_at) VALUES (?, ?, ?, ?)",
    )
      .bind(accountId, saved.stripe_customer_id, null, new Date(env.now?.() ?? Date.now()).toISOString())
      .run();
  }

  const setupRes = await stripeRequest(
    env,
    "/setup_intents",
    new URLSearchParams({ customer: saved.stripe_customer_id, "payment_method_types[]": "card" }),
  );
  if (setupRes.status >= 400 || typeof setupRes.json.client_secret !== "string") {
    throw new Error("Could not create Stripe setup intent");
  }
  return { clientSecret: setupRes.json.client_secret, customerId: saved.stripe_customer_id };
}

export async function handleStripeWebhook(env: WorkerEnv, signatureHeader: string | null, rawBody: string): Promise<boolean> {
  const secret = env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret || !signatureHeader) return false;

  let timestamp = Number.NaN;
  const signatures: string[] = [];
  for (const part of signatureHeader.split(",")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k === "t") timestamp = Number(v);
    else if (k === "v1" && v) signatures.push(v);
  }
  if (!Number.isFinite(timestamp) || signatures.length === 0) return false;

  const nowSec = Math.floor((env.now?.() ?? Date.now()) / 1000);
  if (Math.abs(nowSec - timestamp) > 300) return false;

  let valid = false;
  for (const sig of signatures) {
    if (await verifyHmacSha256Hex(secret, `${timestamp}.${rawBody}`, sig)) {
      valid = true;
      break;
    }
  }
  if (!valid) return false;

  const event = JSON.parse(rawBody) as { type?: string; data?: { object?: { id?: string } } };
  const intentId = event.data?.object?.id;
  if (!intentId) return true;
  const nowIso = new Date(env.now?.() ?? Date.now()).toISOString();

  if (event.type === "payment_intent.succeeded") {
    await env.DB.prepare("UPDATE payment_intents SET state = ?, updated_at = ? WHERE stripe_intent_id = ?")
      .bind("released", nowIso, intentId)
      .run();
  } else if (event.type === "payment_intent.canceled") {
    await env.DB.prepare("UPDATE payment_intents SET state = ?, updated_at = ? WHERE stripe_intent_id = ?")
      .bind("lifted", nowIso, intentId)
      .run();
  }
  return true;
}
