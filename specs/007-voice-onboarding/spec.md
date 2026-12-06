# Feature Specification: Voice-First Onboarding, Example Problems & Sample Try-Out

**Feature Branch**: `007-voice-onboarding`
**Created**: 2026-12-07
**Status**: Draft
**Input**: User description: "Meet the constitution's voice-first requirement before live marketplace services connect, preserve expert example problems from onboarding for problem-fit matching, stop wiping answers on unmatched interviews/briefs, and provide an honest sample-experts try-out option so first-time visitors can experience matching immediately."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Voice-First Expert Onboarding & Spoken Alternatives (Priority: P1)

Margaret or Ruth, an older adult joining Agely as an expert, can complete her onboarding conversation, name her display name, set her price range, and revise skill wording by speaking aloud—and can have every question read aloud—without being forced to type on a keyboard, while still keeping suggested replies and typing available as alternatives. Every suggestion (profile, price, skill edit) remains an editable draft until she explicitly clicks to publish or confirm.

**Why this priority**: Constitution Principle I ("Older Adults First") requires that experts never be forced to fill in typed forms and explicitly requires voice support before any real marketplace service is connected.

**Independent Test**: Open the expert interview, price, and profile screens with voice capabilities available; speak a name, speak interview answers, speak a price range, and speak a skill wording edit; confirm drafts remain unconfirmed until explicitly saved/published and typing/suggested replies continue working identically when voice is unavailable or declined.

**Acceptance Scenarios**:

1. **Given** an expert starting onboarding on a device with speech input available, **When** asked for her name or an interview question, **Then** she can activate a voice control to speak her answer aloud, see clear listening status, and submit or edit the recognized answer—with suggested replies and typing still available.
2. **Given** an expert or buyer in an onboarding or brief conversation where spoken output is available, **When** she chooses to hear a question read aloud, **Then** Agely reads the current question clearly and stops cleanly if cancelled or when moving to the next question.
3. **Given** an expert on a device where voice recognition is unsupported or microphone permission is denied, **When** she visits the onboarding or pricing screens, **Then** Agely states honestly that voice input is unavailable on that device and keeps suggested replies and typing immediately usable without blocking progress.
4. **Given** an expert setting her price or updating a skill wording, **When** she speaks a range (such as "60 to 90") or new wording by voice, **Then** Agely fills the draft values for her inspection without confirming or publishing on her behalf.

---

### User Story 2 - Preserved Example Problems & Non-Destructive Retry (Priority: P1)

When an expert finishes the onboarding interview—including the question about a problem she is proud of solving—Agely keeps that example problem on her profile so buyers whose briefs match her concrete experience rank higher through problem-fit matching, and lets her add or edit example problems on her profile. Additionally, if the practice agent cannot recognize a skill at the end of an interview or buyer brief conversation, Agely preserves all prior answers and lets the person refine or retry their answer instead of erasing the entire conversation.

**Why this priority**: Currently the expert's answer about a problem solved is discarded (`[]`), weakening Spec 006's problem-fit signal, and an unmatched interview wipes all four answers—creating high frustration for older adults.

**Independent Test**: Complete an expert interview answering the "problem you're proud of solving" prompt; verify the saved profile stores that example problem, shows it on the profile screen, allows editing it, and contributes to buyer brief problem-fit matching. Also submit an unmatched answer on turn 4 of an interview or turn 1–3 of a brief and verify prior answers remain intact.

**Acceptance Scenarios**:

1. **Given** an expert answering the proud-problem interview question, **When** her draft profile is created, **Then** her answer is stored on her profile's example problems and remains editable on her profile screen.
2. **Given** an expert whose profile includes an example problem mentioning tooling ownership, **When** a buyer submits a matching brief about tooling ownership, **Then** matching recognizes that overlap in problem relevance and includes it in the fit explanation.
3. **Given** an expert or buyer whose completed conversation does not yet match a recognized skill, **When** the agent asks for more detail, **Then** previously entered answers remain visible and intact so the person only refines or adds detail rather than starting over from scratch.

---

### User Story 3 - Immediate Try-Out With Honest Sample Experts (Priority: P2)

A visitor opening the marketplace try-out directly from `agely.dev` to explore the buyer journey is not stuck facing an empty marketplace (`"No match yet"`) when no experts have been created in that browser yet. On the buyer home and empty-match views when running on stand-in storage, Agely offers an explicit, clearly labelled action to load sample fictional experts so the buyer can immediately experience multi-candidate objective matching and shortlist selection.

**Why this priority**: Without sample experts on stand-in storage, first-time visitors cannot experience Agely's core matching and buyer choice flow without role-playing an expert first.

**Independent Test**: Open `#/app` in a fresh browser as a buyer with zero stored experts; activate the explicit sample-experts loader; verify sample fictional experts appear labelled as demo/stand-in data, never overwrite real user profiles, and immediately produce a 3-candidate shortlist plus non-matched explanations when confirming a brief.

**Acceptance Scenarios**:

