import { describe, expect, it } from "vitest";
import { onRequestGet as getStatus } from "./status";
import { onRequestGet as listProfilesHandler, onRequestPost as createProfileHandler } from "./profiles";
import {
  onRequestDelete as deleteProfileHandler,
  onRequestGet as getProfileHandler,
  onRequestPatch as patchProfileHandler,
} from "./profiles/[id]";
import { onRequestPost as createReplyHandler } from "./profiles/[id]/replies";
import type { BoardEnv, D1DatabaseLike, D1PreparedStatementLike } from "./_shared";

interface StoredRow {
  id: string;
  name: string;
  headline: string;
  summary: string;
  years_experience: number;
  location: string;
  skills_json: string;
  contact_note: string;
  manage_token_hash: string;
  created_at: string;
  updated_at: string;
}

interface ReplyRow {
  id: string;
  profile_id: string;
  author_name: string;
  message: string;
  created_at: string;
}

export function makeMemoryD1(): D1DatabaseLike & { readonly profiles: Map<string, StoredRow>; readonly replies: Map<string, ReplyRow> } {
  const profiles = new Map<string, StoredRow>();
  const replies = new Map<string, ReplyRow>();

  function runStatement(sql: string, params: unknown[]): { results: Record<string, unknown>[]; changes: number } {
    const normalized = sql.replace(/\s+/g, " ").trim();
    if (normalized.startsWith("CREATE TABLE IF NOT EXISTS") || normalized.startsWith("CREATE INDEX IF NOT EXISTS")) {
      return { results: [], changes: 0 };
    }
    if (normalized === "SELECT 1 AS ok") {
      return { results: [{ ok: 1 }], changes: 0 };
    }
    if (normalized.startsWith("SELECT p.id, p.name") && normalized.includes("WHERE p.id = ?1")) {
      const id = String(params[0]);
      const p = profiles.get(id);
      if (!p) return { results: [], changes: 0 };
      const count = [...replies.values()].filter((r) => r.profile_id === id).length;
      return { results: [{ ...p, reply_count: count }], changes: 0 };
    }
    if (normalized.startsWith("SELECT p.id, p.name")) {
      const rows = [...profiles.values()]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((p) => ({
          ...p,
          reply_count: [...replies.values()].filter((r) => r.profile_id === p.id).length,
        }));
      return { results: rows, changes: 0 };
    }
    if (normalized.startsWith("SELECT id, profile_id, author_name, message, created_at FROM board_replies WHERE profile_id = ?1")) {
      const profileId = String(params[0]);
      const rows = [...replies.values()]
        .filter((r) => r.profile_id === profileId)
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((r) => ({ ...r }));
      return { results: rows, changes: 0 };
    }
    if (normalized.startsWith("INSERT INTO board_profiles")) {
      const [id, name, headline, summary, years_experience, location, skills_json, contact_note, manage_token_hash, created_at, updated_at] = params;
      profiles.set(String(id), {
        id: String(id),
        name: String(name),
        headline: String(headline),
        summary: String(summary),
        years_experience: Number(years_experience),
        location: String(location),
        skills_json: String(skills_json),
        contact_note: String(contact_note),
        manage_token_hash: String(manage_token_hash),
        created_at: String(created_at),
        updated_at: String(updated_at),
      });
      return { results: [], changes: 1 };
    }
    if (normalized === "SELECT manage_token_hash FROM board_profiles WHERE id = ?1") {
      const row = profiles.get(String(params[0]));
      return { results: row ? [{ manage_token_hash: row.manage_token_hash }] : [], changes: 0 };
    }
    if (normalized === "SELECT id FROM board_profiles WHERE id = ?1") {
      const row = profiles.get(String(params[0]));
      return { results: row ? [{ id: row.id }] : [], changes: 0 };
    }
    if (normalized.startsWith("UPDATE board_profiles SET")) {
      const [name, headline, summary, years_experience, location, skills_json, contact_note, updated_at, id] = params;
      const existing = profiles.get(String(id));
      if (!existing) return { results: [], changes: 0 };
      profiles.set(String(id), {
        ...existing,
        name: String(name),
        headline: String(headline),
        summary: String(summary),
        years_experience: Number(years_experience),
        location: String(location),
        skills_json: String(skills_json),
        contact_note: String(contact_note),
        updated_at: String(updated_at),
      });
      return { results: [], changes: 1 };
    }
    if (normalized === "DELETE FROM board_replies WHERE profile_id = ?1") {
      const id = String(params[0]);
      let changes = 0;
      for (const [replyId, reply] of replies.entries()) {
        if (reply.profile_id === id) {
          replies.delete(replyId);
          changes += 1;
        }
      }
      return { results: [], changes };
    }
    if (normalized === "DELETE FROM board_profiles WHERE id = ?1") {
      const deleted = profiles.delete(String(params[0]));
      return { results: [], changes: deleted ? 1 : 0 };
    }
    if (normalized.startsWith("INSERT INTO board_replies")) {
      const [id, profile_id, author_name, message, created_at] = params;
      replies.set(String(id), {
        id: String(id),
        profile_id: String(profile_id),
        author_name: String(author_name),
        message: String(message),
        created_at: String(created_at),
      });
      return { results: [], changes: 1 };
    }
    throw new Error(`Unexpected SQL in test double: ${normalized}`);
  }

  function makeStatement(sql: string, params: unknown[] = []): D1PreparedStatementLike & { sql: string; params: unknown[] } {
    return {
      sql,
      params,
      bind(...values: unknown[]) {
        return makeStatement(sql, values);
      },
      async all<T = Record<string, unknown>>() {
        const out = runStatement(sql, params);
        return { results: out.results as T[], success: true, meta: { changes: out.changes } };
      },
      async first<T = Record<string, unknown>>() {
        const out = runStatement(sql, params);
        return (out.results[0] as T | undefined) ?? null;
      },
      async run() {
        const out = runStatement(sql, params);
        return { success: true, meta: { changes: out.changes } };
      },
    };
  }

  return {
    profiles,
    replies,
    prepare(sql: string) {
      return makeStatement(sql);
    },
    async batch(statements: readonly D1PreparedStatementLike[]) {
      const results = [];
      for (const stmt of statements) {
        results.push(await stmt.run());
      }
      return results;
    },
  };
}

