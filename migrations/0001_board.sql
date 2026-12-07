CREATE TABLE IF NOT EXISTS board_profiles (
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
);

CREATE INDEX IF NOT EXISTS idx_board_profiles_created_at
  ON board_profiles (created_at DESC);

CREATE TABLE IF NOT EXISTS board_replies (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (profile_id) REFERENCES board_profiles (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_board_replies_profile_created
  ON board_replies (profile_id, created_at ASC);
