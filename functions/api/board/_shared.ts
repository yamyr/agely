import type {
  BoardProfile,
  BoardReply,
  BoardSkill,
  CreateBoardProfileInput,
  CreateReplyInput,
} from "../../../src/product/model/boardTypes";
import {
  constantTimeEqual,
  hashToken,
  validateProfileInput,
  validateReplyInput,
} from "../../../src/product/model/boardValidation";

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  all<T = Record<string, unknown>>(): Promise<{ readonly results: T[]; readonly success: boolean; readonly meta: unknown }>;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run(): Promise<{ readonly success: boolean; readonly meta: { readonly changes?: number } }>;
}

export interface D1DatabaseLike {
  prepare(sql: string): D1PreparedStatementLike;
  batch(statements: readonly D1PreparedStatementLike[]): Promise<unknown[]>;
}

export interface BoardEnv {
  readonly DB?: D1DatabaseLike;
  readonly now?: () => Date;
}

export interface FunctionContext<P extends Record<string, string> = Record<string, string>> {
  readonly request: Request;
  readonly env: BoardEnv;
  readonly params: P;
}

export interface ProfileRow {
  readonly id: string;
  readonly name: string;
  readonly headline: string;
  readonly summary: string;
  readonly years_experience: number;
  readonly location: string;
  readonly skills_json: string;
  readonly contact_note: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly reply_count: number;
}

export interface ReplyRow {
  readonly id: string;
  readonly profile_id: string;
  readonly author_name: string;
  readonly message: string;
  readonly created_at: string;
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export function validationErrorJson(failure: {
  readonly error: string;
  readonly category?: string;
  readonly field?: string;
}): Response {
  return json(
    {
      error: failure.error,
      ...(failure.category === undefined ? {} : { category: failure.category }),
      ...(failure.field === undefined ? {} : { field: failure.field }),
    },
    400,
  );
}

export function dbOrUnavailable(env: BoardEnv): D1DatabaseLike | Response {
  return env.DB ?? json({ error: "unavailable" }, 503);
}

function parseSkillsJson(raw: string): BoardSkill[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is BoardSkill => item !== null && typeof item === "object");
  } catch {
    return [];
  }
}

export function rowToProfile(row: ProfileRow): BoardProfile {
  return {
    id: row.id,
    name: row.name,
    headline: row.headline,
    summary: row.summary,
    yearsExperience: Number(row.years_experience) || 0,
    location: row.location,
    skills: parseSkillsJson(row.skills_json),
    contactNote: row.contact_note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    replyCount: Number(row.reply_count) || 0,
    selfDeclared: true,
  };
}

export function rowToReply(row: ReplyRow): BoardReply {
  return {
    id: row.id,
    profileId: row.profile_id,
    authorName: row.author_name,
    message: row.message,
    createdAt: row.created_at,
  };
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const data: unknown = await request.json();
    if (data === null || typeof data !== "object" || Array.isArray(data)) return null;
    return data as Record<string, unknown>;
  } catch {
    return null;
  }
}

function parseSkill(raw: unknown, index: number): BoardSkill | null {
  if (raw === null || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.label !== "string") return null;
  const sourceObj = obj.source;
  let source: BoardSkill["source"] = { kind: "added" };
  if (sourceObj !== null && typeof sourceObj === "object") {
    const kind = (sourceObj as Record<string, unknown>).kind;
    const turn = (sourceObj as Record<string, unknown>).turn;
    if (kind === "interview" && typeof turn === "number" && Number.isInteger(turn) && turn >= 0) {
      source = { kind: "interview", turn };
    } else if (kind === "edited") {
      source = { kind: "edited" };
    }
  }
  return {
    id: typeof obj.id === "string" && obj.id.trim() !== "" ? obj.id : `skill-${index + 1}`,
    tag: typeof obj.tag === "string" && obj.tag.trim() !== "" ? obj.tag : "custom",
    label: obj.label,
    description: typeof obj.description === "string" ? obj.description : "",
    source,
  };
}

