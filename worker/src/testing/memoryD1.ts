import { sameProposalTerms } from "../../../src/product/model/booking";
import type { Proposal } from "../../../src/product/model/types";
import type { D1Database, D1PreparedStatement, D1Result } from "../env";

interface EntityRow {
  kind: string;
  id: string;
  buyer_id: string | null;
  expert_id: string | null;
  brief_id: string | null;
  proposal_id: string | null;
  state: string | null;
  starts_at: string | null;
  ends_at: string | null;
  start_ms: number | null;
  end_ms: number | null;
  data: string;
  updated_at: string;
}

interface AuthAccountRow {
  email: string;
  account_id: string;
  created_at: string;
}

interface AuthCodeRow {
  email: string;
  code_hash: string;
  salt: string;
  expires_at: number;
  used_at: number | null;
}

interface AuthSessionRow {
  id: string;
  account_id: string;
  expires_at: number;
}

interface PaymentIntentRow {
  key: string;
  stripe_intent_id: string;
  amount_cents: number;
  state: string;
  buyer_id: string | null;
  updated_at: string;
}

interface BuyerPaymentMethodRow {
  account_id: string;
  stripe_customer_id: string;
  stripe_payment_method_id: string | null;
  updated_at: string;
}

interface MeetingRoomRow {
  session_id: string;
  url: string;
  provider: string;
  created_at: string;
}

interface State {
  entities: Map<string, EntityRow>;
  authAccounts: Map<string, AuthAccountRow>;
  authCodes: Map<string, AuthCodeRow>;
  authSessions: Map<string, AuthSessionRow>;
  paymentIntents: Map<string, PaymentIntentRow>;
  buyerPaymentMethods: Map<string, BuyerPaymentMethodRow>;
  meetingRooms: Map<string, MeetingRoomRow>;
}

const cloneMap = <K, V>(map: Map<K, V>): Map<K, V> =>
  new Map([...map.entries()].map(([k, v]) => [k, structuredClone(v)]));

