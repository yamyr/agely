# Implementation Plan: Live Marketplace Adapters

**Branch**: `008-live-marketplace` | **Date**: 2026-12-07 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/008-live-marketplace/spec.md`

## Summary

Implement the live production backend (`worker/` on Cloudflare Workers + D1) and client HTTP port adapters (`src/product/adapters/`) for all five marketplace services (`AuthPort`, `StorePort`, `PaymentsPort`, `MeetingsPort`, `AgentPort`), wired behind `VITE_AGELY_API_URL` in `src/product/runtime.ts`. Every remote adapter passes the existing shared port contract suites against the real Worker request router and an in-memory D1 test driver with mocked Stripe, email, and LLM `fetch` calls—without altering offline stand-in behavior when unconfigured or adding external npm dependencies.

## Technical Context

**Language/Version**: TypeScript 7 (strict) for both `src/product/adapters/` and `worker/src/`
**Primary Dependencies**: None new (standard Web Fetch, Web Crypto, D1 bindings, Stripe REST API, Resend HTTPS API, Jitsi URL generation, OpenAI-compatible REST API)
**Storage**: Cloudflare D1 (`worker/migrations/0001_init.sql`), tested locally with an in-memory D1 driver (`worker/src/testing/memoryD1.ts`)
**Testing**: Vitest (`authContract`, `storeContract`, `paymentsContract`, `meetingsContract`, `agentContract` on remote adapters + Worker API/webhook/security integration suite), `tsc -p worker/tsconfig.json`, `tsc --noEmit`, `check:i18n`, Playwright `e2e` (verifying offline stand-in preservation)
**Target Platform**: Cloudflare Workers (backend) + evergreen browsers (frontend)
**Performance Goals**: Atomic single-roundtrip D1 transactions and `<200ms` p95 API handling for non-LLM routes
**Constraints**: Zero hardcoded secrets, constant-time HMAC/signature comparisons (`crypto.subtle.timingSafeEqual`), server-side ownership enforcement & email redaction, strict `catalogue.ts` tag validation, offline default preserved
**Scale/Scope**: `worker/` (Wrangler config, SQL migration, router, auth, D1 store, Stripe REST/webhooks, Jitsi, LLM agent, tests), `src/product/adapters/`, `src/product/runtime.ts`, `src/product/copy.ts`, `site/i18n/`

## Constitution Check

| Principle | Gate | Status |
| --- | --- | --- |
| I. Older Adults First | Builds directly on Spec 007's `VoicePort` precondition; preserves all UI accessibility rules. | Pass |
| II. People Decide, Agents Propose | LLM agent strictly outputs drafts (`draftProfile`, `suggestPrice`, `draftBrief`) constrained to `CATALOGUE`; Stripe holds only on explicit `acceptProposal`, captures only on explicit `markSessionHeld`. | Pass |
| III. Honest by Default | `ServiceStatus.connected` dynamically reflects live vs stand-in mode; `?mode=standin` or unset `VITE_AGELY_API_URL` remains local & offline with stand-in notices intact. | Pass |
| IV. Test-First | Failing contract & Worker integration tests written before implementation; full repo check suite verified before PR. | Pass |
| V. Simple Until Proven Otherwise | Zero third-party backend SDKs; uses standard `fetch` + Web Crypto + D1 bindings on already-paid Cloudflare hosting. | Pass |
| VI. Owned and Attributed | Zero new dependencies or external visual assets; any new status labels translated and attributed in `ATTRIBUTION.md`. | Pass |
| Workflow | Spec Kit artifacts in `specs/008-live-marketplace/`; live deploy/secrets explicitly gated for human action. | Pass |

## Project Structure

```text
specs/008-live-marketplace/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/
│   └── requirements.md
├── contracts/
│   └── live-adapters.md
└── tasks.md

worker/
├── wrangler.jsonc
├── tsconfig.json
├── migrations/
│   └── 0001_init.sql
└── src/
    ├── env.ts                  # Typed Worker bindings & secrets contract
    ├── crypto.ts               # Web Crypto random OTPs, HMAC tokens, constant-time verification
    ├── auth.ts                 # Email OTP auth + Resend email delivery
    ├── store.ts                # D1 Store persistence, ownership checks, email redaction, atomic batch tx
    ├── stripe.ts               # Stripe PaymentIntents (manual capture) + webhook signature verify
    ├── meetings.ts             # Jitsi Meet room link creator
    ├── agent.ts                # OpenAI-compatible structured extractor + deterministic fallback
    ├── index.ts                # Worker fetch handler + CORS + JSON error handling + structured logs
    ├── testing/
    │   └── memoryD1.ts         # Deterministic in-memory D1Database implementation for local Vitest runs
    └── index.test.ts           # End-to-end Worker API, concurrency, auth/privacy & webhook tests

src/product/
├── copy.ts                     # CONNECTED_LABELS for live services
├── runtime.ts                  # Switch between remote adapters (VITE_AGELY_API_URL) and stand-ins
└── adapters/
    ├── client.ts               # Shared HTTP/token ApiClient
    ├── auth.ts                 # makeRemoteAuth
    ├── store.ts                # makeRemoteStore (buffered read-your-writes transaction -> batch)
    ├── payments.ts             # makeRemotePayments
    ├── meetings.ts             # makeRemoteMeetings
    ├── agent.ts                # makeRemoteAgent
    └── adapters.test.ts        # Runs all 5 shared port contract suites against the Worker router
```