export function parseAndValidateProfile(body: Record<string, unknown>) {
  if (
    typeof body.name !== "string" ||
    typeof body.headline !== "string" ||
    typeof body.summary !== "string" ||
    typeof body.yearsExperience !== "number" ||
    typeof body.location !== "string" ||
    typeof body.contactNote !== "string" ||
    !Array.isArray(body.skills)
  ) {
    return { ok: false as const, error: "invalid-profile" as const };
  }
  const skills: BoardSkill[] = [];
  for (let i = 0; i < body.skills.length; i += 1) {
    const parsed = parseSkill(body.skills[i], i);
    if (parsed === null) return { ok: false as const, error: "invalid-profile" as const };
    skills.push(parsed);
  }
  const input: CreateBoardProfileInput = {
    name: body.name,
    headline: body.headline,
    summary: body.summary,
    yearsExperience: body.yearsExperience,
    location: body.location,
    skills,
    contactNote: body.contactNote,
  };
  return validateProfileInput(input);
}

export function parseAndValidateReply(body: Record<string, unknown>) {
  if (typeof body.authorName !== "string" || typeof body.message !== "string") {
    return { ok: false as const, error: "invalid-reply" as const };
  }
  const input: CreateReplyInput = { authorName: body.authorName, message: body.message };
  return validateReplyInput(input);
}

export async function authorizeProfileManage(
  db: D1DatabaseLike,
  id: string,
  request: Request,
): Promise<{ readonly ok: true } | { readonly ok: false; readonly response: Response }> {
  const existing = await db
    .prepare("SELECT manage_token_hash FROM board_profiles WHERE id = ?1")
    .bind(id)
    .first<{ manage_token_hash: string }>();
  if (existing === null) return { ok: false, response: json({ error: "not-found" }, 404) };
  const token = request.headers.get("X-Manage-Token")?.trim() ?? "";
  if (token === "") return { ok: false, response: json({ error: "unauthorized" }, 401) };
  const providedHash = await hashToken(token);
  if (!constantTimeEqual(existing.manage_token_hash, providedHash)) {
    return { ok: false, response: json({ error: "unauthorized" }, 401) };
  }
  return { ok: true };
}

const initializedDbs = new WeakSet<D1DatabaseLike>();

export async function ensureBoardSchema(db: D1DatabaseLike): Promise<void> {
  if (initializedDbs.has(db)) return;
  await db.batch([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS board_profiles (
         id TEXT PRIMARY KEY,
         name TEXT NOT NULL,
         headline TEXT NOT NULL,
         summary TEXT NOT NULL DEFAULT '',
         years_experience INTEGER NOT NULL DEFAULT 0,
         location TEXT NOT NULL DEFAULT '',
         skills_json TEXT NOT NULL,
         contact_note TEXT NOT NULL DEFAULT '',
         manage_token_hash TEXT NOT NULL,
         created_at TEXT NOT NULL,
         updated_at TEXT NOT NULL
       )`,
    ),
    db.prepare(
      `CREATE INDEX IF NOT EXISTS idx_board_profiles_created_at
         ON board_profiles (created_at DESC)`,
    ),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS board_replies (
         id TEXT PRIMARY KEY,
         profile_id TEXT NOT NULL,
         author_name TEXT NOT NULL,
         message TEXT NOT NULL,
         created_at TEXT NOT NULL,
         FOREIGN KEY (profile_id) REFERENCES board_profiles (id) ON DELETE CASCADE
       )`,
    ),
    db.prepare(
      `CREATE INDEX IF NOT EXISTS idx_board_replies_profile_created
         ON board_replies (profile_id, created_at ASC)`,
    ),
  ]);
  initializedDbs.add(db);
}

export async function fetchProfileRow(db: D1DatabaseLike, id: string): Promise<ProfileRow | null> {
  return db
    .prepare(
      `SELECT p.id, p.name, p.headline, p.summary, p.years_experience, p.location,
              p.skills_json, p.contact_note, p.created_at, p.updated_at,
              COUNT(r.id) AS reply_count
       FROM board_profiles p
       LEFT JOIN board_replies r ON r.profile_id = p.id
       WHERE p.id = ?1
       GROUP BY p.id`,
    )
    .bind(id)
    .first<ProfileRow>();
}
