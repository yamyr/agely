# Feature Specification: Live Marketplace Adapters (Worker, Storage, Auth, Payments, Meetings, Agent)

**Feature Branch**: `008-live-marketplace`
**Created**: 2026-12-07
**Status**: Draft
**Input**: User description: "Connect the marketplace ports to live production-ready adapters behind feature flags: cross-device passwordless sign-in and persistent storage (Cloudflare Workers + D1), manual-capture held payments (Stripe), real meeting rooms (Jitsi Meet), and structured LLM drafting (OpenAI-compatible API with deterministic fallback), passing every shared port contract suite."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cross-Device Sign-In, Persistent Storage & Privacy Isolation (Priority: P1)

Ruth (expert) on her Mac and Sam (buyer) on his laptop can sign in with email one-time codes, create and publish Ruth's expert profile, confirm Sam's brief, run matching, and send/accept proposals across separate devices—while private data (such as email addresses and another person's briefs or unaccepted drafts) never crosses account boundaries.

**Why this priority**: Real marketplace transactions are impossible until two people on separate devices share persistent storage and verified sign-in.

**Independent Test**: Run `AuthPort` and `StorePort` contract suites and multi-user API integration tests against the Worker + D1 persistence engine; verify cross-device reads/writes, atomic transactions on booking accept/cancel/release, OTP expiry/single-use checks, and strict email/ownership isolation.

**Acceptance Scenarios**:

1. **Given** a new or returning person requesting a sign-in code, **When** they submit their email address, **Then** a time-limited single-use 6-digit verification code is issued (delivered via transactional email when configured) and verifying it returns an authenticated session without exposing codes on screen.
2. **Given** an expert publishing a profile and price range from Device A, **When** a buyer signs in on Device B and confirms a matching brief, **Then** the published expert appears in the buyer's shortlist while the expert's private email address and unpublished drafts remain invisible to the buyer.
3. **Given** two buyers concurrently proposing or two actions settling the same proposal, **When** the server processes the booking transaction, **Then** atomic storage guarantees at most one accepted session per overlapping time and rolls back cleanly on error.

---

### User Story 2 - Manual-Capture Held Payments & Real Meeting Rooms (Priority: P1)

When an expert accepts a proposal in live mode, Agely places a manual-capture authorization hold on the buyer's payment via Stripe (without charging early), creates a real video meeting room link (Jitsi Meet), and captures the payment only when the expert marks the finished session as held—or lifts/cancels the hold if either party cancels before start.

**Why this priority**: Holding funds on accept and releasing after delivery is how Agely generates real marketplace revenue (`10%` fee) safely and honestly.

**Independent Test**: Run `PaymentsPort` and `MeetingsPort` contract suites and mocked Stripe REST / webhook integration tests verifying idempotent hold (`capture_method=manual`), capture on `release`, cancellation on `lift`, webhook signature verification, and valid non-stand-in Jitsi meeting links.

**Acceptance Scenarios**:

1. **Given** an accepted proposal with a valid session total in whole USD cents, **When** `hold(key, amountCents)` runs, **Then** a Stripe PaymentIntent with manual capture is created idempotently using `key`, marked `standIn: false`, and recorded in storage.
2. **Given** a confirmed session cancelled before start (`cancelSession`) or completed and marked held (`markSessionHeld`), **When** `lift` or `release` runs, **Then** the PaymentIntent is cancelled or captured respectively without double-charging.
3. **Given** a confirmed session in live mode, **When** `createLink` runs, **Then** it generates a unique, valid meeting URL (`https://meet.jit.si/...`) marked `standIn: false`, usable by both buyer and expert.
4. **Given** a Stripe webhook event notifying of capture, cancellation, or payment failure, **When** received with a valid signature, **Then** Agely verifies the signature using constant-time comparison and reconciles the stored payment state idempotently (rejecting invalid signatures).

---

### User Story 3 - Structured LLM Drafting & Seamless Local Stand-In Preservation (Priority: P2)

When configured on the backend, the drafting agent uses an OpenAI-compatible language model to extract structured skills (mapped strictly to the shared skill catalogue), experience years, location, and example problems from natural conversation—while still enforcing the explicit human draft/publish/confirm gates and falling back to deterministic extraction when unconfigured. Meanwhile, static browser previews without a configured API URL continue operating 100% locally on stand-ins with honest stand-in labels and zero outbound network calls.

**Why this priority**: Real older adults shouldn't fail onboarding just because their natural phrasing missed a literal keyword in the 13-skill dictionary, while static deployments must stay honest and offline-capable.

**Independent Test**: Run `AgentPort` contract tests against the remote adapter (with mocked LLM responses and fallback verification), plus existing `bun run e2e` offline tests confirming zero outbound requests when `VITE_AGELY_API_URL` is unset.

**Acceptance Scenarios**:

1. **Given** a live environment with an API URL configured, **When** `#/app` starts, **Then** `browserContext()` connects the remote adapters, reports connected statuses truthfully in the shell (`StandIn` banners hidden for connected services), and runs against the Worker API.
2. **Given** an expert describing procurement or operations in natural wording without exact catalogue keywords, **When** the LLM-backed `AgentPort` drafts their profile, **Then** it maps into valid catalogue tags, preserves their headline and solved example problem, and still leaves the profile in `"draft"` state for explicit confirmation.
3. **Given** a static build with no API URL configured, **When** `#/app` or the walkthrough loads, **Then** it runs completely offline on local stand-ins (`connected: false`) with zero network calls and all stand-in labels intact.

---

### Edge Cases

- What happens when Stripe rejects a payment hold (`card_declined`, insufficient funds, or amount mismatch on idempotent key)? `hold()` returns `{ ok: false, error: "declined" | "amount-mismatch" | "unavailable" }` cleanly without creating a confirmed session or booking the slot.
- What happens when an unauthorized caller tries to read another buyer's briefs, modify another expert's profile, or call `payments/release` on a session they do not own? The backend rejects the request (`401`/`403`) before touching Stripe or D1.
- What happens when the LLM returns malformed JSON or invents a skill tag outside `CATALOGUE`? The backend discards unknown tags, returns `{ unmatched: true }` if no valid skill matched (never inventing skills), or falls back cleanly to deterministic extraction on upstream outage.
- What happens when a user visits `?mode=standin` even when an API URL is configured? They explicitly get the local stand-in mode cleanly without touching live data.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The repository MUST provide a self-contained backend service (`worker/`) targeting Cloudflare Workers + D1 SQLite with explicit schema migrations (`worker/migrations/0001_init.sql`), configuration (`worker/wrangler.jsonc` using current compatibility date, `nodejs_compat`, logs, and traces), and zero hardcoded secrets.
- **FR-002**: The backend MUST implement passwordless email OTP sign-in (`request-code`, `confirm-code`, `current`, `sign-out`, `forget`) using cryptographically random tokens, HMAC-signed session tokens, constant-time signature comparison, single-use 10-minute OTP expiry, and transactional email delivery via HTTPS API when `EMAIL_API_KEY` is configured.
- **FR-003**: The backend MUST persist `account`, `profile`, `brief`, `match`, `proposal`, `session`, and `payment` entities in D1 with atomic transaction support, server-side ownership enforcement on writes/private reads, and redaction of private email addresses on cross-user reads.
- **FR-004**: The backend MUST implement Stripe manual-capture payment intents (`hold` with `capture_method=manual` and idempotency key, `release` via capture, `lift` via cancel) and authenticated webhook signature verification (`Stripe-Signature`) via standard Web Crypto & HTTPS requests with zero third-party SDK bloat.
- **FR-005**: The backend MUST generate unique Jitsi Meet session links (`standIn: false`) and provide an OpenAI-compatible structured extraction endpoint (`draftProfile`, `suggestPrice`, `draftBrief`) constrained strictly to `CATALOGUE` tags with deterministic fallback.
- **FR-006**: The frontend (`src/product/adapters/`) MUST implement `AuthPort`, `StorePort`, `PaymentsPort`, `MeetingsPort`, and `AgentPort` over the Worker API, passing every existing contract suite (`authContract`, `storeContract`, `paymentsContract`, `meetingsContract`, `agentContract`), and switch on via `VITE_AGELY_API_URL` in `src/product/runtime.ts` while preserving 100% offline stand-in behavior when unset or `?mode=standin`.
- **FR-007**: All service status labels in `src/product/copy.ts` and UI errors MUST be registered in `site/i18n/messages/product.json`, translated across all 17 draft catalogs, and keep `ATTRIBUTION.md` and `desktop/assets/catalogs.json` up to date.

### Key Entities *(include if feature involves data)*

- **D1 Tables (`worker/migrations/0001_init.sql`)**: `entities` (keyed by `kind`, `id`, indexed buyer/expert/state columns + JSON payload), `auth_codes` (normalized email, code hash, expires_at, used_at), `auth_accounts` (email -> account_id), `auth_sessions` (token_id, account_id, expires_at), `payments_gateway` (payment key -> Stripe PaymentIntent ID, amount_cents, state).
- **Remote Adapters (`src/product/adapters/`)**: Client HTTP wrappers implementing the 5 port interfaces over a shared `ApiClient` with session bearer/cookie support.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 5 port contract suites (`authContract`, `storeContract`, `paymentsContract`, `meetingsContract`, `agentContract`) pass against the remote adapters wired directly to the Worker router + in-memory D1 test driver and mocked Stripe/LLM `fetch`.
- **SC-002**: End-to-end Worker API integration tests verify cross-device expert publish -> buyer match -> proposal -> accept (manual-capture PaymentIntent created + Jitsi room generated) -> mark held (Stripe capture triggered) and cancel-before-start (Stripe cancel triggered), plus authorization rejection for cross-account tampering.
- **SC-003**: Unconfigured builds (`VITE_AGELY_API_URL` unset) continue passing 100% of offline Playwright checks (`e2e/layout.spec.ts` zero external requests) and all 47+ Vitest suites without regression.
- **SC-004**: Zero secrets, private keys, or personal data appear in source control, configuration, or logs.

## Assumptions

- Deployment to Cloudflare (`wrangler deploy` + `wrangler d1 create` + `wrangler secret put`) is intentionally deferred for explicit owner execution once secrets (`SESSION_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `EMAIL_API_KEY`, `LLM_API_KEY`) are supplied.
- Initial live payouts to experts are handled out-of-band / manually as already disclosed on `ExpertEarningsScreen.tsx`, while buyer authorization holds and captures are automated via Stripe PaymentIntents.
- Buyer payment-method attachment (Stripe Checkout / SetupIntent flow for attaching a card before accept) is exposed cleanly via `/api/payments/setup` and surfaced when a live buyer prepares a proposal with no saved payment method on file.
