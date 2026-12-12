import { recordedInterval, sessionInterval, type SessionInterval } from "../../src/product/model/interval";
import { KINDS, type EntityMap, type Kind, type Proposal, type Session } from "../../src/product/model/types";
import type { StoreOp } from "../../src/product/ports";
import type { D1PreparedStatement, WorkerEnv } from "./env";

export type { StoreOp } from "../../src/product/ports";

export const isKind = (value: string): value is Kind => (KINDS as readonly string[]).includes(value);

function extractColumns(kind: Kind, entity: Record<string, unknown>) {
  return {
    buyer_id: typeof entity.buyerId === "string" ? entity.buyerId : null,
    expert_id: typeof entity.expertId === "string" ? entity.expertId : null,
    brief_id: typeof entity.briefId === "string" ? entity.briefId : null,
    proposal_id: typeof entity.proposalId === "string" ? entity.proposalId : null,
    state: typeof entity.state === "string" ? entity.state : null,
    starts_at: typeof entity.startsAt === "string" ? entity.startsAt : null,
    ends_at: typeof entity.endsAt === "string" ? entity.endsAt : null,
    id: typeof entity.id === "string" ? entity.id : kind,
  };
}

async function canRead(env: WorkerEnv, kind: Kind, entity: EntityMap[Kind], actorId: string): Promise<boolean> {
  switch (kind) {
    case "account":
      return true;
    case "profile": {
      const p = entity as EntityMap["profile"];
      return p.state === "published" || p.id === actorId;
    }
    case "brief": {
      const b = entity as EntityMap["brief"];
      if (b.buyerId === actorId) return true;
      // An expert who received a proposal for this brief may read it (e.g. acceptProposal & inbox).
      const rows = await env.DB.prepare("SELECT data FROM entities WHERE kind = ?").bind("proposal").all<{ data: string }>();
      return rows.results.some((r) => {
        const p = JSON.parse(r.data) as Proposal;
        return p.briefId === b.id && p.expertId === actorId;
      });
    }
    case "match":
      return true;
    case "proposal": {
      const p = entity as Proposal;
      return p.buyerId === actorId || p.expertId === actorId;
    }
    case "session": {
      const s = entity as Session;
      return s.buyerId === actorId || s.expertId === actorId;
    }
    case "payment": {
      const pay = entity as EntityMap["payment"];
      const prop = await getRaw(env, "proposal", pay.id);
      if (prop !== null) return prop.buyerId === actorId || prop.expertId === actorId;
      const sess = await getRaw(env, "session", pay.sessionId);
      return sess !== null && (sess.buyerId === actorId || sess.expertId === actorId);
    }
  }
}

function projectForReader<K extends Kind>(kind: K, entity: EntityMap[K], actorId: string): EntityMap[K] {
  if (kind === "account") {
    const acct = entity as EntityMap["account"];
    return (acct.id === actorId ? acct : { ...acct, email: "" }) as EntityMap[K];
  }
  if (kind === "proposal") {
    const p = entity as Proposal;
    if (p.buyerId === actorId || p.expertId === actorId) return entity;
    // Aggregate workload/reliability signals only: omit private buyer identity & schedule.
    return { ...p, briefId: "", buyerId: "", units: 0, pricePerUnit: 0, startsAt: "" } as EntityMap[K];
  }
  if (kind === "session") {
    const s = entity as Session;
    if (s.buyerId === actorId || s.expertId === actorId) return entity;
    // Aggregate completion/load signals only: omit private buyer identity, amounts, and meeting URLs.
    return {
      ...s,
      proposalId: "",
      buyerId: "",
      startsAt: "",
      endsAt: "",
      totalCents: 0,
      meeting: { url: "", provider: "", standIn: false },
    } as EntityMap[K];
  }
  return entity;
}

