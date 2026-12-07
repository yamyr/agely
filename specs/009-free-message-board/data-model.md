# Data Model: Free Message Board (`009-free-message-board`)

Types live in `src/product/model/boardTypes.ts`. Identifiers are opaque strings (UUID v4 in browsers and Cloudflare Workers). Timestamps (`createdAt`, `updatedAt`) are UTC ISO 8601 strings (`YYYY-MM-DDTHH:mm:ss.sssZ`).

## Entities

### `BoardSkill`
- `id`: string (non-empty)
- `tag`: string (slug from `CATALOGUE`, `"general-experience"`, or `"custom"`)
- `label`: string (trimmed, 1–80 chars)
- `description`: string (trimmed, 0–240 chars)
- `source`: `{ kind: "interview", turn: number } | { kind: "edited" } | { kind: "added" }`

### `BoardProfile`
- `id`: string (UUID)
- `name`: string (trimmed, 1–80 chars; public display name)
- `headline`: string (trimmed, 1–200 chars; one-sentence intro)
- `summary`: string (trimmed, 0–1200 chars; what they shared / how they can help)
- `yearsExperience`: number (integer, `0 <= n <= 80`)
- `location`: string (trimmed, 0–100 chars; optional)
- `skills`: `readonly BoardSkill[]` (1 to 5 items)
- `contactNote`: string (trimmed, 0–160 chars; optional public contact note)
- `createdAt`: Instant
- `updatedAt`: Instant
- `replyCount`: number (integer >= 0)
- `selfDeclared`: `true`

*Server/storage-only field (never returned by `GET` or `list`)*:
- `manageTokenHash`: lowercase hex SHA-256 of the opaque `manageToken`.

### `BoardReply`
- `id`: string (UUID)
- `profileId`: string (foreign key to `BoardProfile.id`, cascading on delete)
- `authorName`: string (trimmed, 1–80 chars)
- `message`: string (trimmed, 1–1000 chars)
- `createdAt`: Instant

### `BoardProfileThread`
- `profile`: `BoardProfile`
- `replies`: `readonly BoardReply[]` (ordered oldest-first by `createdAt ASC`)

### `CreatedBoardProfile`
- `profile`: `BoardProfile`
- `manageToken`: string (returned only once upon creation; stored locally by the creating browser in `agely.board.tokens.v1`)

## Relational Schema (Cloudflare D1: `migrations/0001_board.sql`)

```sql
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
```

## Validation & Safety Rules

1. **Non-empty required fields**:
   - Profile requires non-empty `name`, `headline`, and 1–5 skills with non-empty `label`.
   - Reply requires non-empty `authorName` and `message`.
2. **Length limits**:
   - `name` / `authorName`: max 80 characters
   - `headline`: max 200 characters
   - `summary`: max 1200 characters
   - `location`: max 100 characters
   - `contactNote`: max 160 characters
   - `skill.label`: max 80 characters; `skill.description`: max 240 characters
   - `message` (reply): max 1000 characters
   - Code-point / character counts validated consistently in both client use cases and Pages Functions.
3. **Restricted advice (`detectRestrictedAdvice`)**:
   - Checked across profile (`headline`, `summary`, `skills[].label`, `skills[].description`, `contactNote`) and reply (`message`).
   - Refuses posting with `{ ok: false, error: "restricted-advice", category }` when legal, medical, or financial advice is detected.
4. **Authorization**:
   - `updateProfile` and `deleteProfile` require `manageToken`, hashed with SHA-256 and compared in constant time against `manageTokenHash`. Missing/wrong token returns `"unauthorized"`.
