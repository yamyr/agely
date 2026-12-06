import type { ConfirmCodeResult, RequestCodeResult } from "../../src/product/ports";
import { hmacSha256Hex, randomHex, randomOtpCode, sha256Hex, timingSafeStringEqual, verifyHmacSha256Hex } from "./crypto";
import type { WorkerEnv } from "./env";

const OTP_TTL_MS = 10 * 60_000;
const SESSION_TTL_MS = 14 * 24 * 60 * 60_000;
const EMAIL_RE = /^\S+@\S+\.\S+$/;

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

function requireSecret(env: WorkerEnv): string {
  const secret = env.SESSION_SECRET?.trim();
  if (!secret) throw new Error("Missing SESSION_SECRET");
  return secret;
}

async function sendOtpEmail(env: WorkerEnv, to: string, code: string): Promise<void> {
  env.onOtpIssued?.(to, code);
  const apiKey = env.EMAIL_API_KEY?.trim();
  if (!apiKey) return;
  const doFetch = env.fetchImpl ?? fetch;
  const from = env.EMAIL_FROM?.trim() || "Agely <no-reply@agely.dev>";
  const response = await doFetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Your Agely sign-in code",
      text: `Your six-digit Agely sign-in code is ${code}. It expires in 10 minutes.`,
    }),
  });
  if (!response.ok) {
    throw new Error(`Email delivery failed (${response.status})`);
  }
}

export async function issueOtpCode(env: WorkerEnv, rawEmail: string): Promise<RequestCodeResult> {
  const email = normalizeEmail(rawEmail);
  if (!EMAIL_RE.test(email)) return { ok: false, error: "invalid-email" };

  const now = env.now?.() ?? Date.now();
  const code = randomOtpCode();
  const salt = randomHex(16);
  const codeHash = await sha256Hex(`${salt}:${email}:${code}`);

  await env.DB.prepare(
    "INSERT OR REPLACE INTO auth_codes (email, code_hash, salt, expires_at, used_at) VALUES (?, ?, ?, ?, ?)",
  )
    .bind(email, codeHash, salt, now + OTP_TTL_MS, null)
    .run();

  await sendOtpEmail(env, email, code);
  return { ok: true };
}

export async function verifyOtpCode(
  env: WorkerEnv,
  rawEmail: string,
  rawCode: string,
): Promise<
  | (Extract<ConfirmCodeResult, { ok: true }> & { readonly token: string })
  | Extract<ConfirmCodeResult, { ok: false }>
> {
  const email = normalizeEmail(rawEmail);
  const code = rawCode.trim();
  const now = env.now?.() ?? Date.now();
  const row = await env.DB.prepare(
    "SELECT code_hash, salt, expires_at, used_at FROM auth_codes WHERE email = ?",
  )
    .bind(email)
    .first<{ code_hash: string; salt: string; expires_at: number; used_at: number | null }>();

  if (row === null) return { ok: false, error: "wrong-code" };
  if (row.used_at !== null) return { ok: false, error: "used" };
  if (now >= row.expires_at) return { ok: false, error: "expired" };

  const expectedHash = await sha256Hex(`${row.salt}:${email}:${code}`);
  if (!(await timingSafeStringEqual(expectedHash, row.code_hash))) {
    return { ok: false, error: "wrong-code" };
  }

  const marked = await env.DB.prepare("UPDATE auth_codes SET used_at = ? WHERE email = ? AND used_at IS NULL")
    .bind(now, email)
    .run();
  if (marked.meta.changes === 0) return { ok: false, error: "used" };

  let account = await env.DB.prepare("SELECT account_id FROM auth_accounts WHERE email = ?")
    .bind(email)
    .first<{ account_id: string }>();

  if (account === null) {
    const accountId = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO auth_accounts (email, account_id, created_at) VALUES (?, ?, ?)")
      .bind(email, accountId, new Date(now).toISOString())
      .run();
    account = { account_id: accountId };
  }

  const sessionId = randomHex(24);
  await env.DB.prepare("INSERT INTO auth_sessions (id, account_id, expires_at) VALUES (?, ?, ?)")
    .bind(sessionId, account.account_id, now + SESSION_TTL_MS)
    .run();

  const sig = await hmacSha256Hex(requireSecret(env), sessionId);
  return {
    ok: true,
    accountId: account.account_id,
    email,
    token: `${sessionId}.${sig}`,
  };
}

export function extractToken(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    const bearer = auth.slice(7).trim();
    if (bearer !== "") return bearer;
  }
  const cookie = request.headers.get("cookie") ?? "";
  for (const part of cookie.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === "agely_session") return decodeURIComponent(rest.join("="));
  }
  return null;
}

export async function authenticateSession(
  env: WorkerEnv,
  token: string | null,
): Promise<{ readonly sessionId: string; readonly accountId: string } | null> {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const sessionId = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!sessionId || !sig) return null;
  if (!(await verifyHmacSha256Hex(requireSecret(env), sessionId, sig))) return null;

  const now = env.now?.() ?? Date.now();
  const row = await env.DB.prepare("SELECT account_id, expires_at FROM auth_sessions WHERE id = ?")
    .bind(sessionId)
    .first<{ account_id: string; expires_at: number }>();
  if (row === null || now >= row.expires_at) return null;
  return { sessionId, accountId: row.account_id };
}

export async function signOutSession(env: WorkerEnv, token: string | null): Promise<void> {
  const session = await authenticateSession(env, token);
  if (session === null) return;
  await env.DB.prepare("DELETE FROM auth_sessions WHERE id = ?").bind(session.sessionId).run();
}

export async function forgetAccount(env: WorkerEnv, accountId: string): Promise<void> {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM auth_accounts WHERE account_id = ?").bind(accountId),
    env.DB.prepare("DELETE FROM auth_sessions WHERE account_id = ?").bind(accountId),
  ]);
}
