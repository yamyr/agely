-- Initial D1 schema for Agely live marketplace backend (Spec 008).

CREATE TABLE IF NOT EXISTS entities (
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  buyer_id TEXT,
  expert_id TEXT,
  brief_id TEXT,
  proposal_id TEXT,
  state TEXT,
  starts_at TEXT,
  ends_at TEXT,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (kind, id)
);

CREATE INDEX IF NOT EXISTS idx_entities_kind_state ON entities (kind, state);
CREATE INDEX IF NOT EXISTS idx_entities_kind_buyer ON entities (kind, buyer_id);
CREATE INDEX IF NOT EXISTS idx_entities_kind_expert_state ON entities (kind, expert_id, state);
CREATE INDEX IF NOT EXISTS idx_entities_kind_brief ON entities (kind, brief_id);
CREATE INDEX IF NOT EXISTS idx_entities_kind_proposal ON entities (kind, proposal_id);

CREATE TABLE IF NOT EXISTS auth_accounts (
  email TEXT PRIMARY KEY,
  account_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_codes (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_account ON auth_sessions (account_id);

CREATE TABLE IF NOT EXISTS payment_intents (
  key TEXT PRIMARY KEY,
  stripe_intent_id TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  state TEXT NOT NULL,
  buyer_id TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS buyer_payment_methods (
  account_id TEXT PRIMARY KEY,
  stripe_customer_id TEXT NOT NULL,
  stripe_payment_method_id TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meeting_rooms (
  session_id TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  provider TEXT NOT NULL,
  created_at TEXT NOT NULL
);
