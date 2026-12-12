# Contract: Worker API & Remote Port Adapters

## HTTP Endpoints (`worker/src/index.ts`)

- **Auth (`AuthPort`)**:
  - `POST /api/auth/request-code` `{ email }` → `200 { ok: true }` or `{ ok: false, error: "invalid-email" }`
  - `POST /api/auth/confirm-code` `{ email, code }` → `200 { ok: true, accountId, email, token }` (sets `HttpOnly` cookie) or `{ ok: false, error: "wrong-code" | "expired" | "used" }`
  - `GET /api/auth/current` → `{ accountId: string | null }`
  - `POST /api/auth/sign-out` → `200 { ok: true }` (clears session + cookie)
  - `DELETE /api/auth/account` → removes `auth_accounts` link, `auth_sessions`, and clears cookie (`200 { ok: true }`)
- **Store (`StorePort`)** (requires valid session):
  - `GET /api/store/:kind/:id` → `{ entity: Entity | null }` (enforces ownership for private kinds `brief`, `match`, `proposal`, `session`, `payment`; strips `email` from other users' `account` projections)
  - `GET /api/store/:kind` (with query filters) → `{ entities: Entity[] }`
  - `PUT /api/store/:kind` `{ entity }` → `200 { ok: true }` (enforces ownership/actor permissions)
  - `DELETE /api/store/:kind/:id` → `200 { ok: true }`
  - `POST /api/store/transaction` `{ ops }` → `200 { ok: true }`. Operations run in order and roll back together on failure.
  - Both session writes and transactions return `400` for missing session or expert identifiers (`invalid-session`)
    or invalid confirmed times (`invalid-session-time`). Each endpoint needs an explicit time zone and the
    duration must be 15 to 120 minutes in 15-minute steps. Overlap with a confirmed session for the same expert
    returns `409` (`time-taken`). A prior booking with an unreadable interval returns `409` (`calendar-unverified`).
    Adjacent sessions are allowed. Cancel the existing session before adding its replacement in the same batch.
- **Payments (`PaymentsPort`)**:
  - `POST /api/payments/hold` `{ key, amountCents }` → `HoldResult` (idempotent by `key`, calls Stripe `capture_method=manual`)
  - `POST /api/payments/release` `{ key }` → `SettleResult` (calls Stripe `capture`)
  - `POST /api/payments/lift` `{ key }` → `SettleResult` (calls Stripe `cancel`)
  - `POST /api/payments/setup` → creates Stripe SetupIntent / attaches default method for buyer
  - `POST /api/webhooks/stripe` → verifies `Stripe-Signature` (`t=...,v1=...`) via HMAC-SHA256 + `timingSafeEqual`
- **Meetings (`MeetingsPort`)**:
  - `POST /api/meetings` `{ sessionId, startsAt, endsAt }` → `{ url, provider: "Jitsi Meet", standIn: false }`
  - The existing `sessionId` field carries an opaque room key. For new bookings the client derives
    it from the proposal so a retry can reuse the same room. The session record has its own ID.
    A declined payment may leave a prepared room. The app only offers its link after confirmation.
- **Agent (`AgentPort`)**:
  - `GET /api/agent/questions` → `{ interview: AgentQuestion[], brief: AgentQuestion[] }`
  - `POST /api/agent/draft-profile` `{ answers, locale }` → `ProfileDraft`
  - `POST /api/agent/suggest-price` `{ profile, locale }` → `PriceSuggestion`
  - `POST /api/agent/draft-brief` `{ answers, locale }` → `BriefDraft`

## Connected Service Status Labels (`src/product/copy.ts`)

- `sign-in`: `"Connected sign-in: one-time codes are verified through Agely."`
- `storage`: `"Connected storage: your profile, briefs, and bookings sync across devices."`
- `agent`: `"Connected agent: drafts use structured extraction while keeping you in control."`
- `payments`: `"Connected payments: Stripe holds card authorizations until a session is held."`
- `meetings`: `"Connected meetings: confirmed sessions receive a private Jitsi Meet room."`
