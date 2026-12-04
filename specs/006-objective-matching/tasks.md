# Tasks: Objective Matching and Buyer Choice

**Input**: Design documents from `/specs/006-objective-matching/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/matching.md`

**Tests**: Required by Constitution Principle IV (test-first: failing tests verified before implementation).

## Phase 1: Setup & Domain Types

- [X] T001 Extend `src/demo/domain/types.ts` with `ExpertMatchSignals`, `MatchScore`, `MatchedCandidate`, `MatchOptions`, and optional `candidates?: readonly MatchedCandidate[]` on `MatchResult` (`kind: "match"`).
- [X] T002 [P] Extend `src/product/model/types.ts` with optional `selectedExpertId?: string` on `StoredMatch`.

---

## Phase 2: User Story 1 - Unbiased, Objective Candidate Evaluation (Priority: P1) 🎯 MVP

**Goal**: Score eligible experts objectively using calibrated price fit (`0..1000`), availability/load balance (`0..1000`), problem-text relevance (`0..1000`), capped 15-year experience (`0..1000`), and cold-start-neutral reliability (`0..1000`), with brief-seeded deterministic FNV-1a tie-breaking and no manual skill-ranking UI.

**Independent Test**: Domain and product unit tests confirm range-bloat (`$1–$500` vs `$60–$90`), active-load spreading, brief-problem keyword matching, 15-year experience capping, cold-start neutrality (`<3` answered proposals/sessions), unreliable-expert demotion (`>=3` declines/cancellations), and brief-seeded tie distribution without insertion-order bias.

### Tests for User Story 1

- [X] T003 [P] [US1] Write failing domain unit tests in `src/demo/domain/match.test.ts` covering anti-range-bloat (`$1–$500` vs `$60–$90`), single-dollar range (`$75–$75`), active load fairness, problem-text token relevance (including non-Latin graceful neutral fallback), 15-year experience cap, cold-start reliability neutrality (`<3` vs `>=3` declines/cancellations), top-3 shortlist cap with `others` overflow (`"ranked"`), and deterministic brief-seeded tie-breaking.
- [X] T004 [P] [US1] Write failing product use-case tests in `src/product/usecases/brief.test.ts` verifying `runMatch` aggregates `StorePort` `proposal`/`session` signals without leaking buyer emails or private data into `StoredMatch`, favors open experts over busy experts, remains cold-start neutral, and distributes ties fairly across distinct briefs.

### Implementation for User Story 1

- [X] T005 [US1] Implement objective integer scoring (`priceFit`, `availability`, `problemFit`, `experience`, `reliability`), brief-seeded FNV-1a tie-breaking, top-3 shortlist slicing, and localized plain-language reason generation in `src/demo/domain/match.ts`.
- [X] T006 [US1] Update `src/product/usecases/match.ts` (`runMatch`) to aggregate `ExpertMatchSignals` per matchable expert from `StorePort` `proposal` and `session` entities, pass `tieBreakerSeed: brief.id`, initialize `selectedExpertId`, and localize all shortlisted candidates in `localizeStoredMatch`.

**Checkpoint**: User Story 1 domain and product matching tests pass.

---

## Phase 3: User Story 2 - Buyer Choice Among Top Matches (Priority: P1)

**Goal**: Let buyers inspect up to three shortlisted matches with plain-language reasons, explicitly choose any shortlisted expert (`selectMatchExpert`), persist that selection across reloads, and propose a session to the chosen expert.

**Independent Test**: Component, use-case, and Playwright journeys confirm buyers can view 1–3 candidates, select a non-#1 candidate, reload `#/app/buyer/match` and `#/app/buyer/proposal`, send a proposal to that chosen expert, and see stale handling when the selected candidate changes profile/price.

### Tests for User Story 2

