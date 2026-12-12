import type { Locale } from "../../site/i18n/core.js";
import type { InterviewAnswer, ProfileDraft } from "../../src/product/ports";
import { BRIEF, INTERVIEW } from "../../src/product/standins/agent";
import { authenticateSession, extractToken, forgetAccount, issueOtpCode, signOutSession, verifyOtpCode } from "./auth";
import { draftBriefLive, draftProfileLive, suggestPriceLive } from "./agent";
import type { WorkerEnv } from "./env";
import { createMeetingRoom } from "./meetings";
import { applyStoreOps, getEntity, isKind, listEntities, type StoreOp } from "./store";
import { holdForProposal, receiptForProposal, settleForProposal } from "./payments";
import { createSetupIntent, handleStripeWebhook } from "./stripe";

export interface WorkerHandlerOptions {
  /** Defaults to true in production; test harnesses for generic StorePort contract tests may disable. */
  readonly enforceOwnership?: boolean;
}

function corsHeaders(request: Request, env: WorkerEnv): Record<string, string> {
  const origin = request.headers.get("origin");
  const allowedOrigins = (env.ALLOWED_ORIGIN ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  const allowOrigin =
    allowedOrigins.length > 0
      ? origin !== null && allowedOrigins.includes(origin)
        ? origin
        : allowedOrigins[0]!
      : origin ?? "*";
  return {
    "access-control-allow-origin": allowOrigin,
    "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type,authorization",
    vary: "Origin",
  };
}

function jsonResponse(request: Request, env: WorkerEnv, data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...corsHeaders(request, env),
      ...extraHeaders,
    },
  });
}

function sessionCookieHeader(token: string | null, maxAgeSeconds: number): string {
  const value = token === null ? "" : encodeURIComponent(token);
  return `agely_session=${value}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${maxAgeSeconds}`;
}

