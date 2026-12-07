# Tasks: Free Message Board for Profile Collection

**Input**: Design documents from `/specs/009-free-message-board/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/board.md`

## Phase 1: Setup & Foundation

- [X] T001 Create D1 schema migration for `board_profiles` and `board_replies` in `migrations/0001_board.sql`
- [X] T002 [P] Add Cloudflare Pages static route exclusion (`include: ["/api/*"]`) in `site/_routes.json` and board API build flag (`__ENABLE_BOARD_API__`) in `vite.config.ts` and `src/vite-env.d.ts`
- [X] T003 [P] Add `functions/tsconfig.json` for strict TypeScript checking of Cloudflare Pages Functions
- [X] T004 Define board entities (`BoardProfile`, `BoardSkill`, `BoardReply`, `BoardProfileThread`, `CreatedBoardProfile`, bounds/errors) in `src/product/model/boardTypes.ts` and extend `CATALOGUE` with `"general-experience"` fallback tag in `src/product/model/catalogue.ts`
- [X] T005 Update `BoardPort` and `ServiceName` (`"board" | "agent"`) in `src/product/ports/index.ts`, board copy/labels in `src/product/copy.ts`, and context in `src/product/usecases/context.ts`

---

## Phase 2: Foundational (Validation, Shared Contract Suite, Stand-In & Backend Adapters)

**⚠️ CRITICAL**: Write tests first and observe them fail before implementing.

- [X] T006 [P] Write failing unit tests for board validation bounds (80/200/1200/100/160/240/1000 char caps, 1–5 skills, 0–80 years) and `detectRestrictedAdvice` enforcement in `src/product/model/boardValidation.test.ts`
- [X] T007 [P] Write shared `BoardPort` contract suite (list, filter, search, get, create with one-time `manageToken`, token-gated update/delete, unauthorized refusal, reply creation, restricted-advice refusal) in `src/product/ports/contract/board.ts`
- [X] T008 [P] Implement pure validation, normalization, SHA-256 token hashing, and restricted-advice checks in `src/product/model/boardValidation.ts` (making T006 pass)
- [X] T009 Implement `StandInBoard` over browser `KeyValue` (`agely.board.v1`) in `src/product/standins/board.ts` and wire `boardContract` into `src/product/standins/standins.test.ts` (making T007 pass for stand-in)
- [X] T010 Remove obsolete Spec 004/006 sign-in/payments/meetings/booking/match modules (`auth.ts`, `payments.ts`, `meetings.ts`, `store.ts`, `account.ts`, `brief.ts`, `match.ts`, `booking.ts`, `session.ts`, `money.ts`, `times.ts`, `ics.ts`, and their screens/tests) so `src/product/` contains only the free board and shared agent/catalogue modules

---

## Phase 3: User Story 1 & 4 — Browse Board + Cloudflare Pages Functions & D1 (`P1`/`P2`)

**Goal**: Any visitor lands directly on `#/app` without registration, browses/filters/searches collected profiles, and the frontend connects seamlessly to `/api/board/*` (Cloudflare Pages Functions + D1) or falls back cleanly to `StandInBoard`.

### Tests (write first, observe fail)

- [X] T011 [P] [US4] Write failing handler tests covering `GET /api/board/status` (bound vs unbound `DB`), `GET/POST /api/board/profiles`, `GET/PATCH/DELETE /api/board/profiles/:id`, `POST /api/board/profiles/:id/replies`, SQL parameter binding, token hashing, and error codes using an in-memory `D1Database` test double in `functions/api/board/board.test.ts`
- [X] T012 [P] [US4] Write failing `ApiBoard` HTTP adapter tests running `boardContract` over mocked `fetch` backed by the Pages Functions handlers in `src/product/adapters/apiBoard.test.ts`
- [X] T013 [P] [US1] Write failing route tests for `board`, `post`, `review`, `profile`, `edit`, and unknown-route redirects in `src/product/routes.test.ts`
- [X] T014 [P] [US1] Write failing component tests for `BoardScreen` (empty state, seeded profiles, topic filter, keyword search, clear filter, self-declared/free labels, navigation to `#/app/post` and `#/app/profile/:id`) in `src/product/screens/BoardScreen.test.tsx`

### Implementation

- [X] T015 [US4] Implement shared D1 queries, validation, SHA-256 token hashing, and JSON HTTP helpers in `functions/api/board/_shared.ts`, plus endpoints `functions/api/board/status.ts`, `functions/api/board/profiles.ts`, `functions/api/board/profiles/[id].ts`, and `functions/api/board/profiles/[id]/replies.ts` (making T011 pass)
- [X] T016 [US4] Implement `ApiBoard` HTTP `BoardPort` adapter in `src/product/adapters/apiBoard.ts` (making T012 pass) and wire capability/status detection in `src/product/runtime.ts`
- [X] T017 [US1] Implement `src/product/routes.ts` for `#/app` (`board`, `post`, `review`, `profile/:id`, `edit/:id`) and board use cases (list, filter, get thread, token store helpers) in `src/product/usecases/board.ts` (making T013 pass)
- [X] T018 [US1] Implement `BoardScreen` in `src/product/screens/BoardScreen.tsx`, shared status/navigation chrome in `src/product/ProductApp.tsx` and `src/product/screens/shared.tsx`, and board styling in `src/product/product.css` using `src/ui/tokens.css` (making T014 pass)

---

## Phase 4: User Story 2 — Guided Interview & Explicit Profile Posting (`P1`)

