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
  - Proposal decisions use `{ op: "put", kind: "proposal", entity, ifWaiting: true }` in this batch.
    The buyer can withdraw. The expert can accept, decline or mark an overlapping offer unavailable.
    Migration 0003 checks the waiting state and original terms inside the batch. A stale decision
    returns `409` (`not-waiting`) and rolls back the booking, payment and all related writes.
    Migration 0004 also rejects an older client's ordinary replacement or deletion of
    a decided proposal with the same conflict. A first decision on a waiting offer still works.
    The Worker rechecks its clock before submitting a new acceptance. A missing or elapsed
    start returns `409` (`time-in-past`). A damaged time still permits a withdrawal or decline.
  - The remote adapter submits one ordered batch when the outer transaction succeeds.
    It discards failed nested work. A failed or malformed read stops dependent writes.
    A private record still reads as absent. Writes require a successful HTTP response
    with `ok: true`. If an acceptance reply is lost, the client checks the original
    proposal, session and payment before reporting failure. A verified booking opens
    immediately. The check uses store reads only. If the offer is still waiting or
    storage is unreachable, the original interruption remains visible to the caller.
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
  - `POST /api/payments/receipt` `{ key }` → `{ payment: PaymentRecord | null }`. Either participant
    can read a matching ledger receipt for the accepted booking. The Worker checks the booking
    and buyer before returning the key, amount, state and payment mode. It makes no provider
    call. Deploy this endpoint before a client that requires it for settlement.
  - `POST /api/payments/release` `{ key }` → `SettleResult` (calls Stripe `capture`)
  - `POST /api/payments/lift` `{ key }` → `SettleResult` (calls Stripe `cancel`)
  - To settle a hold, the Worker requires one confirmed session for the accepted proposal.
    It reads the proposal, session and payment together and checks both participants, times,
    amount, fee, payment source and state. An unreadable or conflicting booking returns
    `not-held` without a provider request. The meeting URL is independent of settlement.
  - Either participant can cancel strictly before the start. Only the expert can release funds
    at or after the end. The Worker uses its own clock for both decisions. After a successful
    operation, repeating it can return the matching receipt even after a deadline passes.
    This lets the client retry an interrupted save without a second provider request.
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
