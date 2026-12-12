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
  - The key identifies a proposal. Only its expert can request a hold for the exact total.
    The Worker reads the buyer and saved method from storage. A new hold requires a waiting
    proposal with a valid future start. An accepted proposal can only return an existing receipt.
    Neither party can change the buyer, expert, brief, price, duration or start on a sent proposal.
  - `POST /api/payments/release` `{ key }` → `SettleResult` (calls Stripe `capture`)
  - `POST /api/payments/lift` `{ key }` → `SettleResult` (calls Stripe `cancel`)
  - The Worker checks that the payment belongs to the proposal buyer and matches the total.
    Only the expert can request release. Either participant can request cancellation.
  - A hold needs a matching USD manual authorization for the full amount, customer, payment
    method and proposal. A capture or cancellation needs the same intent and the expected
    final amount. A missing, partial or pending reply cannot confirm a payment.
  - `POST /api/payments/setup` creates a SetupIntent. The current flow still needs a way to
    save the buyer’s completed payment method. A hold without a saved method returns `unavailable`.
  - `POST /api/webhooks/stripe` checks the signature and applies the same receipt rules to
    settlement events. Once settled, a payment cannot be reopened or reversed by a late reply.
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