/** Deterministic in-memory D1 driver supporting all project SQL statements and atomic batch(). */
export function makeMemoryD1(): D1Database {
  let db: State = {
    entities: new Map(),
    authAccounts: new Map(),
    authCodes: new Map(),
    authSessions: new Map(),
    paymentIntents: new Map(),
    buyerPaymentMethods: new Map(),
    meetingRooms: new Map(),
  };

  function snapshot(): State {
    return {
      entities: cloneMap(db.entities),
      authAccounts: cloneMap(db.authAccounts),
      authCodes: cloneMap(db.authCodes),
      authSessions: cloneMap(db.authSessions),
      paymentIntents: cloneMap(db.paymentIntents),
      buyerPaymentMethods: cloneMap(db.buyerPaymentMethods),
      meetingRooms: cloneMap(db.meetingRooms),
    };
  }

  // Migration 0004 runs inside the batch, including for ordinary writes from older clients.
  function guardProposal(kind: unknown, id: unknown) {
    if (kind !== "proposal") return;
    const row = db.entities.get(`proposal:${id}`);
    if (row && (row.state !== "waiting" || JSON.parse(row.data)?.state !== "waiting")) throw new Error("[agely-not-waiting]");
  }

  function exec<T>(query: string, params: unknown[]): { rows: T[]; changes: number } {
    const sql = query.replace(/\s+/g, " ").trim();

    if (sql === "SELECT data FROM entities WHERE kind = ? AND id = ?") {
      const row = db.entities.get(`${String(params[0])}:${String(params[1])}`);
      return { rows: row ? ([{ data: row.data }] as T[]) : [], changes: 0 };
    }
    if (sql === "SELECT data FROM entities WHERE kind = ?") {
      const kind = String(params[0]);
      const rows = [...db.entities.values()].filter((r) => r.kind === kind).map((r) => ({ data: r.data }) as T);
      return { rows, changes: 0 };
    }
    if (sql === "SELECT p.data AS proposal, s.id AS session_id, s.data AS session, r.data AS payment FROM entities AS p JOIN entities AS s ON s.kind = 'session' AND s.proposal_id = p.id JOIN entities AS r ON r.kind = 'payment' AND r.id = p.id WHERE p.kind = 'proposal' AND p.id = ? LIMIT 2") {
      const key = String(params[0]);
      const proposal = db.entities.get(`proposal:${key}`);
      const payment = db.entities.get(`payment:${key}`);
      if (!proposal || !payment) return { rows: [], changes: 0 };
      const rows = [...db.entities.values()]
        .filter((r) => r.kind === "session" && r.proposal_id === key)
        .slice(0, 2)
        .map((r) => ({ proposal: proposal.data, session_id: r.id, session: r.data, payment: payment.data }) as T);
      return { rows, changes: 0 };
    }
    if (sql === "SELECT id, starts_at, ends_at FROM entities WHERE kind = 'session' AND expert_id = ? AND state = 'confirmed' AND start_ms IS NULL") {
      const expertId = String(params[0]);
      const rows = [...db.entities.values()]
        .filter((r) => r.kind === "session" && r.expert_id === expertId && r.state === "confirmed" && r.start_ms === null)
        .map((r) => ({ id: r.id, starts_at: r.starts_at, ends_at: r.ends_at }) as T);
      return { rows, changes: 0 };
    }
    if (sql === "UPDATE entities SET start_ms = ?, end_ms = ? WHERE kind = 'session' AND id = ? AND expert_id = ? AND state = 'confirmed' AND starts_at = ? AND ends_at = ? AND start_ms IS NULL") {
      const [start, end, id, expert, from, until] = params;
      const row = db.entities.get(`session:${id}`);
      if (row && row.expert_id === expert && row.state === "confirmed" && row.starts_at === from && row.ends_at === until && row.start_ms === null) {
        row.start_ms = Number(start);
        row.end_ms = Number(end);
        return { rows: [], changes: 1 };
      }
      return { rows: [], changes: 0 };
    }
    if (sql === "INSERT INTO proposal_decisions (id, data, updated_at) VALUES (?, ?, ?)") {
      // Mirror migration 0003 at execution time, inside the rollback boundary.
      const [id, data, updatedAt] = params;
      const row = db.entities.get(`proposal:${id}`);
      const current = row && JSON.parse(row.data) as Proposal;
      const decision = JSON.parse(String(data)) as Proposal;
      if (!row || !current || row.state !== "waiting" || current.state !== "waiting" || current.id !== id
        || !sameProposalTerms(current, decision) || !["accepted", "withdrawn", "declined", "unavailable"].includes(decision.state)) {
        throw new Error("[agely-not-waiting]");
      }
      row.state = decision.state;
      row.data = JSON.stringify({ ...current, state: decision.state });
      row.updated_at = String(updatedAt);
      return { rows: [], changes: 0 };
    }
    if (sql === "INSERT OR REPLACE INTO entities (kind, id, buyer_id, expert_id, brief_id, proposal_id, state, starts_at, ends_at, data, updated_at, start_ms, end_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)") {
      const [kind, id, buyer_id, expert_id, brief_id, proposal_id, state, starts_at, ends_at, data, updated_at, start, end] = params;
      guardProposal(kind, id);
      // Mirror migration 0002 at statement execution so the batch snapshot also
      // rolls back earlier writes on conflict.
      if (kind === "session" && state === "confirmed") {
        if (typeof start !== "number" || !Number.isInteger(start) || typeof end !== "number" || !Number.isInteger(end)
          || end - start < 900_000 || end - start > 7_200_000 || (end - start) % 900_000 !== 0) {
          throw new Error("[agely-invalid-session-time]");
        }
        let overlap = false;
        for (const row of db.entities.values()) {
          if (row.kind !== "session" || row.expert_id !== expert_id || row.state !== "confirmed" || row.id === id) continue;
          if (row.start_ms === null || row.end_ms === null) throw new Error("[agely-calendar-unverified]");
          if (row.start_ms < end && start < row.end_ms) overlap = true;
        }
        if (overlap) throw new Error("[agely-time-taken]");
      }
      db.entities.set(`${String(kind)}:${String(id)}`, {
        kind: String(kind),
        id: String(id),
        buyer_id: buyer_id == null ? null : String(buyer_id),
        expert_id: expert_id == null ? null : String(expert_id),
        brief_id: brief_id == null ? null : String(brief_id),
        proposal_id: proposal_id == null ? null : String(proposal_id),
        state: state == null ? null : String(state),
        starts_at: starts_at == null ? null : String(starts_at),
        ends_at: ends_at == null ? null : String(ends_at),
        start_ms: start == null ? null : Number(start),
        end_ms: end == null ? null : Number(end),
        data: String(data),
        updated_at: String(updated_at),
      });
      return { rows: [], changes: 1 };
    }
    if (sql === "DELETE FROM entities WHERE kind = ? AND id = ?") {
      guardProposal(params[0], params[1]);
      const existed = db.entities.delete(`${String(params[0])}:${String(params[1])}`);
      return { rows: [], changes: existed ? 1 : 0 };
    }

    if (sql === "SELECT account_id FROM auth_accounts WHERE email = ?") {
      const row = db.authAccounts.get(String(params[0]));
      return { rows: row ? ([{ account_id: row.account_id }] as T[]) : [], changes: 0 };
    }
    if (sql === "INSERT INTO auth_accounts (email, account_id, created_at) VALUES (?, ?, ?)") {
      const email = String(params[0]);
      if (db.authAccounts.has(email)) throw new Error("UNIQUE constraint failed: auth_accounts.email");
      db.authAccounts.set(email, { email, account_id: String(params[1]), created_at: String(params[2]) });
      return { rows: [], changes: 1 };
    }
    if (sql === "DELETE FROM auth_accounts WHERE account_id = ?") {
      let changes = 0;
      const target = String(params[0]);
      for (const [email, row] of db.authAccounts.entries()) {
        if (row.account_id === target) {
          db.authAccounts.delete(email);
          changes += 1;
        }
      }
      return { rows: [], changes };
    }

    if (sql === "SELECT code_hash, salt, expires_at, used_at FROM auth_codes WHERE email = ?") {
      const row = db.authCodes.get(String(params[0]));
      return { rows: row ? ([{ ...row }] as T[]) : [], changes: 0 };
    }
    if (sql === "INSERT OR REPLACE INTO auth_codes (email, code_hash, salt, expires_at, used_at) VALUES (?, ?, ?, ?, ?)") {
      const [email, code_hash, salt, expires_at, used_at] = params;
      db.authCodes.set(String(email), {
        email: String(email),
        code_hash: String(code_hash),
        salt: String(salt),
        expires_at: Number(expires_at),
        used_at: used_at == null ? null : Number(used_at),
      });
      return { rows: [], changes: 1 };
    }
    if (sql === "UPDATE auth_codes SET used_at = ? WHERE email = ? AND used_at IS NULL") {
      const row = db.authCodes.get(String(params[1]));
      if (row && row.used_at === null) {
        row.used_at = Number(params[0]);
        return { rows: [], changes: 1 };
      }
      return { rows: [], changes: 0 };
    }

    if (sql === "SELECT account_id, expires_at FROM auth_sessions WHERE id = ?") {
      const row = db.authSessions.get(String(params[0]));
      return { rows: row ? ([{ account_id: row.account_id, expires_at: row.expires_at }] as T[]) : [], changes: 0 };
    }
    if (sql === "INSERT INTO auth_sessions (id, account_id, expires_at) VALUES (?, ?, ?)") {
      db.authSessions.set(String(params[0]), {
        id: String(params[0]),
        account_id: String(params[1]),
        expires_at: Number(params[2]),
      });
      return { rows: [], changes: 1 };
    }
    if (sql === "DELETE FROM auth_sessions WHERE id = ?") {
      return { rows: [], changes: db.authSessions.delete(String(params[0])) ? 1 : 0 };
    }
    if (sql === "DELETE FROM auth_sessions WHERE account_id = ?") {
      let changes = 0;
      const target = String(params[0]);
      for (const [id, row] of db.authSessions.entries()) {
        if (row.account_id === target) {
          db.authSessions.delete(id);
          changes += 1;
        }
      }
      return { rows: [], changes };
    }

    if (sql === "SELECT stripe_intent_id, amount_cents, state, buyer_id FROM payment_intents WHERE key = ?") {
      const row = db.paymentIntents.get(String(params[0]));
      return { rows: row ? ([{ ...row }] as T[]) : [], changes: 0 };
    }
    if (sql === "INSERT INTO payment_intents (key, stripe_intent_id, amount_cents, state, buyer_id, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(key) DO NOTHING") {
      const [key, stripe_intent_id, amount_cents, state, buyer_id, updated_at] = params;
      if (db.paymentIntents.has(String(key))) return { rows: [], changes: 0 };
      db.paymentIntents.set(String(key), {
        key: String(key),
        stripe_intent_id: String(stripe_intent_id),
        amount_cents: Number(amount_cents),
        state: String(state),
        buyer_id: buyer_id == null ? null : String(buyer_id),
        updated_at: String(updated_at),
      });
      return { rows: [], changes: 1 };
    }
    if (sql === "UPDATE payment_intents SET state = ?, updated_at = ? WHERE key = ? AND stripe_intent_id = ? AND state = 'held'") {
      const row = db.paymentIntents.get(String(params[2]));
      if (!row || row.stripe_intent_id !== params[3] || row.state !== "held") return { rows: [], changes: 0 };
      row.state = String(params[0]);
      row.updated_at = String(params[1]);
      return { rows: [], changes: 1 };
    }

    if (sql === "SELECT stripe_customer_id, stripe_payment_method_id FROM buyer_payment_methods WHERE account_id = ?") {
      const row = db.buyerPaymentMethods.get(String(params[0]));
      return { rows: row ? ([{ ...row }] as T[]) : [], changes: 0 };
    }
    if (sql === "INSERT OR REPLACE INTO buyer_payment_methods (account_id, stripe_customer_id, stripe_payment_method_id, updated_at) VALUES (?, ?, ?, ?)") {
      const [account_id, stripe_customer_id, stripe_payment_method_id, updated_at] = params;
      db.buyerPaymentMethods.set(String(account_id), {
        account_id: String(account_id),
        stripe_customer_id: String(stripe_customer_id),
        stripe_payment_method_id: stripe_payment_method_id == null ? null : String(stripe_payment_method_id),
        updated_at: String(updated_at),
      });
      return { rows: [], changes: 1 };
    }

    if (sql === "SELECT url, provider FROM meeting_rooms WHERE session_id = ?") {
      const row = db.meetingRooms.get(String(params[0]));
      return { rows: row ? ([{ url: row.url, provider: row.provider }] as T[]) : [], changes: 0 };
    }
    if (sql === "INSERT OR IGNORE INTO meeting_rooms (session_id, url, provider, created_at) VALUES (?, ?, ?, ?)") {
      const session_id = String(params[0]);
      if (db.meetingRooms.has(session_id)) return { rows: [], changes: 0 };
      db.meetingRooms.set(session_id, {
        session_id,
        url: String(params[1]),
        provider: String(params[2]),
        created_at: String(params[3]),
      });
      return { rows: [], changes: 1 };
    }

    throw new Error(`Unsupported memoryD1 SQL: ${sql}`);
  }

  function makeStatement(query: string, bound: unknown[] = []): D1PreparedStatement & { readonly __query: string; readonly __bound: unknown[] } {
    return {
      __query: query,
      __bound: bound,
      bind(...values: unknown[]) {
        return makeStatement(query, values);
      },
      async first<T = Record<string, unknown>>() {
        return exec<T>(query, bound).rows[0] ?? null;
      },
      async all<T = Record<string, unknown>>() {
        const { rows, changes } = exec<T>(query, bound);
        return { results: rows, success: true, meta: { changes } };
      },
      async run() {
        const { changes } = exec(query, bound);
        return { results: [], success: true, meta: { changes } };
      },
    };
  }

  return {
    prepare(query: string) {
      return makeStatement(query);
    },
    async batch<T = Record<string, unknown>>(statements: readonly D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const saved = snapshot();
      try {
        const results: D1Result<T>[] = [];
        for (const stmt of statements) {
          const internal = stmt as D1PreparedStatement & { readonly __query?: string; readonly __bound?: unknown[] };
          if (internal.__query === undefined) throw new Error("Invalid prepared statement in batch");
          const { rows, changes } = exec<T>(internal.__query, internal.__bound ?? []);
          results.push({ results: rows, success: true, meta: { changes } });
        }
        return results;
      } catch (error) {
        db = saved;
        throw error;
      }
    },
  };
}
