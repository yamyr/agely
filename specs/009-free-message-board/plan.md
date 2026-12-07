# Implementation Plan: Free Message Board for Profile Collection

**Branch**: `009-free-message-board` | **Date**: 2026-12-07 | **Spec**: [specs/009-free-message-board/spec.md](spec.md)

**Input**: Feature specification from `/specs/009-free-message-board/spec.md`

## Summary

Replace the `#/app` registration/simulated-marketplace try-out (`src/product/`) with a free, public, no-registration message board so Agely can start collecting real expert profiles and public replies immediately, while keeping the scripted Margaret & Dev walkthrough (`src/demo/`) and native GPUI desktop app (`desktop/`) intact. The board introduces a single `BoardPort` interface backed by both Cloudflare Pages Functions + D1 (`functions/api/board/*`, `migrations/0001_board.sql`) when deployed with a `DB` binding and an in-browser `localStorage` stand-in (`StandInBoard`) for offline development, Playwright tests, and static website verification.

## Technical Context

**Language/Version**: TypeScript ~7.0.2 (strict) + React 19.1, plain HTML/CSS/ESM (`site/`), SQLite SQL (`migrations/`), Cloudflare Pages Functions (ESM/TS)
**Primary Dependencies**: React 19, Vite 8 (build/dev), Vitest 5 + happy-dom (unit/contract/component tests), Playwright + `@axe-core/playwright` (E2E & a11y); zero new runtime npm or Cargo dependencies
**Storage**: Cloudflare D1 (`env.DB`) in Pages production/previews; `localStorage` (`agely.board.v1`, `agely.board.tokens.v1`) in `StandInBoard`; `sessionStorage` (`agely.board.draft.v1`) for unsaved interview drafts
**Testing**: Vitest (domain validation, `boardContract` over `StandInBoard` and Pages Function handlers, `ApiBoard` HTTP adapter, use cases, screens), `bun run check:i18n`, Playwright (`1440×900` and `960×640`), `bun run check:site` (`1440×900` light/dark and `390×844` phone), `cargo fmt/clippy/test/deny` in `desktop/`
**Target Platform**: Cloudflare Pages + modern browsers (`agely.dev/demo/#/app`, `/app` redirect)
**Project Type**: Full-stack web application (React SPA + Cloudflare Pages Functions + D1 + static landing site)
**Constraints**: Older Adults First (`>=16px` text, `>=56px` primary controls, visible focus, WCAG 2.1 AA, plain language, one decision per screen), People Decide (explicit post action), Honest by Default (public/self-declared/stand-in notices, restricted-advice refusal), no new external npm/Rust dependencies, 18-locale catalog parity, zero regressions to `#/` walkthrough or `desktop/`
**Scale/Scope**: Replaces `#/app` screens/ports/usecases in `src/product/`, adds `functions/api/board/*` + `migrations/0001_board.sql` + `site/_routes.json`, updates `src/App.tsx`, `site/index.html`, `site/releases/index.html`, `scripts/site-check.mjs`, `site/i18n/`, `ATTRIBUTION.md`, `AGENTS.md`, `README.md`, and Playwright `e2e/` board specs

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

1. **I. Older Adults First** — PASS (aligned with v2.1.0): Zero registration/sign-in forms; guided suggested-reply interview preserved with optional typing; `>=16px` text (`--text-xs`), `>=56px` primary controls (`--control-h`), visible focus rings, managed heading focus on route change, WCAG 2.1 AA verified by Playwright & `site-check.mjs`.
2. **II. People Decide, Agents Propose** — PASS: Guided conversation drafts a profile; nothing is saved or published until the person reviews/edits and explicitly activates `"Post my profile to the board"`. Editing and removing also require explicit user actions (and two-step confirmation for removal).
3. **III. Honest by Default** — PASS: Before posting and on every thread, notices state clearly that posts and contact notes are public, free, and self-declared. Storage status accurately reports `"Cloudflare Pages + D1: connected"` vs. `"Stand-in board: profiles and replies are kept only in this browser, on this device."` Restricted legal/medical/financial advice is checked and refused in both client and server layers.
4. **IV. Test-First, Verified Before Done** — PASS: `boardContract`, validation/domain tests, Pages Function handler tests, screen tests, and Playwright E2E journeys are written before/with implementation and verified across the full command set.
5. **V. Simple Until Proven Otherwise** — PASS: Zero new npm or Cargo dependencies. Uses `src/ui/tokens.css`, existing `detectRestrictedAdvice` and `CATALOGUE`/`makeStandInAgent`, and native Cloudflare Pages Functions + D1 SQLite via standard Web APIs.
6. **VI. Owned and Attributed** — PASS: No third-party fonts/media added; model-drafted 17-language translations for new UI strings are documented in `ATTRIBUTION.md`.

