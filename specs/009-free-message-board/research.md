# Research: Free Message Board (`009-free-message-board`)

## 1. Hosting and Database Integration on `agely.dev`

- **Decision**: Implement shared persistence using **Cloudflare Pages Functions** under `functions/api/board/` backed by a **Cloudflare D1** database bound as `env.DB`, with schema migration in `migrations/0001_board.sql` and static-route exclusions in `site/_routes.json`. Pair this with a browser `localStorage` stand-in (`StandInBoard`) behind a shared `BoardPort` interface.
- **Rationale**: `agely.dev` already builds and deploys from this repository via Cloudflare Pages (`CF_PAGES=1` in `vite.config.ts`). Pages Functions execute alongside static assets with zero extra hosting platform or service cost, D1 uses prepared SQL statements (`env.DB.prepare(...).bind(...)`) with SQLite semantics, and keeping `site/_routes.json` (`include: ["/api/*"]`) ensures static pages (`/`, `/demo/*`, `/simulator/*`, `/costs/*`, `/releases/*`) remain free static requests.
- **Alternatives considered**:
  - *Supabase*: Requires creating and paying for/configuring a separate external service and secrets before collecting a single profile; deferred to paid marketplace scope.
  - *Workers KV*: Eventually consistent key-value store makes listing, filtering, reply-counting, and atomic cascading deletes awkward compared with SQLite D1.
  - *Committing a placeholder `wrangler.jsonc`*: In Cloudflare Pages, committing a Wrangler config overrides dashboard bindings and fails builds if `database_id` is a placeholder. Keeping `migrations/0001_board.sql` + `functions/` without a placeholder `wrangler.jsonc` lets PR previews and `main` continue deploying cleanly while allowing the owner to bind `DB` in the Cloudflare Pages dashboard (and local devs to run `wrangler pages dev ./dist --d1=DB`).

## 2. Detecting Live API vs. Stand-In Without Causing Static Check Failures

- **Decision**: Gate `/api/board/*` calls behind an explicit build/runtime capability flag (`__ENABLE_BOARD_API__`, true when `CF_PAGES === "1"` or `AGELY_BOARD_API === "1"`, or `window.__AGELY_BOARD_API__` in tests). When enabled, `browserContext()` checks `GET /api/board/status` (which returns HTTP 200 `{ connected: boolean }`); if `connected` is true, `ApiBoard` is used, otherwise `browserContext()` falls back honestly to `StandInBoard`. When disabled (Vite dev `:1420`, Playwright `:1493`, `scripts/site-check.mjs`), `browserContext()` uses `StandInBoard` directly without issuing network calls to `/api/board/*`.
- **Rationale**: Vite dev/preview returns HTML (`200 text/html`) for unknown API paths, and `scripts/site-check-server.mjs` returns `404` (causing `site-check.mjs` to fail on any `status >= 400`). Using an explicit capability flag plus a safe `200 { connected: false }` status response when `DB` is unbound avoids false 404s, avoids silent HTML parsing errors, and guarantees PR previews work gracefully even before `DB` is bound.
- **Alternatives considered**:
  - *Unconditional `fetch("/api/board/status")` on mount*: Would fail `scripts/site-check.mjs` with `404` and require altering the static site checker.

## 3. Passwordless Profile Management Without Registration

- **Decision**: When `POST /api/board/profiles` creates a profile, the server/stand-in generates a random opaque `manageToken`, stores only its SHA-256 hex digest (`manage_token_hash`) in storage, and returns `{ profile, manageToken }` once. The browser saves `manageToken` in `localStorage` under `agely.board.tokens.v1`. Subsequent `PATCH` or `DELETE` requests present `X-Manage-Token`, which the server/stand-in hashes and compares with constant-time equality before allowing edits or deletion.
- **Rationale**: Satisfies zero-registration profile collection while giving an older adult a straightforward way to fix a typo or take down their post from the browser they used. Storing only the SHA-256 hash ensures database reads or list responses never leak edit capability.
- **Alternatives considered**:
  - *No edit/delete capability*: Poor UX when someone makes a typo right after posting.
  - *Email magic codes*: Reintroduces registration friction that the user explicitly asked to remove.

## 4. Inclusive Profile Drafting Beyond the 13-Skill Catalogue

- **Decision**: Retain `makeStandInAgent()` and `CATALOGUE` for structured skill extraction when keywords match, and add a `general-experience` (`"Other experience"`) fallback in `draftBoardProfileFromInterview` when free-text interview answers do not match the 13 procurement/hospital/operations tags. On `#/app/review`, posters can edit their headline, experience summary, years, location, skill/topic labels (adding or removing topics), and an optional public contact note before clicking `"Post my profile to the board"`.
- **Rationale**: Real visitors on a public board come from teaching, trades, arts, medicine (non-advisory operations/mentoring), engineering, hospitality, and many other careers. Rejecting their interview and clearing their answers because they didn't type one of 13 seeded keywords would block profile collection.
- **Alternatives considered**:
  - *Replacing the guided chat with a blank form*: Conflicts with the user's choice (`Guided chat + draft review`) and Agely's Older Adults First principle.

## 5. TypeScript and Test Boundaries for `functions/`

- **Decision**: Keep pure validation, restricted-advice checks, SHA-256 token hashing, and D1 query logic cleanly typed using standard Web APIs (`Request`, `Response`, `crypto.subtle`) and minimal local D1 interfaces (no external Cloudflare package dependency required, keeping `package.json` zero-new-runtime-dependency per Constitution Principle V). Cover `functions/api/board/` directly in Vitest using an in-memory SQLite-like or contract-tested `D1Database` test double, plus Playwright tests exercising `ApiBoard` via route interception.
- **Rationale**: Adding no new dependencies keeps builds fast, avoids license/bundle bloat, and makes TypeScript typechecking (`tsc --noEmit`) cover `functions/` cleanly alongside `src/`.
