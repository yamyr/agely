# Tasks: Voice-First Onboarding, Example Problems & Sample Try-Out

**Input**: Design documents from `/specs/007-voice-onboarding/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/voice-onboarding.md`

**Tests**: Required by Constitution Principle IV (test-first: failing tests verified before implementation).

## Phase 1: Port & Draft Model Setup

- [X] T001 Extend `src/product/ports/index.ts` with `ServiceName` `"voice"`, `VoiceError`, `VoiceCapabilities`, `VoiceListenResult`, `VoicePort`, `Ports.voice`, and optional `ProfileDraft.exampleProblems`.
- [X] T002 [P] Update `src/product/copy.ts` with `STAND_IN_LABELS.voice`, `CONNECTED_VOICE_LABEL`, and `serviceNames` `"voice"` entry.

---

## Phase 2: User Story 1 - Voice-First Expert Onboarding & Spoken Alternatives (Priority: P1) 🎯 MVP

**Goal**: Provide `VoicePort` (`makeBrowserVoice` + `makeStandInVoice`), voice use-case wrappers (`voiceCapabilities`, `listenWithVoice`, `speakQuestion`, `stopVoice`, `parseSpokenPriceRange`), and accessible voice input / read-aloud controls on every expert input screen (and buyer brief read-aloud) while keeping suggested replies, typing, keyboard Tab order, and explicit confirmation gates intact.

**Independent Test**: Contract tests pass for `VoicePort`; spoken-price tests parse whole-dollar ranges and reject ambiguous/foreign inputs; component and Playwright tests with mocked Web Speech complete expert name, interview, wording/example edit, and price draft purely by voice without auto-publishing or auto-confirming.

### Tests for User Story 1

- [X] T003 [P] [US1] Write `VoicePort` contract suite in `src/product/ports/contract/voice.ts` and register it in `src/product/standins/standins.test.ts` (cover unsupported fallback, mocked recognition transcript, permission-denied / no-speech error mapping, and `cancelListen`/`stopSpeaking` safety).
- [X] T004 [P] [US1] Write failing unit tests in `src/product/usecases/voice.test.ts` for `parseSpokenPriceRange` (`"60 to 90"`, `"$75 to $110 per 15 minutes"`, `"75"`, Devanagari/Tamil digits, rejecting `"12.50 to 20"`, `"50 euros to 80"`, `"-10 to 50"`) and voice use-case wrappers (`listenWithVoice`, `speakQuestion`, `stopVoice`).
- [X] T005 [P] [US1] Write failing component tests in `src/product/screens/VoiceOnboarding.test.tsx` verifying voice name entry, voice interview answer submission, read-aloud toggle, voice price draft filling without auto-confirm, and graceful error alert when mic fails.

### Implementation for User Story 1

- [X] T006 [US1] Implement `makeStandInVoice` and `makeBrowserVoice` in `src/product/standins/voice.ts`, wire `makeBrowserVoice()` in `src/product/runtime.ts`, and wire `makeStandInVoice()` in `src/product/usecases/testing.ts`.
- [X] T007 [US1] Implement `src/product/usecases/voice.ts` (`voiceCapabilities`, `listenWithVoice`, `speakQuestion`, `stopVoice`, `parseSpokenPriceRange`).
- [X] T008 [US1] Update `src/product/screens/shared.tsx` (`ReplyPicker` voice listen + question read-aloud placed after `.replies` in keyboard order), `src/product/screens/ExpertInterviewScreen.tsx` (voice name input + cleanup on unmount/locale change), `src/product/screens/ExpertPriceScreen.tsx` (`"Speak your price"` filling draft fields), `src/product/screens/ExpertProfileScreen.tsx` (voice wording/example edits), `src/product/screens/BuyerBriefScreen.tsx` (read-aloud + voice answer), and `src/product/product.css` (`tokens.css` 56px buttons & focus).

---

## Phase 3: User Story 2 - Preserved Example Problems & Non-Destructive Retry (Priority: P1)