*Post-Phase 1 re-check*: All designs, data model bounds, API endpoints, and fallback rules preserve every gate above with zero complexity violations.

## Project Structure

### Documentation (this feature)

```text
specs/009-free-message-board/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/
│   └── requirements.md
├── contracts/
│   └── board.md
└── tasks.md
```

### Source Code (repository root)

```text
functions/
└── api/
    └── board/
        ├── _shared.ts                  # Validation, advice guard, SHA-256 hashing, D1 queries & HTTP helpers
        ├── status.ts                   # GET /api/board/status
        ├── profiles.ts                 # GET /api/board/profiles, POST /api/board/profiles
        └── profiles/
            ├── [id].ts                 # GET/PATCH/DELETE /api/board/profiles/:id
            └── [id]/
                └── replies.ts          # POST /api/board/profiles/:id/replies

migrations/
└── 0001_board.sql                      # D1 schema for board_profiles & board_replies

src/
├── App.tsx                             # Header switch link to "#/app" ("Free message board")
└── product/
    ├── ProductApp.tsx                  # Board shell, honest storage status, managed focus, routes
    ├── routes.ts & routes.test.ts      # Hash routes: board, post, review, profile/:id, edit/:id
    ├── runtime.ts                      # Detects D1 board API capability vs StandInBoard fallback
    ├── copy.ts & copy.test.ts          # Board stand-in/live labels & limits
    ├── product.css                     # Board & thread layout styles using src/ui/tokens.css
    ├── model/
    │   ├── boardTypes.ts               # BoardProfile, BoardSkill, BoardReply, errors, validation
    │   ├── boardValidation.ts & .test.ts # Pure validation, bounds, restricted-advice checks
    │   └── catalogue.ts & .test.ts     # Shared skill catalogue + general-experience tag
    ├── ports/
    │   ├── index.ts                    # BoardPort, AgentPort, ServiceStatus
    │   └── contract/
    │       ├── board.ts                # Shared BoardPort behavior suite
    │       └── agent.ts                # Existing AgentPort contract
    ├── standins/
    │   ├── board.ts                    # StandInBoard over browser KeyValue + SHA-256 tokens
    │   ├── agent.ts                    # Existing MakeStandInAgent
    │   ├── kv.ts                       # Existing safe KeyValue + memory()
    │   └── standins.test.ts            # Runs boardContract + agentContract
    ├── adapters/
    │   ├── apiBoard.ts                 # HTTP BoardPort adapter calling /api/board/*
    │   └── apiBoard.test.ts            # Tests ApiBoard against mock fetch / Pages handlers
    ├── usecases/
    │   ├── board.ts & board.test.ts    # Board use cases, interview drafting, token persistence
    │   └── context.ts                  # BoardContext { board, agent, tokens, now, newId, draftStore }
    └── screens/
        ├── shared.tsx                  # ReplyPicker, Exchange, ServiceStatusBanner, ScreenProps
        ├── BoardScreen.tsx & .test.tsx # Browse/filter/search profiles, CTA to post
        ├── PostInterviewScreen.tsx     # Guided interview with suggested replies & optional typing
        ├── DraftReviewScreen.tsx       # Edit drafted profile + optional contact + explicit Post
        ├── ProfileThreadScreen.tsx     # Profile details, public replies thread, reply form, edit/remove
        └── EditProfileScreen.tsx       # Same-browser profile editing via manageToken

site/
├── _routes.json                        # Invokes Pages Functions only on /api/*
├── index.html                          # Updated CTA copy to open the free message board
├── releases/index.html                 # Updated CTA link text to open the free message board
└── i18n/
    ├── messages/product.json           # Registered board UI strings
    ├── messages/website.json           # Updated website CTA string
    └── catalogs/*.js                   # Draft translations across all 17 non-English locales

scripts/
└── site-check.mjs                      # Verify /demo/#/app renders the board cleanly

e2e/
├── productHelpers.ts                   # Seed board profiles + productAudit (axe, 16px, overflow)
├── product-board.spec.ts               # Browse, filter, guided post, custom text, replies, edit/remove, API stub
├── product-sweep.spec.ts               # Every route in routes.ts audited for focus, 16px, WCAG 2.1 AA
└── product-i18n.spec.ts                # All 18 locales, mid-flow language switching, blocked storage
```

**Structure Decision**: Keep the board inside `src/product/` (replacing the obsolete sign-in/payments prototype screens and use cases) alongside Cloudflare Pages Functions in `functions/api/board/` and D1 migration `migrations/0001_board.sql`, while keeping `src/demo/` and `desktop/` untouched.

## Complexity Tracking

No constitution violations requiring justification.
