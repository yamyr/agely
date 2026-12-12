# Data Model: Live Marketplace Adapters

## D1 Database Schema (`worker/migrations/`)

- **`entities`**:
  - `kind TEXT NOT NULL` (`account` | `profile` | `brief` | `match` | `proposal` | `session` | `payment`)
  - `id TEXT NOT NULL`
  - `owner_id TEXT` (buyer/expert owner key for server filtering)
  - `expert_id TEXT` (indexed for proposal/session queries & conflict checks)
  - `buyer_id TEXT` (indexed for buyer queries)
  - `brief_id TEXT`
  - `proposal_id TEXT`
  - `state TEXT`
  - `starts_at TEXT`
  - `ends_at TEXT`
  - `start_ms INTEGER` and `end_ms INTEGER` hold UTC milliseconds for confirmed sessions (migration 0002).
    The Worker validates the original timestamps before writing either value. It fills missing values for
    older bookings only if the expert, state and original timestamps still match. The insert trigger checks
    the interval against other confirmed sessions for that expert, excluding the session being replaced.
  - `data TEXT NOT NULL` (JSON payload)
  - `updated_at TEXT NOT NULL`
  - Primary key `(kind, id)`; indexes on `(kind, state)`, `(kind, expert_id, state)`, `(kind, buyer_id)`.
- **`proposal_decisions`** (view, migration 0003) accepts conditional inserts for proposal
  decisions. Its trigger verifies the original offer is still waiting, compares the participants,
  brief, duration, price and start, then updates the state and timestamp in `entities`. A mismatch
  aborts the write and the surrounding batch. The view stores no additional copy of the offer.
- **`final_proposals`** (view, migration 0004) identifies proposals whose indexed state or
  stored JSON no longer says `waiting`. Triggers check this view before the Worker's ordinary
  insert-or-replace and delete statements. A late batch cannot overwrite a decision even
  if it started on an older client. Neither trigger rewrites historical data.
- **`auth_accounts`**:
  - `email TEXT PRIMARY KEY` (lowercased)
  - `account_id TEXT NOT NULL UNIQUE`
  - `created_at TEXT NOT NULL`
- **`auth_codes`**:
  - `email TEXT PRIMARY KEY`
  - `code_hash TEXT NOT NULL` (SHA-256 of `${salt}:${email}:${code}`)
  - `salt TEXT NOT NULL`
  - `expires_at INTEGER NOT NULL` (epoch ms, 10 minutes TTL)
  - `used_at INTEGER`
- **`auth_sessions`**:
  - `id TEXT PRIMARY KEY`
  - `account_id TEXT NOT NULL`
  - `expires_at INTEGER NOT NULL`
- **`payment_intents`**:
  - `key TEXT PRIMARY KEY` (proposal ID)
  - `stripe_intent_id TEXT NOT NULL`
  - `amount_cents INTEGER NOT NULL`
  - `state TEXT NOT NULL` (`held` | `released` | `lifted`)
  - `buyer_id TEXT` (proposal buyer for all new holds)
  - `updated_at TEXT NOT NULL`
  - A stored intent with a missing or inconsistent buyer requires manual review.
    The Worker refuses to reuse it or change its owner.
- **`buyer_payment_methods`**:
  - `account_id TEXT PRIMARY KEY`
  - `stripe_customer_id TEXT NOT NULL`
  - `stripe_payment_method_id TEXT`
  - `updated_at TEXT NOT NULL`

## Remote Client Config (`src/product/adapters/client.ts`)

- `ApiClientConfig`: `{ baseUrl: string, tokenStorageKey?: string, fetchImpl?: typeof fetch }`
- Sends `Authorization: Bearer <sessionToken>` (plus `credentials: "include"` for `HttpOnly` cookie support in browser origin setups).