export function createWorkerHandler(env: WorkerEnv, options: WorkerHandlerOptions = {}) {
  const enforceOwnership = options.enforceOwnership ?? true;

  return async function fetchHandler(request: Request): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      // ---- Stripe Webhook ----
      if (request.method === "POST" && path === "/api/webhooks/stripe") {
        const rawBody = await request.text();
        const ok = await handleStripeWebhook(env, request.headers.get("stripe-signature"), rawBody);
        return jsonResponse(request, env, { received: ok }, ok ? 200 : 400);
      }

      // ---- Auth ----
      if (request.method === "POST" && path === "/api/auth/request-code") {
        const { email } = (await request.json()) as { email?: string };
        return jsonResponse(request, env, await issueOtpCode(env, String(email ?? "")));
      }

      if (request.method === "POST" && path === "/api/auth/confirm-code") {
        const { email, code } = (await request.json()) as { email?: string; code?: string };
        const result = await verifyOtpCode(env, String(email ?? ""), String(code ?? ""));
        if (!result.ok) return jsonResponse(request, env, result);
        return jsonResponse(
          request,
          env,
          result,
          200,
          { "set-cookie": sessionCookieHeader(result.token, 14 * 24 * 60 * 60) },
        );
      }

      if (request.method === "GET" && path === "/api/auth/current") {
        const session = await authenticateSession(env, extractToken(request));
        return jsonResponse(request, env, { accountId: session?.accountId ?? null });
      }

      if (request.method === "POST" && path === "/api/auth/sign-out") {
        await signOutSession(env, extractToken(request));
        return jsonResponse(request, env, { ok: true }, 200, { "set-cookie": sessionCookieHeader(null, 0) });
      }

      if (request.method === "DELETE" && path === "/api/auth/account") {
        const session = await authenticateSession(env, extractToken(request));
        if (session === null) return jsonResponse(request, env, { error: "unauthorized" }, 401);
        await forgetAccount(env, session.accountId);
        return jsonResponse(request, env, { ok: true }, 200, { "set-cookie": sessionCookieHeader(null, 0) });
      }

      // ---- Agent ----
      if (request.method === "GET" && path === "/api/agent/questions") {
        return jsonResponse(request, env, { interview: INTERVIEW, brief: BRIEF });
      }
      if (request.method === "POST" && path === "/api/agent/draft-profile") {
        const body = (await request.json()) as { answers: readonly InterviewAnswer[]; locale?: Locale };
        return jsonResponse(request, env, await draftProfileLive(env, body.answers, body.locale));
      }
      if (request.method === "POST" && path === "/api/agent/suggest-price") {
        const body = (await request.json()) as { profile: ProfileDraft; locale?: Locale };
        return jsonResponse(request, env, await suggestPriceLive(env, body.profile, body.locale));
      }
      if (request.method === "POST" && path === "/api/agent/draft-brief") {
        const body = (await request.json()) as { answers: readonly InterviewAnswer[]; locale?: Locale };
        return jsonResponse(request, env, await draftBriefLive(env, body.answers, body.locale));
      }

      // ---- Authenticated routes (Store, Payments, Meetings) ----
      const session = await authenticateSession(env, extractToken(request));
      if (session === null) {
        return jsonResponse(request, env, { error: "unauthorized" }, 401);
      }

      if (request.method === "POST" && path === "/api/store/transaction") {
        const { ops } = (await request.json()) as { ops: readonly StoreOp[] };
        const result = await applyStoreOps(env, ops, session.accountId, enforceOwnership);
        return result.ok
          ? jsonResponse(request, env, { ok: true })
          : jsonResponse(request, env, { ok: false, error: result.error }, result.status);
      }

      const storeMatch = /^\/api\/store\/([^/]+)(?:\/([^/]+))?$/.exec(path);
      if (storeMatch !== null) {
        const kind = decodeURIComponent(storeMatch[1] ?? "");
        const id = storeMatch[2] ? decodeURIComponent(storeMatch[2]) : null;
        if (!isKind(kind)) return jsonResponse(request, env, { error: "invalid-kind" }, 400);

        if (request.method === "GET" && id !== null) {
          const found = await getEntity(env, kind, id, session.accountId, enforceOwnership);
          return found.status === 403
            ? jsonResponse(request, env, { error: "forbidden" }, 403)
            : jsonResponse(request, env, { entity: found.entity });
        }
        if (request.method === "GET" && id === null) {
          const rawWhere = url.searchParams.get("where");
          const where = rawWhere ? (JSON.parse(rawWhere) as Record<string, unknown>) : {};
          const entities = await listEntities(env, kind, where, session.accountId, enforceOwnership);
          return jsonResponse(request, env, { entities });
        }
        if (request.method === "PUT" && id === null) {
          const { entity } = (await request.json()) as { entity: Record<string, unknown> };
          const result = await applyStoreOps(env, [{ op: "put", kind, entity: entity as never }], session.accountId, enforceOwnership);
          return result.ok
            ? jsonResponse(request, env, { ok: true })
            : jsonResponse(request, env, { ok: false, error: result.error }, result.status);
        }
        if (request.method === "DELETE" && id !== null) {
          const result = await applyStoreOps(env, [{ op: "remove", kind, id }], session.accountId, enforceOwnership);
          return result.ok
            ? jsonResponse(request, env, { ok: true })
            : jsonResponse(request, env, { ok: false, error: result.error }, result.status);
        }
      }

      if (request.method === "POST" && path === "/api/payments/receipt") {
        const body = await request.json().catch(() => null) as { key?: unknown } | null;
        const payment = await receiptForProposal(env, session.accountId, body?.key);
        return jsonResponse(request, env, { payment });
      }
      if (request.method === "POST" && path === "/api/payments/hold") {
        const body = await request.json() as { key?: unknown; amountCents?: unknown } | null;
        const result = await holdForProposal(env, session.accountId, body?.key, body?.amountCents);
        return jsonResponse(request, env, result);
      }
      if (request.method === "POST" && (path === "/api/payments/release" || path === "/api/payments/lift")) {
        const body = await request.json() as { key?: unknown } | null;
        const target = path === "/api/payments/release" ? "released" : "lifted";
        return jsonResponse(request, env, await settleForProposal(env, session.accountId, body?.key, target));
      }
      if (request.method === "POST" && path === "/api/payments/setup") {
        const { email } = (await request.json()) as { email?: string };
        return jsonResponse(request, env, await createSetupIntent(env, session.accountId, String(email ?? "")));
      }

      if (request.method === "POST" && path === "/api/meetings") {
        const { sessionId } = (await request.json()) as { sessionId: string };
        return jsonResponse(request, env, await createMeetingRoom(env, String(sessionId)));
      }

      return jsonResponse(request, env, { error: "not-found" }, 404);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(JSON.stringify({ message: "worker_error", path, error: message }));
      return jsonResponse(request, env, { error: "internal-error" }, 500);
    }
  };
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return createWorkerHandler(env)(request);
  },
};