function makeContext<P extends Record<string, string> = Record<string, string>>(
  url: string,
  init: RequestInit = {},
  env: BoardEnv = {},
  params: P = {} as P,
) {
  return {
    request: new Request(url, init),
    env,
    params,
  };
}

const validBody = {
  name: "Margaret Okafor",
  headline: "34 years in manufacturing procurement",
  summary: "Tooling ownership and supplier contract reviews.",
  yearsExperience: 34,
  location: "Columbus, Ohio",
  skills: [{ id: "s1", tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "Minimum orders and tooling.", source: { kind: "interview", turn: 1 } }],
  contactNote: "Leave a reply below",
};

describe("Cloudflare Pages Functions /api/board", () => {
  it("reports connected=false cleanly when DB is missing and 503 on data endpoints", async () => {
    const statusRes = await getStatus(makeContext("https://agely.dev/api/board/status"));
    expect(statusRes.status).toBe(200);
    expect(await statusRes.json()).toEqual({ connected: false, reason: "no-database" });

    const listRes = await listProfilesHandler(makeContext("https://agely.dev/api/board/profiles"));
    expect(listRes.status).toBe(503);
    expect(await listRes.json()).toEqual({ error: "unavailable" });
  });

  it("reports connected=true when DB is bound and passes CRUD + token authorization + advice checks", async () => {
    const db = makeMemoryD1();
    const env: BoardEnv = { DB: db };

    const statusRes = await getStatus(makeContext("https://agely.dev/api/board/status", {}, env));
    expect(statusRes.status).toBe(200);
    expect(await statusRes.json()).toEqual({ connected: true });

    const createRes = await createProfileHandler(
      makeContext("https://agely.dev/api/board/profiles", { method: "POST", body: JSON.stringify(validBody) }, env),
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { profile: { id: string; name: string }; manageToken: string };
    expect(created.profile.name).toBe("Margaret Okafor");
    expect(created.manageToken.length).toBeGreaterThanOrEqual(16);

    // Token is stored hashed, never in plain text.
    const storedRow = db.profiles.get(created.profile.id);
    expect(storedRow).toBeDefined();
    expect(storedRow?.manage_token_hash).not.toBe(created.manageToken);
    expect(storedRow?.manage_token_hash).toMatch(/^[a-f0-9]{64}$/);

    // Restricted advice rejected.
    const badRes = await createProfileHandler(
      makeContext(
        "https://agely.dev/api/board/profiles",
        { method: "POST", body: JSON.stringify({ ...validBody, headline: "Offering legal advice on lawsuits" }) },
        env,
      ),
    );
    expect(badRes.status).toBe(400);
    expect(await badRes.json()).toEqual({ error: "restricted-advice", category: "legal" });

    // List and filter.
    const listRes = await listProfilesHandler(makeContext("https://agely.dev/api/board/profiles?tag=contract-manufacturing&search=columbus", {}, env));
    expect(listRes.status).toBe(200);
    const listed = (await listRes.json()) as { profiles: Array<{ id: string; replyCount: number }> };
    expect(listed.profiles).toHaveLength(1);
    expect("manageTokenHash" in listed.profiles[0]!).toBe(false);

    // Add reply.
    const replyRes = await createReplyHandler(
      makeContext(
        `https://agely.dev/api/board/profiles/${created.profile.id}/replies`,
        { method: "POST", body: JSON.stringify({ authorName: "Dev Patel", message: "Who owns the moulds?" }) },
        env,
        { id: created.profile.id },
      ),
    );
    expect(replyRes.status).toBe(201);

    // Get thread with reply.
    const getRes = await getProfileHandler(
      makeContext(`https://agely.dev/api/board/profiles/${created.profile.id}`, {}, env, { id: created.profile.id }),
    );
    expect(getRes.status).toBe(200);
    const thread = (await getRes.json()) as { profile: { replyCount: number }; replies: Array<{ authorName: string }> };
    expect(thread.profile.replyCount).toBe(1);
    expect(thread.replies[0]?.authorName).toBe("Dev Patel");

    // Unauthorized patch/delete rejected.
    const unauthPatch = await patchProfileHandler(
      makeContext(
        `https://agely.dev/api/board/profiles/${created.profile.id}`,
        { method: "PATCH", headers: { "X-Manage-Token": "wrong" }, body: JSON.stringify({ ...validBody, headline: "New" }) },
        env,
        { id: created.profile.id },
      ),
    );
    expect(unauthPatch.status).toBe(401);

    // Authorized patch succeeds.
    const okPatch = await patchProfileHandler(
      makeContext(
        `https://agely.dev/api/board/profiles/${created.profile.id}`,
        { method: "PATCH", headers: { "X-Manage-Token": created.manageToken }, body: JSON.stringify({ ...validBody, headline: "Procurement mentor" }) },
        env,
        { id: created.profile.id },
      ),
    );
    expect(okPatch.status).toBe(200);
    expect(((await okPatch.json()) as { profile: { headline: string } }).profile.headline).toBe("Procurement mentor");

    // Authorized delete cascades replies.
    const okDelete = await deleteProfileHandler(
      makeContext(
        `https://agely.dev/api/board/profiles/${created.profile.id}`,
        { method: "DELETE", headers: { "X-Manage-Token": created.manageToken } },
        env,
        { id: created.profile.id },
      ),
    );
    expect(okDelete.status).toBe(200);
    expect(db.profiles.size).toBe(0);
    expect(db.replies.size).toBe(0);
  });
});
