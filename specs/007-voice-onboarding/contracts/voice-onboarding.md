# Contract: Voice Port, Example Problems & Sample Try-Out

## `VoicePort` Contract (`src/product/ports/contract/voice.ts`)

- `status.service === "voice"`.
- `capabilities()` returns `{ canListen: boolean, canSpeak: boolean }`.
- When `canListen === false`, `listen()` resolves `{ ok: false, error: "unsupported" }`.
- When `canSpeak === false`, `speak()` resolves `false`.
- `cancelListen()` and `stopSpeaking()` never throw even when idle.

## Product Use Cases

| Use Case / Helper | Behavior | Refuses / Guards |
| --- | --- | --- |
| `voiceCapabilities(ctx)` / `speakQuestion(ctx, text, locale)` / `listenWithVoice(ctx, locale)` / `stopVoice(ctx)` | Thin use-case wrappers around `ctx.ports.voice` so screens never touch `ports` directly. | Safe no-op / `{ ok: false, error: "unsupported" }` when unavailable |
| `parseSpokenPriceRange(transcript, locale)` | Extracts whole-dollar USD range (`{ min, max }`) from spoken utterances (`"60 to 90"`, `"$75"`). | Returns `null` on decimals, negatives, foreign currencies, or missing numbers |
| `draftProfileFromInterview(...)` | Writes `draft.exampleProblems ?? []` into `ExpertProfile.exampleProblems`. | `not-signed-in`, `empty-name`, `unmatched` |
| `updateExampleProblems(ctx, problems)` | Trims and saves updated `exampleProblems` on the expert's profile. | `not-signed-in`, `no-profile` |
| `countMatchableExperts(ctx)` | Returns count of currently matchable profiles (excluding acting user). | `not-signed-in` |
| `loadSampleExperts(ctx)` | Seeds fictional sample experts (3+ fits + non-matches) into stand-in store without overwriting user profiles. | Refuses `"live-storage"` if `ctx.ports.store.status.connected` is `true`, plus `not-signed-in` |

## UI Behavior

- **Expert Interview (`ExpertInterviewScreen.tsx`) & Buyer Brief (`BuyerBriefScreen.tsx`)**:
  - Question `"What should people call you?"` offers `"Speak your name"` when `canListen`.
  - Conversation questions offer `"Speak your answer"` when `canListen` and `"Read question aloud"` when `canSpeak`, placed after `.replies` in keyboard order.
  - When `draftProfileFromInterview` or `draftBriefFromConversation` returns `"unmatched"`, prior `answers` stay visible in `.conversation` and the user clarifies via a retry prompt instead of losing prior turns.
- **Expert Price (`ExpertPriceScreen.tsx`)**:
  - Offers `"Speak your price"` when `canListen`; fills `#price-min` and `#price-max` for explicit confirmation (`"Confirm my price"`).
- **Expert Profile (`ExpertProfileScreen.tsx`)**:
  - Displays `"Example problems solved"` and allows editing via typing or `"Speak an example"` (never auto-publishing).
- **Sample Experts (`HomeScreen.tsx` & `BuyerMatchScreen.tsx`)**:
  - When `store.status.connected === false` and `matchableCount === 0` (or no match yet with 0 matchable experts), renders a `.stand-in` callout with `"Load sample experts (demo data)"`.
