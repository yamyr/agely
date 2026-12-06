# Research: Voice-First Onboarding, Example Problems & Sample Try-Out

## Decisions

1. **VoicePort abstraction with browser Web Speech adapter + deterministic fallback**
   - **Decision**: Define `VoicePort` in `src/product/ports/index.ts` with `capabilities()`, `listen(locale)`, `cancelListen()`, `speak(text, locale)`, `stopSpeaking()`, and `status: ServiceStatus` (`service: "voice"`). Implement `makeBrowserVoice()` (wrapping `SpeechRecognition`/`webkitSpeechRecognition` and `speechSynthesis`) and `makeStandInVoice()` (used in tests and fallback environments).
   - **Rationale**: Keeps React screens strictly decoupled from browser speech APIs (`screens/` call `usecases/`/`VoicePort` helpers, never `window.SpeechRecognition` directly), requires zero npm dependencies, and makes every voice flow 100% deterministic in Vitest and Playwright via mocked/injected capabilities.
   - **Alternatives considered**: Recording audio blobs and shipping a third-party STT library; rejected for Spec 007 because browser Web Speech avoids dependencies/secrets and satisfies Constitution Principle I cleanly while keeping a replaceable `VoicePort` for future server STT adapters in Spec 008+.

2. **Spoken Price Parsing Without Compromising Strict Whole-Dollar Validation**
   - **Decision**: Add `parseSpokenPriceRange(transcript: string, locale?: Locale): PriceRange | null` in `src/product/usecases/voice.ts` reusing Unicode decimal normalization and strict USD rules (stripping `"per 15 minutes"`, rejecting decimals, negatives, and foreign currency tokens, accepting 2 whole numbers ordered `min..max` or a single whole number `n..n`). Spoken output populates form state for explicit human confirmation (`confirmPrice`) rather than bypassing confirmation.
   - **Rationale**: Preserves Constitution Principle II ("People Decide, Agents Propose") and matches `agent.ts`'s strict currency rules.

3. **Keyboard Focus Preservation in `ReplyPicker` & `Exchange`**
   - **Decision**: Place voice action buttons (`"Speak your answer"`, `"Read question aloud"`) in a `.voice-controls` bar immediately after `.replies` (above `"Or type your answer"`), keeping DOM focus order from the focused `<h3>` question heading directly to the first suggested reply on `Tab`.
   - **Rationale**: Preserves existing keyboard navigation journeys (`e2e/product-expert.spec.ts`, `e2e/product-buyer.spec.ts`) where `Tab` moves straight from the question heading to the first suggested reply, while keeping voice controls prominent and >= 56px tall.

4. **Preserving `exampleProblems` and Non-Destructive Unmatched Retries**
   - **Decision**: Extend `ProfileDraft` with optional `exampleProblems?: readonly string[]`, populate it from the `"proud"` interview turn in `makeStandInAgent().draftProfile`, save it in `draftProfileFromInterview`, and expose `updateExampleProblems` on `ExpertProfileScreen`. When `draftProfileFromInterview` or `draftBriefFromConversation` returns `"unmatched"`, keep all prior turns visible and prompt for a clarifying answer (`clarify` step) instead of wiping `answers` (`setAnswers([])`).
   - **Rationale**: Connects interview answers directly to Spec 006's `problemFitScore` and prevents older adults from losing four turns of input on a keyword miss.

5. **Honest Sample Experts Try-Out Loader (`loadSampleExperts`)**
   - **Decision**: Provide `sampleMarketplaceStats` / `loadSampleExperts(ctx)` use case and explicit UI prompt on `HomeScreen` / `BuyerMatchScreen` only when `ctx.ports.store.status.connected === false` and zero matchable non-sample experts (or zero matchable experts) exist. Seeds three fictional experts (`Ruth Adeyemi`, `Nadia Silva`, `Harold Brooks` + `Lin Zhao`—matching `ATTRIBUTION.md` fictional roster) with distinct prices and `exampleProblems`, never overwriting existing non-sample profiles.
   - **Rationale**: Unblocks first-time visitors on `agely.dev/demo/#/app` while strictly obeying Constitution Principle III ("Honest by Default": explicit action, clearly marked as sample/demo data, hidden in live storage mode).