async function canWrite(
  env: WorkerEnv,
  kind: Kind,
  id: string,
  entity: Record<string, unknown> | null,
  actorId: string,
  txOps: readonly StoreOp[] = [],
): Promise<boolean> {
  switch (kind) {
    case "account":
    case "profile":
      return id === actorId;
    case "brief": {
      const target = entity ?? (await getRaw(env, "brief", id));
      return target !== null && target.buyerId === actorId;
    }
    case "match": {
      const brief = await getRaw(env, "brief", id);
      return brief !== null && brief.buyerId === actorId;
    }
    case "proposal": {
      const existing = await getRaw(env, "proposal", id);
      if (!existing) return entity !== null && entity.buyerId === actorId;
      if (existing.buyerId !== actorId && existing.expertId !== actorId) return false;
      if (entity === null) return true;
      // The payment route relies on the terms the buyer sent. A decision changes only the state.
      return entity.buyerId === existing.buyerId && entity.expertId === existing.expertId
        && entity.briefId === existing.briefId && entity.startsAt === existing.startsAt
        && entity.units === existing.units && entity.pricePerUnit === existing.pricePerUnit;
    }
    case "session": {
      const existing = await getRaw(env, "session", id);
      if (existing !== null) {
        return existing.buyerId === actorId || existing.expertId === actorId;
      }
      return entity !== null && (entity.buyerId === actorId || entity.expertId === actorId);
    }
    case "payment": {
      const existing = await getRaw(env, "payment", id);
      const prop = await getRaw(env, "proposal", id);
      if (prop !== null) return prop.buyerId === actorId || prop.expertId === actorId;
      const sessionId = typeof (entity ?? existing)?.sessionId === "string" ? String((entity ?? existing)?.sessionId) : "";
      if (sessionId) {
        const session = await getRaw(env, "session", sessionId);
        if (session !== null) return session.buyerId === actorId || session.expertId === actorId;
        const pendingSession = txOps.find(
          (op) => op.op === "put" && op.kind === "session" && (op.entity as Session).id === sessionId,
        );
        if (pendingSession && pendingSession.op === "put") {
          const s = pendingSession.entity as Session;
          return s.buyerId === actorId || s.expertId === actorId;
        }
      }
      return false;
    }
  }
}

async function getRaw<K extends Kind>(env: WorkerEnv, kind: K, id: string): Promise<EntityMap[K] | null> {
  const row = await env.DB.prepare("SELECT data FROM entities WHERE kind = ? AND id = ?")
    .bind(kind, id)
    .first<{ data: string }>();
  return row === null ? null : (JSON.parse(row.data) as EntityMap[K]);
}

export async function getEntity<K extends Kind>(
  env: WorkerEnv,
  kind: K,
  id: string,
  actorId: string,
  enforceOwnership: boolean,
): Promise<{ readonly status: 200; readonly entity: EntityMap[K] | null } | { readonly status: 403 }> {
  const raw = await getRaw(env, kind, id);
  if (raw === null) return { status: 200, entity: null };
  if (!enforceOwnership) return { status: 200, entity: raw };
  if (kind === "match") {
    const brief = await getRaw(env, "brief", id);
    if (brief !== null && brief.buyerId !== actorId) return { status: 403 };
  }
  if (!(await canRead(env, kind, raw, actorId))) return { status: 403 };
  return { status: 200, entity: projectForReader(kind, raw, actorId) };
}

/** Read all three records in one database snapshot. Two sessions for one proposal are ambiguous. */
export async function getSettlementBooking(env: WorkerEnv, key: string, actorId: string) {
  const rows = await env.DB.prepare(`
    SELECT p.data AS proposal, s.id AS session_id, s.data AS session, r.data AS payment
    FROM entities AS p
    JOIN entities AS s ON s.kind = 'session' AND s.proposal_id = p.id
    JOIN entities AS r ON r.kind = 'payment' AND r.id = p.id
    WHERE p.kind = 'proposal' AND p.id = ?
    LIMIT 2
  `).bind(key).all<{ proposal: string; session_id: string; session: string; payment: string }>();
  if (rows.results.length !== 1) return null;
  const [row] = rows.results;
  let proposal: Proposal;
  let session: Session;
  let payment: EntityMap["payment"];
  try {
    proposal = JSON.parse(row.proposal);
    session = JSON.parse(row.session);
    payment = JSON.parse(row.payment);
  } catch {
    // A damaged historical record cannot establish a booking for settlement.
    return null;
  }
  if (proposal?.id !== key || session?.id !== row.session_id || payment?.id !== key) return null;
  if (!await canRead(env, "proposal", proposal, actorId) || !await canRead(env, "session", session, actorId)) return null;
  return { proposal, session, payment };
}