- [X] T007 [P] [US2] Write failing use-case tests in `src/product/usecases/brief.test.ts` and `src/product/usecases/booking.test.ts` for `selectMatchExpert` (valid choice, `expert-not-in-match` refusal, `already-proposed` refusal, `not-yours` / `not-signed-in`), `selectedCandidate` fallback for legacy stored matches, `isStale` checking the selected expert, and `sendProposal` targeting the chosen non-#1 candidate.
- [X] T008 [P] [US2] Write failing component tests in `src/product/screens/BuyerMatchScreen.test.tsx` verifying 1-match layout, multi-candidate shortlist cards with plain-language reasons, explicit selection calling `selectMatchExpert` and navigating to `buyer-proposal`, and `"Why not the others"` rendering for overflow/non-matching experts.
- [X] T009 [P] [US2] Add Playwright journey in `e2e/product-buyer.spec.ts` testing multi-candidate shortlist display, choosing the non-#1 expert, reload persistence on proposal, sending a proposal to the chosen expert, and axe/16px/focus/overflow audits.

### Implementation for User Story 2

- [X] T010 [US2] Implement `selectedCandidate` and `selectMatchExpert` (`not-signed-in`, `not-yours`, `no-match`, `expert-not-in-match`, `already-proposed`) and update `isStale` in `src/product/usecases/match.ts`.
- [X] T011 [US2] Update `sendProposal` in `src/product/usecases/booking.ts` to resolve the target expert via `selectedCandidate` and validate against live `sharedRange`.
- [X] T012 [US2] Update `src/product/screens/BuyerMatchScreen.tsx`, `src/product/screens/BuyerProposalScreen.tsx`, and `src/product/product.css` using `src/ui/tokens.css` tokens to display shortlist cards, selection indicator, explicit `"Propose a session to {0}"` actions, and active proposal expert display.

**Checkpoint**: User Stories 1 and 2 pass Vitest and TypeScript checks.

---

## Phase 4: User Story 3 - Shared Logic Across Walkthrough, Desktop, and Simulator (Priority: P2)

**Goal**: Keep the browser walkthrough, native GPUI desktop (`desktop/src/model.rs`, `desktop/src/screens.rs`), and marketplace simulator (`site/simulator/engine.js`) aligned with the calibrated matching rules and localized messages.

**Independent Test**: Walkthrough unit/E2E tests, `cargo test` in `desktop/`, and `site/simulator/engine.test.js` pass while `bun run check:i18n` and `bun scripts/export-desktop.ts --check` are green.

### Tests for User Story 3

- [X] T013 [P] [US3] Add Rust unit tests in `desktop/src/model.rs` covering anti-range-bloat (`$1–$500` vs `$60–$90`), problem-text relevance, 15-year experience cap, top-3 shortlist cap, and deterministic brief-seeded tie-breaking.
- [X] T014 [P] [US3] Add simulator unit tests in `site/simulator/engine.test.js` verifying baseline calibrated price-fit anti-bloat and capped experience when `spread` is off while preserving `spread: true` reach improvement.

### Implementation for User Story 3

- [X] T015 [US3] Port `MatchScore`, `MatchedCandidate`, `MatchResult::Match.candidates`, objective integer scoring, brief-seeded FNV-1a tie-breaking, and plain-language explanation lines into `desktop/src/model.rs` and update `desktop/src/screens.rs`.
- [X] T016 [US3] Update `site/simulator/engine.js` baseline (`spread: false`) comparator to use calibrated inclusive price fit + capped 15-year experience + brief-seeded deterministic tie-break while preserving `spread: true` behavior.

---

## Phase 5: Translations, Polish & Full Verification

- [X] T017 Register all new English messages in `site/i18n/messages/app.json` and `site/i18n/messages/product.json`, add draft translations to all 17 files in `site/i18n/catalogs/*.js`, record draft translations in `ATTRIBUTION.md`, and regenerate `desktop/assets/*.json` via `bun run desktop:assets`.
- [X] T018 Review copy consistency across `src/demo/screens/MatchScreen.tsx`, `src/product/`, and `desktop/src/screens.rs`.
- [X] T019 Run all local verification checks (`tsc`, `tsc -p e2e/tsconfig.json`, `vitest`, `check:i18n`, `export-desktop.ts --check`, `build`, `build:site`, `desktop/` `cargo fmt`, `clippy`, `test`, `deny`) and record local + CI verification status in `specs/006-objective-matching/verification.md`.