1. **Given** a buyer signed into the stand-in marketplace with no published experts stored locally, **When** they view buyer home or receive an empty no-match result, **Then** Agely offers a clearly labelled option to load sample experts (marked as fictional demo data).
2. **Given** a buyer who activates the sample-experts loader, **When** they confirm a contract-manufacturing brief, **Then** Agely matches against those sample experts and displays a multi-candidate shortlist alongside non-matched explanations.
3. **Given** a user who has already created real profiles in the same browser or is connected to live storage, **When** sample loading is offered or invoked, **Then** existing user profiles are never overwritten and sample loading is never shown when connected to live storage.

---

### Edge Cases

- What happens when a user switches languages or leaves the page while voice listening or read-aloud is active? Active speech recognition and spoken playback stop cleanly without updating stale state or dropping focus.
- What happens if microphone permission is blocked or no speech is heard? Agely announces an understandable, plain-language error inside an alert/status region, keeps keyboard focus on the voice control or retry button, and leaves typing/suggested replies ready.
- What happens when an expert speaks a price sentence containing extra words (e.g., "sixty to ninety dollars per 15 minutes" or "60 to 90")? Agely extracts a valid whole-dollar range when two positive dollar amounts are present and asks the expert to adjust clearly if invalid, without ever bypassing confirmation.
- What happens if an expert edits or clears their example problem on their profile? Changes persist through existing ownership/validation rules; blank edits are ignored or clear cleanly without disturbing published skills.
- What happens if sample experts are loaded more than once? Loading sample experts is idempotent and leaves any existing accounts/profiles with non-sample IDs untouched.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The marketplace MUST include a voice capability port (speech input and spoken question read-aloud) behind the port boundary, with truthful availability/status reporting in the shell's connected-services list.
- **FR-002**: Every expert-side input flow (display name, interview answers, skill wording revision, example problem update, and price range entry) MUST provide a spoken voice option when speech input is supported, alongside typing and/or suggested replies as alternatives.
- **FR-003**: Both expert and buyer conversation screens MUST allow the user to have the current agent question read aloud when spoken output is supported, and MUST cancel active speech/listening cleanly on navigation or language change.
- **FR-004**: Voice transcription MUST populate drafts or submit conversational replies only; publishing a profile, confirming a price, confirming a brief, and sending or accepting a proposal MUST remain separate explicit human actions.
- **FR-005**: The expert onboarding interview MUST preserve the expert's answer to the solved-problem prompt into the saved profile's example problems (whenever present and distinct from an empty value), and the expert profile screen MUST display and allow updating example problems.
- **FR-006**: When an expert interview or buyer brief conversation finishes without matching a recognized skill, the interface MUST preserve all previously submitted answers and allow the user to revise or add detail rather than resetting the conversation to empty.
- **FR-007**: When running on stand-in storage with zero matchable experts (or missing sample profiles), the marketplace MUST provide an explicit human action to load sample fictional experts (clearly labelled as demo data and never overwriting existing user-created accounts/profiles), and MUST NOT expose sample seeding when connected to live storage.
- **FR-008**: All new controls and notices MUST uphold Constitution Principle I (16px minimum text, 56px minimum primary control height, visible keyboard focus, non-color indicators, WCAG 2.1 AA) and MUST be registered and draft-translated across all 17 supported languages.

### Key Entities *(include if feature involves data)*

- **VoicePort**: Port contract defining `status`, `capabilities()`, `listen(locale)`, `cancelListen()`, `speak(text, locale)`, and `stopSpeaking()`.
- **ProfileDraft / ExpertProfile**: Extended (`ProfileDraft.exampleProblems?: readonly string[]`) so solved-problem answers flow cleanly from `AgentPort` into stored `ExpertProfile.exampleProblems`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In automated browser and unit tests with mocked speech capabilities, an expert can complete name entry, all four interview questions, profile wording/example-problem edits, and price confirmation using voice controls without typing a single character into a text input—and without auto-publishing or auto-confirming.
- **SC-002**: Interviewing an expert with a proud-problem answer stores it in `exampleProblems` and measurably lifts `problemFit` on matching buyer briefs.
- **SC-003**: Submitting an unmatched interview or brief keeps 100% of prior turns intact for immediate correction.
- **SC-004**: Clicking the sample-experts action in a fresh browser populates fictional experts in under 500ms, passes accessibility audits (axe WCAG 2.1 AA, 16px floor, overflow, focus rings), and immediately yields a 3-candidate shortlist for the flagship brief.

## Assumptions

- Browser speech recognition uses standard browser Web Speech APIs where supported (`SpeechRecognition` / `webkitSpeechRecognition`) and `speechSynthesis` for read-aloud, with no external third-party audio API or paid SaaS dependency required for Spec 007.
- A deterministic spoken-price parser handles whole-dollar numeric utterances (`"60 to 90"`, `"$75 to $110"`, `"60-90"`) and rejects unclear utterances cleanly with an accessible alert.
- Sample experts reuse the fictional characters established elsewhere in the repository (`ATTRIBUTION.md`: fictional names, zero real personal data).