export async function listEntities(
  env: WorkerEnv,
  kind: Kind,
  where: Record<string, unknown>,
  actorId: string,
  enforceOwnership: boolean,
): Promise<EntityMap[Kind][]> {
  const rows = await env.DB.prepare("SELECT data FROM entities WHERE kind = ?").bind(kind).all<{ data: string }>();
  const filters = Object.entries(where);
  const out: EntityMap[Kind][] = [];
  for (const row of rows.results) {
    const parsed = JSON.parse(row.data) as EntityMap[Kind];
    if (enforceOwnership) {
      if (kind === "brief") {
        if ((parsed as EntityMap["brief"]).buyerId !== actorId) continue;
      } else if (kind !== "proposal" && kind !== "session") {
        if (!(await canRead(env, kind, parsed, actorId))) continue;
      }
    }
    if (enforceOwnership && kind === "match") {
      const brief = await getRaw(env, "brief", (parsed as EntityMap["match"]).id);
      if (brief !== null && brief.buyerId !== actorId) continue;
    }
    const entity = enforceOwnership ? projectForReader(kind, parsed, actorId) : parsed;
    const record = entity as unknown as Record<string, unknown>;
    if (filters.every(([k, v]) => record[k] === v)) {
      out.push(entity);
    }
  }
  return out;
}

// Only old confirmed rows lack a projection. A concurrent change must never be
// overwritten by this read. The trigger checks the actual rows at commit time.
async function legacyIntervals(env: WorkerEnv, expertId: string): Promise<D1PreparedStatement[]> {
  const rows = await env.DB.prepare(
    "SELECT id, starts_at, ends_at FROM entities WHERE kind = 'session' AND expert_id = ? AND state = 'confirmed' AND start_ms IS NULL",
  ).bind(expertId).all<{ id: string; starts_at: string | null; ends_at: string | null }>();
  const updates: D1PreparedStatement[] = [];
  for (const row of rows.results) {
    if (row.starts_at === null || row.ends_at === null) continue;
    const interval = recordedInterval(row.starts_at, row.ends_at);
    if (!interval) continue;
    updates.push(env.DB.prepare(
      `UPDATE entities SET start_ms = ?, end_ms = ?
       WHERE kind = 'session' AND id = ? AND expert_id = ? AND state = 'confirmed'
         AND starts_at = ? AND ends_at = ? AND start_ms IS NULL`,
    ).bind(interval.startMs, interval.endMs, row.id, expertId, row.starts_at, row.ends_at));
  }
  return updates;
}

function buildStatement(env: WorkerEnv, op: StoreOp, nowIso: string, interval: SessionInterval | null): D1PreparedStatement {
  if (op.op === "remove") {
    return env.DB.prepare("DELETE FROM entities WHERE kind = ? AND id = ?").bind(op.kind, op.id);
  }
  const cols = extractColumns(op.kind, op.entity as unknown as Record<string, unknown>);
  return env.DB.prepare(
    "INSERT OR REPLACE INTO entities (kind, id, buyer_id, expert_id, brief_id, proposal_id, state, starts_at, ends_at, data, updated_at, start_ms, end_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).bind(
    op.kind,
    cols.id,
    cols.buyer_id,
    cols.expert_id,
    cols.brief_id,
    cols.proposal_id,
    cols.state,
    cols.starts_at,
    cols.ends_at,
    JSON.stringify(op.entity),
    nowIso,
    interval?.startMs ?? null,
    interval?.endMs ?? null,
  );
}