**Goal**: Older adults complete the conversational interview with suggested replies or optional typing (including careers outside the 13-tag catalogue), edit/review the draft with optional contact note and public disclosure, and explicitly click `"Post my profile to the board"`.

### Tests (write first, observe fail)

- [X] T019 [P] [US2] Write failing use-case tests for `draftBoardProfileFromInterview` (catalogue matches, non-catalogue fallback preserving user answers, localized answers, restricted-advice refusal on publish, `manageToken` retention, blocked `localStorage` tolerance when live board connected) in `src/product/usecases/board.test.ts`
- [X] T020 [P] [US2] Write failing component tests for `PostInterviewScreen` and `DraftReviewScreen` verifying nothing posts before clicking `"Post my profile to the board"`, skill editing/adding/removing, optional contact note, and restricted-advice error alert in `src/product/screens/PostFlow.test.tsx`

### Implementation

- [X] T021 [US2] Implement `draftBoardProfileFromInterview`, session draft persistence (`sessionStorage` fallback to memory), and `publishBoardProfile` in `src/product/usecases/board.ts` (making T019 pass)
- [X] T022 [US2] Implement `PostInterviewScreen` in `src/product/screens/PostInterviewScreen.tsx` and `DraftReviewScreen` in `src/product/screens/DraftReviewScreen.tsx` (making T020 pass)

---

## Phase 5: User Story 3 — Public Profile Thread, Replies & Same-Browser Edit/Remove (`P1`)

**Goal**: Any visitor can read a profile and post public replies without registration; the originating browser can edit or confirm-remove its profile via its `manageToken`.

### Tests (write first, observe fail)

- [X] T023 [P] [US3] Add failing use-case tests for `postReplyToProfile`, `editBoardProfile`, and `removeBoardProfile` (chronological ordering, restricted-advice/empty-field refusal, token verification) in `src/product/usecases/board.test.ts`
- [X] T024 [P] [US3] Write failing component tests for `ProfileThreadScreen` and `EditProfileScreen` (public replies, validation alerts, owner-only edit/remove visibility, two-step delete confirmation) in `src/product/screens/ProfileThreadScreen.test.tsx`

### Implementation

- [X] T025 [US3] Implement `postReplyToProfile`, `editBoardProfile`, `removeBoardProfile`, and `hasManageToken` in `src/product/usecases/board.ts` (making T023 pass)
- [X] T026 [US3] Implement `ProfileThreadScreen` in `src/product/screens/ProfileThreadScreen.tsx` and `EditProfileScreen` in `src/product/screens/EditProfileScreen.tsx` (making T024 pass)

---

## Phase 6: User Story 5 — Website CTAs, 18-Language Catalogs, Playwright Journeys & Polish (`P2`)

**Goal**: Update website links, app switcher, translations, E2E journeys, and documentation; verify every automated and visual accessibility check passes cleanly.

- [X] T027 [P] [US5] Update header switch copy in `src/App.tsx`, landing page CTAs in `site/index.html` and `site/releases/index.html`, and `/demo/#/app` selector in `scripts/site-check.mjs`
- [X] T028 [P] [US5] Update `site/i18n/messages/product.json` and `site/i18n/messages/website.json`, add draft translations for all new/updated strings to all 17 locale files in `site/i18n/catalogs/*.js`, record translation attribution in `ATTRIBUTION.md`, update `src/product/copy.test.ts` and `site/i18n/site.test.js` if needed, and regenerate/verify `bun run desktop:assets && bun scripts/export-desktop.ts --check`
- [X] T029 [P] [US5] Replace obsolete marketplace E2E specs (`product-shell.spec.ts`, `product-expert.spec.ts`, `product-buyer.spec.ts`, `product-booking.spec.ts`) with comprehensive board E2E journeys in `e2e/product-board.spec.ts`, update `e2e/productHelpers.ts`, `e2e/product-sweep.spec.ts`, and `e2e/product-i18n.spec.ts` (including `ApiBoard` HTTP stub test, language switching, blocked storage, 16px floor, focus rings, and WCAG 2.1 AA across `1440×900` and `960×640`)
- [X] T030 Update `AGENTS.md` (keeping <10 KB, passing `src/governance.test.ts`), `README.md`, and `package.json` (`pages:dev` helper script if appropriate)
- [X] T031 Run full validation suite (`tsc --noEmit`, `tsc -p functions/tsconfig.json`, `tsc -p e2e/tsconfig.json`, `bun run test`, `bun run check:i18n`, `bun scripts/export-desktop.ts --check`, `bun run build`, `bun run e2e`, `bun run check:site` + inspect screenshots, and `desktop/` `cargo fmt/clippy/test/deny`), fixing any issues until completely green

## Dependencies & Execution Order

- **Phase 1 (T001–T005)** -> sets up schema, config, types, and ports.
- **Phase 2 (T006–T010)** -> builds pure validation, `boardContract`, and `StandInBoard` (TDD).
- **Phase 3 (T011–T018)** -> delivers browseable board + Cloudflare Pages Functions + D1 (`US1` & `US4`).
- **Phase 4 (T019–T022)** -> delivers guided interview + explicit draft review (`US2`).
- **Phase 5 (T023–T026)** -> delivers public threads, replies & token-gated edit/remove (`US3`).
- **Phase 6 (T027–T031)** -> aligns website, translations, E2E journeys, docs, and runs full verification (`US5`).
