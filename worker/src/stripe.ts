import type { HoldResult, SettleResult } from "../../src/product/ports";
import { verifyHmacSha256Hex } from "./crypto";
import type { WorkerEnv } from "./env";

interface PendingHold {
  readonly buyerId: string;
  readonly amountCents: number;
  readonly work: Promise<HoldResult>;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const inflightHolds = new WeakMap<object, Map<string, PendingHold>>();

function holdMapFor(db: object): Map<string, PendingHold> {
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
  const json: unknown = await response.json();
  if (!isObject(json)) throw new Error("Invalid Stripe response");
  return { status: response.status, json };
}

interface StoredIntent {
  readonly stripe_intent_id: string;
  readonly amount_cents: number;
  readonly state: string;
  readonly buyer_id: string | null;
}

type Settlement = "released" | "lifted";
const unavailable = { ok: false, error: "unavailable" } as const;
const notHeld = { ok: false, error: "not-held" } as const;

function storedIntent(env: WorkerEnv, key: string): Promise<StoredIntent | null> {
  return env.DB.prepare(
    "SELECT stripe_intent_id, amount_cents, state, buyer_id FROM payment_intents WHERE key = ?",
  ).bind(key).first<StoredIntent>();
}

function storedReceipt(row: StoredIntent, key: string, amountCents: number, buyerId: string): HoldResult {
  if (row.buyer_id !== buyerId || typeof row.stripe_intent_id !== "string" || !row.stripe_intent_id.trim()) return unavailable;
  if (row.amount_cents !== amountCents) return { ok: false, error: "amount-mismatch" };
  const state = row.state;
  if (state !== "held" && state !== "released" && state !== "lifted") return unavailable;
  return { ok: true, payment: { key, amountCents, state, standIn: false } };
}

export async function readStoredReceipt(env: WorkerEnv, key: string, amountCents: number, buyerId: string): Promise<HoldResult> {
  const row = await storedIntent(env, key);
  return row ? storedReceipt(row, key, amountCents, buyerId) : unavailable;
}

function matchesIntent(body: Record<string, unknown>, key: string, amountCents: number): boolean {
  return typeof body.id === "string" && body.id.trim().length > 0
    && body.amount === amountCents && body.currency === "usd" && body.capture_method === "manual"
    && isObject(body.metadata) && body.metadata.agely_key === key;
}

export async function holdPayment(
  env: WorkerEnv, key: string, amountCents: number, buyerId: string, allowCreate = true,
): Promise<HoldResult> {
  if (!Number.isSafeInteger(amountCents) || amountCents < 1) return { ok: false, error: "invalid-amount" };
  if (!key.trim() || !buyerId.trim()) return unavailable;
  if (!allowCreate) return readStoredReceipt(env, key, amountCents, buyerId);
  const map = holdMapFor(env.DB);
  const pending = map.get(key);
  if (pending) {
    if (pending.buyerId !== buyerId) return unavailable;
    if (pending.amountCents !== amountCents) return { ok: false, error: "amount-mismatch" };
    return pending.work;
  }

  const work = createOrReuseHold(env, key, amountCents, buyerId).finally(() => map.delete(key));
  map.set(key, { buyerId, amountCents, work });
  return work;
}

async function createOrReuseHold(env: WorkerEnv, key: string, amountCents: number, buyerId: string): Promise<HoldResult> {
  const existing = await storedIntent(env, key);
  if (existing) return storedReceipt(existing, key, amountCents, buyerId);

  const saved = await env.DB.prepare(
    "SELECT stripe_customer_id, stripe_payment_method_id FROM buyer_payment_methods WHERE account_id = ?",
  ).bind(buyerId).first<{ stripe_customer_id: string; stripe_payment_method_id: string | null }>();
  if (!saved?.stripe_customer_id.trim() || !saved.stripe_payment_method_id?.trim()) return unavailable;

  const params = new URLSearchParams({
    amount: String(amountCents),
    currency: "usd",
    capture_method: "manual",
    "metadata[agely_key]": key,
    customer: saved.stripe_customer_id,
    payment_method: saved.stripe_payment_method_id,
    confirm: "true",
    off_session: "true",
  });
  const response = await stripeRequest(env, "/payment_intents", params, `agely-hold-${key}`).catch(() => null);
  if (!response) return unavailable;
  const { json, status } = response;
  if (status < 200 || status >= 300) {
    const declined = status === 402 || (isObject(json.error) && json.error.code === "card_declined");
    return declined ? { ok: false, error: "declined" } : unavailable;
  }
  if (!matchesIntent(json, key, amountCents) || json.status !== "requires_capture"
    || json.amount_capturable !== amountCents || json.amount_received !== 0
    || json.customer !== saved.stripe_customer_id || json.payment_method !== saved.stripe_payment_method_id) {
    return unavailable;
  }

  // Another Worker may have completed this proposal while the provider request was in flight.
  const result = await env.DB.prepare(
    "INSERT INTO payment_intents (key, stripe_intent_id, amount_cents, state, buyer_id, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(key) DO NOTHING",
  ).bind(key, json.id, amountCents, "held", buyerId, new Date(env.now?.() ?? Date.now()).toISOString()).run();
  if (result.meta.changes === 1) return { ok: true, payment: { key, amountCents, state: "held", standIn: false } };
  const row = await storedIntent(env, key);
  return row && row.stripe_intent_id === json.id ? storedReceipt(row, key, amountCents, buyerId) : unavailable;
}

// Provider responses and asynchronous events must agree on the same intent and final amount.
async function recordSettlement(
  env: WorkerEnv, key: string, existing: StoredIntent, target: Settlement, body: Record<string, unknown>,
): Promise<boolean> {
  const capture = target === "released";
  if (existing.state !== "held" || body.id !== existing.stripe_intent_id
    || !matchesIntent(body, key, existing.amount_cents) || body.amount_capturable !== 0
    || body.status !== (capture ? "succeeded" : "canceled")
    || body.amount_received !== (capture ? existing.amount_cents : 0)) return false;

  const result = await env.DB.prepare(
    "UPDATE payment_intents SET state = ?, updated_at = ? WHERE key = ? AND stripe_intent_id = ? AND state = 'held'",
  ).bind(target, new Date(env.now?.() ?? Date.now()).toISOString(), key, existing.stripe_intent_id).run();
  if (result.meta.changes === 1) return true;
  const row = await storedIntent(env, key);
  return row?.state === target && row.stripe_intent_id === existing.stripe_intent_id;
}

export async function settlePayment(
  env: WorkerEnv, key: string, target: Settlement,
  expected: { buyerId: string; amountCents: number; canStart: () => boolean },
): Promise<SettleResult> {
  const existing = await storedIntent(env, key);
  if (!existing || !existing.stripe_intent_id.trim() || !Number.isSafeInteger(existing.amount_cents)
    || existing.amount_cents < 1 || existing.buyer_id !== expected.buyerId
    || existing.amount_cents !== expected.amountCents) return notHeld;
  if (existing.state !== target) {
    // Check the deadline after the last database read and just before starting a new operation.
    if (existing.state !== "held" || !expected.canStart()) return notHeld;
    const action = target === "released" ? "capture" : "cancel";
    const path = `/payment_intents/${encodeURIComponent(existing.stripe_intent_id)}/${action}`;
    const res = await stripeRequest(env, path, new URLSearchParams(), `agely-${action}-${key}`).catch(() => null);
    if (!res || res.status < 200 || res.status >= 300
      || !await recordSettlement(env, key, existing, target, res.json)) return notHeld;
  }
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

  const event: unknown = JSON.parse(rawBody);
  if (!isObject(event) || !isObject(event.data) || !isObject(event.data.object)) return true;
  if (event.type !== "payment_intent.succeeded" && event.type !== "payment_intent.canceled") return true;
  const body = event.data.object;
  const key = isObject(body.metadata) ? body.metadata.agely_key : null;
  if (typeof key !== "string" || !key.trim()) return true;
  const existing = await storedIntent(env, key);
  if (existing) {
    const target = event.type === "payment_intent.succeeded" ? "released" : "lifted";
    await recordSettlement(env, key, existing, target, body);
  }
  return true;
}
