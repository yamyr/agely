# Implementation Plan: Objective Matching and Buyer Choice

**Branch**: `006-objective-matching` | **Date**: 2026-12-04 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006-objective-matching/spec.md`

## Summary

Replace Agely's biased ranking (`overlap width -> unbounded years -> insertion order`) with a deterministic, integer-scored, objective evaluation over five signals (`priceFit`, `availability`, `problemFit`, capped `experience`, and cold-start-neutral `reliability`) with brief-seeded deterministic tie-breaking and zero manual skill-priority UI. Expose up to 3 shortlisted candidates from `matchBrief` so buyers in `#/app` can compare objective reasons and explicitly choose which expert to propose to, while aligning the native GPUI walkthrough (`desktop/src/model.rs`) and marketplace simulator (`site/simulator/engine.js`) with the calibrated rules.

## Technical Context

**Language/Version**: TypeScript 7 (strict), React 19, Rust stable (edition 2024, GPUI desktop), plain ES modules (`site/simulator/`)
**Primary Dependencies**: None new (reuses existing React, Vitest 5, Vite 8, Playwright, axe-core, Rust `unicode-normalization`, `serde`)
**Storage**: Existing browser `localStorage` via `StorePort` (`agely.product.v1`); no schema-breaking change (`StoredMatch.selectedExpertId` and `MatchResult.candidates` default gracefully for older stored records)
**Testing**: Vitest (unit, use-case, component, simulator), Playwright + axe (E2E + layout/16px/focus audit), Cargo (`fmt`, `clippy`, `test`, `deny`), `check:i18n`, `export-desktop.ts --check`, `check:site`
**Target Platform**: Evergreen desktop & phone browsers (`src/` + `site/`), Apple Silicon macOS native GPUI (`desktop/`)
**Performance Goals**: Matching and signal aggregation for 20+ stored experts well under 2 seconds (existing SC-003)
**Constraints**: Pure offline computation, deterministic integer math across TS and Rust, no text below 16px, 56px controls, visible focus, no private buyer details exposed in `StoredMatch`
**Scale/Scope**: Updates `src/demo/domain/`, `src/product/`, `desktop/src/model.rs` (+ `screens.rs` / `assets/`), `site/simulator/engine.js`, `site/i18n/`, `e2e/`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Status |
| --- | --- | --- |
| I. Older Adults First | No new manual form on experts; shortlist cards keep >=16px text, 56px buttons, visible focus, plain language, no colour-only meaning; Playwright & axe sweep covers all routes. | Pass |
| II. People Decide, Agents Propose | Agent produces an explained shortlist; buyer explicitly selects a candidate and explicitly sends a proposal; nothing books or holds without human action. | Pass |
| III. Honest by Default | Signals come only from factual profile text and aggregate store counts (omitting availability claims when no live queue exists in the walkthrough); credentials stay marked self-declared; no new external service. | Pass |
| IV. Test-First | Failing unit, component, Rust, and E2E tests written before implementation; full 12-check verification suite run before shipping. | Pass |
| V. Simple Until Proven Otherwise | Pure deterministic TS/Rust functions and existing `StorePort`; zero new dependencies or backend calls; reuses `src/ui/tokens.css`. | Pass |
| VI. Owned and Attributed | No external assets or crates added; any model-drafted translations added to `site/i18n/catalogs/` are recorded in `ATTRIBUTION.md`. | Pass |
| Workflow | Spec Kit artifacts in `specs/006-objective-matching/`; branch `006-objective-matching` -> PR to `main`. | Pass |

**Post-design re-check**: All Phase 1 artifacts preserve backwards compatibility, keep all store/port boundaries intact (`screens/` call `usecases/` only), and add zero dependencies.

## Project Structure

### Documentation (this feature)

```text
specs/006-objective-matching/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/
│   └── requirements.md
├── contracts/
│   └── matching.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── demo/
│   ├── domain/
│   │   ├── types.ts            # MatchedCandidate, MatchScore, MatchOptions, ExpertMatchSignals
│   │   ├── match.ts            # Objective integer scoring, shortlist (top 3), brief-seeded FNV-1a tie-break
│   │   └── match.test.ts       # Domain unit tests for anti-bloat, load, problem fit, cold start, tie-break, shortlist
│   └── screens/
│       └── MatchScreen.tsx     # Preserves walkthrough match display using primary matched candidate
├── product/
│   ├── model/
│   │   └── types.ts            # StoredMatch.selectedExpertId
│   ├── usecases/
│   │   ├── match.ts            # Aggregate StorePort signals, shortlist localization, selectMatchExpert, isStale
│   │   ├── booking.ts          # sendProposal targets selected shortlist candidate
│   │   ├── brief.test.ts       # Product matching, privacy, selection, stale, SC-003 tests
│   │   └── booking.test.ts     # Proposing to non-#1 shortlisted candidate
│   └── screens/
│       ├── BuyerMatchScreen.tsx        # Shortlist cards with plain-language reasons & explicit Choose/Propose action
│       ├── BuyerMatchScreen.test.tsx   # Shortlist rendering, selection, stale & accessibility checks
│       └── BuyerProposalScreen.tsx     # Uses selected candidate (or active proposal expert)
desktop/
├── src/
│   ├── model.rs                # Mirror Competency/MatchResult/objective match_brief & unit tests
│   └── screens.rs              # Render MatchScreen consistently with updated MatchResult
└── assets/                     # Regenerated catalogs.json / content.json via bun run desktop:assets
site/
├── simulator/
│   ├── engine.js               # Calibrated priceFit + capped experience baseline (spread: false)
│   └── engine.test.js          # Verify baseline anti-bloat/cap + spread advantage
└── i18n/
    ├── messages/{app,product}.json
    └── catalogs/*.js           # 17 draft translations for new match/shortlist messages
e2e/
├── productHelpers.ts
├── product-buyer.spec.ts       # Multi-expert shortlist + choosing non-#1 candidate E2E journey
└── product-expert.spec.ts      # Verify expert onboarding stays simple without manual skill ranking
```