export async function applyStoreOps(
  env: WorkerEnv,
  ops: readonly StoreOp[],
  actorId: string,
  enforceOwnership: boolean,
): Promise<{ readonly ok: true } | { readonly ok: false; readonly status: 400 | 403 | 409; readonly error: string }> {
  const expired = { ok: false, status: 409, error: "time-in-past" } as const;
  const timestamp = new Date(env.now?.() ?? Date.now());
  if (!Number.isFinite(timestamp.getTime()) && ops.some((op) => op.op === "put" && op.ifWaiting && op.entity.state === "accepted")) {
    return expired;
  }
  const nowIso = timestamp.toISOString();
  let firstStart = Infinity;
  const statements: D1PreparedStatement[] = [];
  const checkedExperts = new Set<string>();

  for (const op of ops) {
    if (!isKind(op.kind)) return { ok: false, status: 400, error: "invalid-kind" };
    if (op.op === "put" && op.ifWaiting === true) {
      const proposal = op.entity;
      if (op.kind !== "proposal" || !["accepted", "declined", "withdrawn", "unavailable"].includes(proposal.state)) {
        return { ok: false, status: 409, error: "not-waiting" };
      }
      // The trigger compares both parties, along with the other terms, in the same
      // batch as the decision. A missing or changed record cannot authorize a write.
      const participant = proposal.state === "withdrawn" ? proposal.buyerId : proposal.expertId;
      if (enforceOwnership && participant !== actorId) return { ok: false, status: 403, error: "forbidden" };
      if (proposal.state === "accepted") {
        const interval = sessionInterval(proposal.startsAt, proposal.units);
        if (!interval) return expired;
        firstStart = Math.min(firstStart, interval.startMs);
      }
      statements.push(env.DB.prepare(
        "INSERT INTO proposal_decisions (id, data, updated_at) VALUES (?, ?, ?)",
      ).bind(proposal.id, JSON.stringify(proposal), nowIso));
      continue;
    }
    const id = op.op === "put" ? String((op.entity as { id: string }).id) : op.id;
    if (enforceOwnership) {
      const allowed = await canWrite(env, op.kind, id, op.op === "put" ? (op.entity as unknown as Record<string, unknown>) : null, actorId, ops);
      if (!allowed) return { ok: false, status: 403, error: "forbidden" };
    }
    let interval: SessionInterval | null = null;
    const session = op.op === "put" && op.kind === "session" ? op.entity as Session : null;
    if (session?.state === "confirmed") {
      const { expertId } = session;
      if (typeof expertId !== "string" || !expertId.trim() || typeof session.id !== "string" || !session.id.trim()) {
        return { ok: false, status: 400, error: "invalid-session" };
      }
      interval = recordedInterval(session.startsAt, session.endsAt);
      if (!interval) return { ok: false, status: 400, error: "invalid-session-time" };
      if (!checkedExperts.has(expertId)) {
        statements.push(...await legacyIntervals(env, expertId));
        checkedExperts.add(expertId);
      }
    }
    statements.push(buildStatement(env, op, nowIso, interval));
  }

  // Ownership and legacy calendar reads can take the request past the start.
  if (firstStart !== Infinity) {
    const now = env.now?.() ?? Date.now();
    if (!Number.isFinite(now) || now >= firstStart) return expired;
  }
  try {
    if (statements.length > 0) await env.DB.batch(statements);
  } catch (error) {
    // D1 wraps SQLite trigger messages. Do not turn other storage failures into conflicts.
    const marker = error instanceof Error && /\[agely-(time-taken|calendar-unverified|invalid-session-time|not-waiting)\]/.exec(error.message);
    if (!marker) throw error;
    return { ok: false, status: marker[1] === "invalid-session-time" ? 400 : 409, error: marker[1] };
  }
  return { ok: true };
}
