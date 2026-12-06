# Data Model: Voice-First Onboarding, Example Problems & Sample Try-Out

## Port Extensions (`src/product/ports/index.ts`)

- `ServiceName`: `"sign-in" | "storage" | "agent" | "payments" | "meetings" | "voice"`
- `VoiceError`: `"unsupported" | "permission-denied" | "no-speech" | "cancelled" | "failed"`
- `VoiceListenResult`:
  - `{ readonly ok: true; readonly transcript: string }`
  - `{ readonly ok: false; readonly error: VoiceError }`
- `VoiceCapabilities`:
  - `readonly canListen: boolean`
  - `readonly canSpeak: boolean`
- `VoicePort`:
  - `capabilities(): VoiceCapabilities`
  - `listen(locale?: Locale): Promise<VoiceListenResult>`
  - `cancelListen(): void`
  - `speak(text: string, locale?: Locale): Promise<boolean>`
  - `stopSpeaking(): void`
  - `readonly status: ServiceStatus`
- `Ports`: adds `readonly voice: VoicePort`

## Domain / Draft Extensions

- `ProfileDraft` (`src/product/ports/index.ts`):
  - Adds `readonly exampleProblems?: readonly string[]`
- `ExpertProfile` (`src/product/model/types.ts`):
  - Existing `readonly exampleProblems: readonly string[]` is populated by `draftProfileFromInterview` from `draft.exampleProblems ?? []` (instead of `[]`) and editable via `updateExampleProblems(ctx, exampleProblems)`.
  - Validation for `updateExampleProblems`: trims each entry, drops blank lines, caps individual entry length cleanly or preserves concise plain sentences without inventing data.

## Sample Try-Out Data (`src/product/usecases/sample.ts`)

- Fixed fictional IDs (`sample-ruth`, `sample-nadia`, `sample-tariq`, `sample-harold`, `sample-lin`) written only when explicitly requested by the buyer on stand-in storage (`ctx.ports.store.status.connected === false`), never overwriting accounts/profiles with other IDs.