**Goal**: Populate `ExpertProfile.exampleProblems` from the `"proud"` interview turn, let experts view and update example problems on their profile, and preserve prior conversation answers when an interview or buyer brief finishes unmatched.

**Independent Test**: `agentContract` and `profile.test.ts` confirm `"proud"` is saved into `exampleProblems` and feeds into `matchBrief` `problemFit`; component and E2E tests confirm unmatched interview/brief answers stay visible for non-destructive revision.

### Tests for User Story 2

- [X] T009 [P] [US2] Extend `src/product/ports/contract/agent.ts` and `src/product/usecases/profile.test.ts` with failing tests verifying `draftProfile` extracts the `"proud"` turn into `exampleProblems`, `draftProfileFromInterview` saves `exampleProblems`, `updateExampleProblems` validates and persists edits, and `runMatch` leverages saved `exampleProblems` for `problemFit`.
- [X] T010 [P] [US2] Add failing component tests in `src/product/screens/VoiceOnboarding.test.tsx` verifying unmatched interviews (`ExpertInterviewScreen`) and unmatched briefs (`BuyerBriefScreen`) keep all prior answers visible and allow clarifying without starting over.

### Implementation for User Story 2

- [X] T011 [US2] Update `src/product/standins/agent.ts` (`draftProfile` extracts localized `"proud"` answer into `exampleProblems`), `src/product/usecases/profile.ts` (`draftProfileFromInterview` persists `draft.exampleProblems ?? []`; add `updateExampleProblems`), and `src/product/screens/ExpertProfileScreen.tsx` (render & edit/dictate `exampleProblems`).
- [X] T012 [US2] Update `src/product/screens/ExpertInterviewScreen.tsx` and `src/product/screens/BuyerBriefScreen.tsx` to preserve all entered turns when `"unmatched"` is returned and allow non-destructive revision/clarification.

---

## Phase 4: User Story 3 - Immediate Try-Out With Honest Sample Experts (Priority: P2)

**Goal**: Provide an explicit, honestly labelled sample-experts loader on stand-in storage (`loadSampleExperts`) so buyers opening `#/app` cold can immediately experience 3-candidate objective matching and shortlist selection without overwriting user-created profiles.

**Independent Test**: Unit tests verify `loadSampleExperts` seeds fictional experts idempotently on stand-in storage, refuses live connected storage (`"live-storage"`), and never overwrites non-sample accounts; E2E buyer journey loads sample experts on a cold browser and completes shortlist selection + proposal with full axe/layout checks.

### Tests for User Story 3

- [X] T013 [P] [US3] Write failing unit tests in `src/product/usecases/sample.test.ts` covering `countMatchableExperts`, `loadSampleExperts` idempotency, non-overwriting of existing profiles, and refusal when `store.status.connected` is `true`.
- [X] T014 [P] [US3] Add E2E tests in `e2e/product-expert.spec.ts` (voice-mocked onboarding + unmatched retry retention) and `e2e/product-buyer.spec.ts` (cold buyer loads sample experts -> 3-candidate shortlist + audit).

### Implementation for User Story 3

- [X] T015 [US3] Implement `src/product/usecases/sample.ts` (`countMatchableExperts`, `loadSampleExperts`) and surface the stand-in `"Load sample experts (demo data)"` control in `src/product/screens/HomeScreen.tsx` and `src/product/screens/BuyerMatchScreen.tsx`.

---

## Phase 5: Translations, Attribution & Full Verification

- [X] T016 Register all new English messages in `site/i18n/messages/product.json`, add draft translations across all 17 files in `site/i18n/catalogs/*.js`, update `ATTRIBUTION.md`, and run `bun run desktop:assets`.
- [X] T017 Run full verification (`tsc`, `tsc -p e2e/tsconfig.json`, `vitest`, `check:i18n`, `export-desktop.ts --check`, `check:site`, `build`, `e2e`, and `desktop/` `cargo fmt`, `clippy`, `test`, `deny`) and record results in `specs/007-voice-onboarding/verification.md`.
