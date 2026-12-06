# Tasks: Live Marketplace Adapters

**Input**: Design documents from `/specs/008-live-marketplace/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/live-adapters.md`

**Tests**: Required by Constitution Principle IV (test-first: failing tests verified before implementation).

## Phase 1: Worker Configuration, Schema & Connected Status Copy

- [X] T001 Create `worker/wrangler.jsonc`, `worker/tsconfig.json`, `worker/src/env.ts`, and `worker/migrations/0001_init.sql` with current compatibility date (`2026-12-07`), `nodejs_compat`, Workers logs/traces, D1 tables, and zero committed secrets.
- [X] T002 [P] Add `CONNECTED_LABELS` in `src/product/copy.ts` for all 5 live backend services (`sign-in`, `storage`, `agent`, `payments`, `meetings`).

---

## Phase 2: User Story 1 - Cross-Device Sign-In, Persistent Storage & Privacy Isolation (Priority: P1) 🎯 MVP

**Goal**: Implement Worker passwordless email OTP auth (`worker/src/auth.ts`, `crypto.ts`) and D1 persistent entity store (`worker/src/store.ts`) with atomic batch transactions, server-side ownership rules, and email redaction, plus frontend `makeRemoteAuth` and `makeRemoteStore` passing `authContract` and `storeContract`.

**Independent Test**: `authContract` and `storeContract` pass over `makeRemoteAuth`/`makeRemoteStore` connected to the Worker router + `memoryD1`; Worker integration tests verify OTP expiry/single-use, email redaction across accounts, cross-account write rejection (`403`), and atomic rollback / double-booking conflict protection.

### Tests for User Story 1

- [X] T003 [P] [US1] Write `worker/src/testing/memoryD1.ts` and failing tests in `worker/src/index.test.ts` (OTP expiry/single-use, HMAC cookie/bearer verification, cross-account email redaction, write rejection, atomic overlap booking protection) and `src/product/adapters/adapters.test.ts` (`authContract` + `storeContract` over remote HTTP client).

### Implementation for User Story 1

- [X] T004 [US1] Implement `worker/src/crypto.ts` (Web Crypto random codes, HMAC-SHA256 session tokens, `timingSafeEqual` verification) and `worker/src/auth.ts` (OTP issuance, Resend HTTPS email hook, confirm/current/sign-out/forget).
- [X] T005 [US1] Implement `worker/src/store.ts` (D1 CRUD + atomic `batch` transaction with overlapping confirmed session check, server-side ownership enforcement, and email redaction) and `worker/src/index.ts` auth + store routing.
- [X] T006 [US1] Implement `src/product/adapters/client.ts`, `src/product/adapters/auth.ts`, and `src/product/adapters/store.ts` (with read-your-writes local overlay buffer for `transaction`).

---

## Phase 3: User Story 2 - Manual-Capture Held Payments & Real Meeting Rooms (Priority: P1)

**Goal**: Implement Stripe manual-capture PaymentIntents + webhook signature verification (`worker/src/stripe.ts`), Jitsi Meet room generation (`worker/src/meetings.ts`), and frontend `makeRemotePayments` / `makeRemoteMeetings` passing `paymentsContract` and `meetingsContract`.

**Independent Test**: `paymentsContract` and `meetingsContract` pass against the Worker router with mocked Stripe `fetch`; integration tests verify `capture_method=manual`, idempotency keys, amount mismatch refusal, capture on `release`, cancel on `lift`, Stripe webhook signature verification, and valid non-stand-in Jitsi room URLs.

### Tests for User Story 2

- [X] T007 [P] [US2] Add failing contract tests (`paymentsContract`, `meetingsContract`) in `src/product/adapters/adapters.test.ts` and Stripe PaymentIntent / webhook signature / Jitsi room tests in `worker/src/index.test.ts`.

### Implementation for User Story 2

- [X] T008 [US2] Implement `worker/src/stripe.ts` (manual-capture PaymentIntents, capture, cancel, SetupIntent helper, Web Crypto `Stripe-Signature` verification) and `worker/src/meetings.ts` (Jitsi Meet links with `standIn: false`).
- [X] T009 [US2] Implement `src/product/adapters/payments.ts` and `src/product/adapters/meetings.ts` and expose `/api/payments/*` and `/api/meetings` in `worker/src/index.ts`.

---

## Phase 4: User Story 3 - Structured LLM Drafting & Runtime Switch (Priority: P2)

**Goal**: Implement OpenAI-compatible structured skill/brief extraction in `worker/src/agent.ts` (strictly constrained to `CATALOGUE` tags with deterministic fallback), `makeRemoteAgent` passing `agentContract`, and `VITE_AGELY_API_URL` runtime switching in `src/product/runtime.ts` while keeping offline stand-ins intact by default.

**Independent Test**: `agentContract` passes against `makeRemoteAgent`; Worker agent tests verify catalogue constraint (ignoring hallucinated LLM tags) and deterministic fallback when unconfigured; `runtime.ts` uses stand-ins when `VITE_AGELY_API_URL` is unset or `?mode=standin` and remote adapters when configured.

### Tests for User Story 3

- [X] T010 [P] [US3] Add failing tests for `agentContract` in `src/product/adapters/adapters.test.ts`, LLM tag-constraint + fallback tests in `worker/src/index.test.ts`, and `runtime.ts` live vs stand-in switching tests in `src/product/adapters/runtime.test.ts`.

### Implementation for User Story 3

- [X] T011 [US3] Implement `worker/src/agent.ts` (OpenAI-compatible `fetch` extractor constrained to `CATALOGUE` tags with fallback to `makeStandInAgent`) and `src/product/adapters/agent.ts`.
- [X] T012 [US3] Update `src/product/runtime.ts` to switch cleanly via `import.meta.env.VITE_AGELY_API_URL` (overridden by `?mode=standin`), preserving zero outbound requests in default builds.

---

## Phase 5: Translations, Attribution & Full Verification

- [X] T013 Register all new `CONNECTED_LABELS` messages in `site/i18n/messages/product.json`, add draft translations to all 17 `site/i18n/catalogs/*.js` files, update `ATTRIBUTION.md` and `src/product/copy.test.ts`, and run `bun run desktop:assets`.
- [X] T014 Run full verification (`tsc --noEmit`, `tsc -p worker/tsconfig.json`, `tsc -p e2e/tsconfig.json`, `vitest`, `check:i18n`, `export-desktop.ts --check`, `check:site`, `build`, `e2e`, `desktop/` Cargo checks) and record results in `specs/008-live-marketplace/verification.md`.
