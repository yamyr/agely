# Implementation Plan: Voice-First Onboarding, Example Problems & Sample Try-Out

**Branch**: `007-voice-onboarding` | **Date**: 2026-12-07 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/007-voice-onboarding/spec.md`

## Summary

Add a `VoicePort` contract (`src/product/ports/index.ts`) backed by a zero-dependency browser Web Speech adapter (`src/product/standins/voice.ts`) and deterministic test stand-in so older adults can speak their name, interview answers, skill edits, example problems, and price range aloud—and hear questions read aloud—with typing and suggested replies remaining available and all publishing/confirmation gates staying explicit. Alongside voice, preserve interview answer #3 (`proud`) in `ExpertProfile.exampleProblems` (and allow editing it), keep prior turns intact on unmatched interviews/briefs, and add an explicit, honestly labelled sample-experts loader on stand-in storage so visitors from `agely.dev` can immediately test multi-candidate matching.

## Technical Context

**Language/Version**: TypeScript 7 (strict), React 19, ES modules (`site/i18n/`)
**Primary Dependencies**: None new (browser Web Speech APIs `SpeechRecognition` / `speechSynthesis` behind `VoicePort`, React, Vitest 5, Playwright, axe-core)
**Storage**: Existing `StorePort` (`agely.product.v1`); backwards-compatible with existing stored profiles (`exampleProblems` already exists on `ExpertProfile`)
**Testing**: Vitest (`voiceContract`, `agentContract`, use-case, screen component tests), Playwright + axe (voice-mocked expert journey, unmatched retry preservation, sample experts flow, existing shell/buyer/expert suites), `check:i18n`, `export-desktop.ts --check`, `check:site`, `desktop/` Cargo checks
**Target Platform**: Evergreen desktop & phone browsers (`src/product/`), preserving desktop walkthrough parity
**Performance Goals**: Instant UI voice status transitions and `<500ms` sample-expert loading
**Constraints**: No external voice network calls or secrets, strict `screens/` → `usecases/` → `ports/` layering, 16px floor, 56px primary controls, visible focus, no regression to existing `Tab` order in interviews/briefs
**Scale/Scope**: `src/product/` (`ports/`, `standins/`, `usecases/`, `screens/`, `copy.ts`, `product.css`), `site/i18n/`, `ATTRIBUTION.md`, `e2e/`

## Constitution Check

| Principle | Gate | Status |
| --- | --- | --- |
| I. Older Adults First | Satisfies voice requirement on every expert input (`name`, interview turns, profile wording, example problem, price range) with read-aloud, >=16px text, >=56px buttons, visible focus, and non-color state feedback. | Pass |
| II. People Decide, Agents Propose | Voice fills drafts/answers only; publishing profile, confirming price, confirming brief, and sending proposals remain explicit clicks. | Pass |
| III. Honest by Default | `VoicePort` truthfully reports browser speech availability in `ServiceStatus`; sample experts are explicitly user-loaded and clearly marked as stand-in demo data; hidden on live storage. | Pass |
| IV. Test-First | Failing contract, unit, component, and Playwright tests written before implementation. | Pass |
| V. Simple Until Proven Otherwise | Uses standard browser speech APIs behind `VoicePort` with zero new dependencies; reuses `src/ui/tokens.css`. | Pass |
| VI. Owned and Attributed | Zero external assets added; new draft translations recorded in `ATTRIBUTION.md`. | Pass |
| Workflow | Spec Kit artifacts in `specs/007-voice-onboarding/`; branch `007-voice-onboarding` -> PR to `main`. | Pass |

**Post-design re-check**: `screens/` invoke `usecases/` only; `ServiceStatusList` and existing `e2e/product-shell.spec.ts` stand-in assertions remain intact; `Tab` order from focused question headings to the first suggested reply is preserved.

## Project Structure

```text
specs/007-voice-onboarding/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/
│   └── requirements.md
├── contracts/
│   └── voice-onboarding.md
└── tasks.md
```

### Source Code (repository root)

```text
src/product/
├── copy.ts                            # Add STAND_IN_LABELS.voice & serviceNames.voice
├── ports/
│   ├── index.ts                       # VoicePort, VoiceCapabilities, VoiceListenResult, ProfileDraft.exampleProblems
│   └── contract/
│       ├── voice.ts                   # Shared VoicePort contract suite
│       └── agent.ts                   # Verify exampleProblems extraction in draftProfile
├── standins/
│   ├── voice.ts                       # makeBrowserVoice & makeStandInVoice
│   ├── agent.ts                       # Populate draft.exampleProblems from "proud" turn
│   └── standins.test.ts               # Run voiceContract on stand-in & browser-mocked adapters
├── runtime.ts                         # Wire voice: makeBrowserVoice(...)
├── usecases/
│   ├── testing.ts                     # Wire voice: makeStandInVoice() in testWorld
│   ├── voice.ts                       # voiceCapabilities, listenWithVoice, speakQuestion, stopVoice, parseSpokenPriceRange
│   ├── profile.ts                     # Save draft.exampleProblems; add updateExampleProblems
│   ├── sample.ts                      # countMatchableExperts & loadSampleExperts (stand-in only)
│   ├── voice.test.ts                  # Tests for spoken price parser, voice usecases
│   └── profile.test.ts                # Tests for exampleProblems persistence & updateExampleProblems
├── screens/
│   ├── shared.tsx                     # Voice-enabled ReplyPicker ("Speak your answer", "Read question aloud")
│   ├── ExpertInterviewScreen.tsx      # Voice name input, read-aloud, non-destructive unmatched clarification
│   ├── ExpertProfileScreen.tsx        # Display & edit/dictate exampleProblems & skill wording
│   ├── ExpertPriceScreen.tsx          # Voice price entry ("Speak your price") filling draft inputs
│   ├── BuyerBriefScreen.tsx           # Read-aloud & non-destructive unmatched clarification
│   ├── HomeScreen.tsx                 # Offer honest "Load sample experts" on stand-in when 0 matchable experts
│   ├── BuyerMatchScreen.tsx           # Offer honest "Load sample experts" when empty & stand-in
│   └── VoiceOnboarding.test.tsx       # Component tests for voice controls, retry retention & sample loader
└── product.css                        # Accessible voice control & status styling using tokens.css
site/i18n/
├── messages/product.json
└── catalogs/*.js                      # 17 draft translations
e2e/
├── product-expert.spec.ts             # Voice onboarding flow & non-destructive unmatched retry E2E
└── product-buyer.spec.ts              # Sample experts loader -> 3-match shortlist E2E
```
