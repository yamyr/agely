# Feature Specification: Free Message Board for Profile Collection

**Feature Branch**: `009-free-message-board`

**Created**: 2026-12-07

**Status**: Draft

**Input**: User description: "Let's continue developping this project, let's make this a free message board for now, no registration required, just start collecting profiles"

## Overview

Agely currently gates `#/app` behind an email-and-code sign-in stand-in and stores profiles, briefs, matches, and simulated bookings only inside a single visitor's browser. Because no outside database is connected and registration adds friction before any real network exists, Agely cannot yet collect real expert profiles from visitors.

This feature replaces the `#/app` marketplace try-out with a **free, public, no-registration message board** so older adults and experienced practitioners can immediately share profiles and visitors can browse profiles and post public replies or questions. When deployed on Cloudflare Pages with a D1 database binding (`DB`), profiles and replies persist across all visitors and devices; when running locally, offline, or in automated browser checks without a D1 binding, the board runs on a clearly labelled browser stand-in behind the same `BoardPort` interface.

The Margaret and Dev scripted walkthrough (`#/`) and the native Rust/GPUI desktop app (`desktop/`) stay untouched and continue to run without storing anything.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Browse profiles on the free board with no registration (Priority: P1)

Any visitor opens `#/app` (or `agely.dev/app`) and sees the public message board right away without signing in or creating an account. They see a clear notice that profiles are free and self-declared, whether the board is connected to shared storage or running locally in one browser, a list of posted profiles (newest first), a search box and topic filter, and a prominent button to share their own profile.

**Why this priority**: Removing registration and landing directly on the live board is the core shift that lets visitors read collected profiles and immediately add their own.

**Independent Test**: Open `#/app` with no prior session or sign-in; verify no sign-in wall blocks access, seeded or newly posted profiles render with name, headline, skills, reply count, and free/self-declared status, and filtering by topic or keyword narrows the visible list cleanly.

**Acceptance Scenarios**:

1. **Given** a first-time visitor with no account or cookies, **When** they open `#/app`, **Then** they land directly on the free message board without seeing a sign-in or password screen.
2. **Given** profiles exist on the board across multiple topics, **When** the visitor filters by a topic or searches by keyword, **Then** only matching profiles are shown, and clearing the filter restores the full board.
3. **Given** no profiles match a filter or the board is empty, **When** the visitor views the board, **Then** a plain-language empty state explains why and offers a direct way to show all profiles or share a profile.
4. **Given** the board is running without a live D1 backend (local dev or test stand-in), **When** any screen loads, **Then** it visibly labels storage as local to the current browser.

---

### User Story 2 - Share a free profile through the guided interview and explicit review (Priority: P1)

Margaret or any experienced adult selects "Share your experience" (`#/app/post`), gives their display name, and answers four short conversational prompts using large suggested-reply buttons or optional typing (no pricing step, no email sign-in). Agely drafts a profile showing where each suggested skill came from—and if the person's free-text career doesn't match the built-in catalogue tags, drafts an editable profile around what they actually wrote instead of discarding their answers. On the review page (`#/app/review`), they can edit their name, headline, background summary, years, location, topics/skills, and an optional public contact note, see a clear notice that anything posted is public and self-declared, and explicitly click "Post my profile to the board" to publish it.

**Why this priority**: Collecting real profiles from older adults with low friction while upholding Older Adults First and People Decide is the main goal of this milestone.

**Independent Test**: Complete the guided interview with either suggested replies or custom career text (such as "I taught physics for 35 years"), verify nothing is published before clicking "Post my profile to the board", edit a field and add an optional contact note on review, post it, reload the page, and confirm the profile appears on `#/app` and on `#/app/profile/:id`.

**Acceptance Scenarios**:

1. **Given** a visitor on `#/app/post`, **When** they enter their name and complete the guided prompts via suggested replies or typed answers, **Then** Agely navigates to `#/app/review` with a pre-filled, editable draft and has NOT published the profile yet.
2. **Given** a visitor whose typed answers describe experience outside the built-in 13-tag skill catalogue, **When** the agent drafts the profile, **Then** their answers are preserved in the draft summary and an editable topic rather than rejected or cleared.
3. **Given** a draft on `#/app/review` that asks for or offers legal, medical, or financial advice, **When** the visitor tries to post it, **Then** posting is refused with a clear plain-language explanation and focus stays safe for editing.
4. **Given** a valid draft on `#/app/review`, **When** the visitor explicitly clicks "Post my profile to the board", **Then** the profile is saved to the board, a browser-local edit token is stored so they can later edit or remove their post from that browser, and they land on the published profile thread.

---

### User Story 3 - Read a profile thread, post public replies, and manage own post without accounts (Priority: P1)

Any visitor opens a profile (`#/app/profile/:id`) to read the person's full background, skills (with interview/edited origin), optional public contact note, and public conversation thread. Without registering, a visitor can write their name and a public question or message and post it to the thread. On the browser that originally created the profile (holding its opaque management token), the poster also sees explicit options to edit their profile (`#/app/edit/:id`) or remove it (with a two-step confirmation).

**Why this priority**: A message board needs both profile collection and open conversation, plus a friction-free way for a poster without an account to fix typos or remove their listing.

**Independent Test**: Post a profile, open its thread, post a public reply as another visitor, reload to confirm both profile and reply persist; edit the profile using the stored token and verify the update persists; attempt an unauthorized update/delete without the token and confirm refusal; finally confirm two-step removal deletes the profile and its replies.

**Acceptance Scenarios**:

1. **Given** a published profile on `#/app/profile/:id`, **When** a visitor submits a non-empty name and message, **Then** the reply is saved and appears in chronological order on the thread, persisting across reloads.
2. **Given** a reply containing restricted legal, medical, or financial advice terms, or empty fields, **When** submitted, **Then** it is refused with an accessible `role="alert"` message and nothing is stored.
3. **Given** a visitor on the same browser that posted the profile (holding its `manageToken`), **When** they open `#/app/profile/:id`, **Then** they can open `#/app/edit/:id` to update details or confirm removal of the profile.
4. **Given** a different browser or visitor without the profile's `manageToken`, **When** they open `#/app/profile/:id` or attempt an update/delete request directly, **Then** edit/remove controls are not shown and the backend refuses unauthorized changes.

---

### User Story 4 - Shared Cloudflare Pages Functions + D1 backend paired with a local stand-in (Priority: P2)

When deployed to Cloudflare Pages with a D1 database bound as `DB`, the frontend talks to `/api/board/*` Pages Functions so profiles and replies are stored in SQLite D1 and shared across all visitors. When `DB` is not bound or the app runs in local Vite dev / Playwright / static site-check mode, the board falls back transparently to an in-browser stand-in implementing the exact same `BoardPort` contract.

**Why this priority**: Real profile collection requires shared server storage on `agely.dev`, while offline development, Playwright E2E tests, and static site verification depend on a deterministic stand-in with zero failed network requests.

**Independent Test**: Run the shared `boardContract` test suite against both `StandInBoard` and the Cloudflare Pages Function + mock/SQLite D1 handler; verify `GET /api/board/status` reports `connected: false` cleanly when `DB` is absent and `connected: true` when present, and verify token hashing prevents token leaks in list/get responses.

**Acceptance Scenarios**:

1. **Given** Pages Functions invoked with a bound D1 database, **When** profiles and replies are created, listed, fetched, updated, and deleted via `/api/board/*`, **Then** all SQL queries use parameterized prepared statements, management tokens are stored hashed (never returned in public `GET` responses), and state persists across requests.
2. **Given** Pages Functions invoked without a `DB` binding, **When** `GET /api/board/status` is called, **Then** it returns HTTP 200 `{ connected: false }` rather than crashing, allowing the frontend to use the local stand-in honestly.
3. **Given** local Vite dev, Playwright E2E, or `scripts/site-check.mjs`, **When** `/demo/#/app` opens without `AGELY_BOARD_API` enabled, **Then** zero failing `/api/board/*` network requests occur and the stand-in notice is visibly displayed.

---

### User Story 5 - Website CTAs, accessibility, and 18-language support (Priority: P2)

The website (`site/index.html`, `site/releases/index.html`), the app header switcher (`src/App.tsx`), and `scripts/site-check.mjs` reflect the free message board at `#/app`, while preserving the scripted walkthrough (`#/`) with zero stored data. Every new or updated screen and website change passes Older Adults First checks (16px type floor, 56px primary controls, visible keyboard focus, managed focus on route changes, no colour-only meaning, WCAG 2.1 AA) and includes complete English source inventories and draft translations across all 17 non-English locales.

**Why this priority**: Consistency across the landing page, walkthrough, accessibility gates, and 18-language catalog is non-negotiable under the project constitution.

**Independent Test**: Run `tsc`, Vitest (`boardContract`, API handler tests, use cases, components, `governance`, `i18n-check`), `export-desktop.ts --check`, Playwright journeys (`desktop-1440x900` and `min-960x640`, English and localized switching), `check:site` across desktop/phone/dark views, and Rust desktop checks.

**Acceptance Scenarios**:

1. **Given** a visitor on `agely.dev` (`site/index.html`) or `#/` (walkthrough), **When** they select the board CTA, **Then** it opens `#/app` with their selected language preserved (`?lang=...#/app`), and returning to `#/` leaves walkthrough storage empty.
2. **Given** any board screen (`board`, `post`, `review`, `profile`, `edit`), **When** audited across desktop (`1440×900`) and narrow (`960×640` / `390×844`) viewports and switched between languages, **Then** zero axe WCAG 2.1 AA violations, zero text under 16px, zero horizontal overflow, and visible focus rings hold throughout.

---

### Edge Cases

- What happens when `localStorage` is completely blocked (private browsing or site data disabled)?
  - If the live Cloudflare board is connected, reading profiles, posting a profile, and posting replies STILL succeed without `localStorage` (only browser-local retention of `manageToken` is skipped with a plain note).
  - If running on the local stand-in without `DB`, the screen shows the existing localized `"Browser storage is unavailable"` fallback with a link back to the walkthrough (`#/`).
- What happens when someone navigates to an unknown `#/app/*` route or a deleted/missing `#/app/profile/:id`?
  - Unknown routes redirect cleanly to `#/app`; missing profile IDs show a plain `"This profile could not be found"` message with a link back to `#/app`.
- What happens when someone submits double-clicks on "Post my profile to the board" or "Post reply"?
  - In-flight guards prevent duplicate profile or reply rows, while keeping the action button focusable if a network/validation error requires retry.
- What happens when a user enters non-ASCII text, multi-script digits, or switches languages mid-interview or mid-reply?
  - Suggested replies remain canonical source strings translated on display; typed text, names, contact notes, and reply messages stay verbatim in the author's language; switching `#language` preserves in-progress form or interview state in place.
- What happens when someone enters excessively long text or malicious HTML/script strings in name, headline, contact note, or reply?
  - Server and client enforce clear length limits and validate required fields; React and static text rendering escape all user-authored text (never rendered as HTML).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `#/app` MUST open directly to the free public message board with zero sign-in, password, email verification, or registration gate.
- **FR-002**: The board MUST let visitors browse posted profiles (newest first), filter by topic/skill tag, and search across profile name, headline, summary, location, and skill labels.
- **FR-003**: Creating a profile (`#/app/post`) MUST use the guided conversational interview (display name plus suggested-reply questions with `"Or type your answer"` fallback) and MUST NOT require registration or price setting.
- **FR-004**: Profile drafting MUST convert interview answers into an editable draft (`#/app/review`) showing where each drafted skill came from, and MUST preserve custom/free-text answers even when no tag from the 13-item procurement/operations catalogue matches.
- **FR-005**: Publishing a profile MUST be an explicit human action (`"Post my profile to the board"`) on the review screen, after showing a clear notice that posted details and any optional contact note are public and self-declared.
- **FR-006**: Every profile MUST display `"Free"` and `"Credentials are self-declared. Agely has not checked this profile against any record."` (or group equivalent), and MUST support an optional public contact note without requiring one.
- **FR-007**: Anyone MUST be able to view a profile thread (`#/app/profile/:id`) and post a public reply/question with a display name and message, without registration.
- **FR-008**: Profiles and replies MUST pass the restricted-advice guard (`detectRestrictedAdvice`); content requesting or offering legal, medical, or financial advice MUST be refused with a clear explanation.
- **FR-009**: Posting a profile MUST issue an opaque `manageToken` stored only as a SHA-256 hash in shared storage (never returned in public reads) and saved in the poster's browser so they can edit (`#/app/edit/:id`) or remove (with confirmation) their own profile without an account.
- **FR-010**: All board reads and writes MUST go through a single `BoardPort` interface with a shared contract test suite (`boardContract`) satisfied by both `StandInBoard` (browser storage) and `ApiBoard` + Cloudflare Pages Functions (`/api/board/*` backed by D1 `DB`).
- **FR-011**: Pages Functions MUST use D1 prepared statements with bound parameters, return `200 { connected: false }` on `/api/board/status` when `DB` is unbound, and avoid exposing management token hashes or raw client secrets/PII in logs or responses.
- **FR-012**: Every screen MUST state honestly whether storage is connected to the shared Agely board or running in browser-only stand-in mode, and MUST state that posted content is public.
- **FR-013**: Every new or updated screen and website page MUST meet Older Adults First rules (no text below 16px, 56px primary controls, visible keyboard focus, managed focus on route change, no colour-only meaning, WCAG 2.1 AA) and register all UI strings across English and all 17 draft locales (`check:i18n`, `ATTRIBUTION.md`).
- **FR-014**: The scripted walkthrough (`#/`) and native GPUI desktop app (`desktop/`) MUST remain intact, and the walkthrough MUST store nothing.

### Key Entities

- **BoardProfile**: A published free expert profile (`id`, `name`, `headline`, `summary`, `yearsExperience`, `location`, `skills[]`, `contactNote`, `createdAt`, `updatedAt`, `replyCount`, `selfDeclared: true`).
- **BoardSkill**: A skill or topic listed on a profile (`id`, `tag`, `label`, `description`, `source: { kind: "interview", turn } | { kind: "edited" } | { kind: "added" }`).
- **BoardReply**: A public message or question on a profile thread (`id`, `profileId`, `authorName`, `message`, `createdAt`).
- **CreatedProfileResult**: Return value when creating a profile: the public `BoardProfile` plus the caller-only `manageToken`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A visitor can go from opening `#/app` to completing the guided interview, reviewing their draft, and posting a public profile in under 3 minutes with zero registration steps.
- **SC-002**: Both `StandInBoard` and the Cloudflare Pages Functions + D1 backend pass 100% of the shared `boardContract` suite (create, list, filter, get, reply, authorized update/delete, unauthorized refusal, restricted-advice refusal).
- **SC-003**: Automated Playwright journeys verify browsing, filtering, guided profile creation (both suggested-reply and non-catalogue free text), public replies, same-browser edit/remove, language switching across locales, blocked-storage handling, and zero axe/16px/overflow/focus failures across desktop (`1440×900`) and compact (`960×640`) viewports.
- **SC-004**: Website checks (`bun run check:site`) pass across desktop, phone (`390×844`), and dark mode with zero failed network requests (`>= 400`), zero text below 16px, zero horizontal overflow, and zero axe WCAG 2.1 AA violations.
- **SC-005**: All frontend (`tsc --noEmit`, Vitest, `check:i18n`, `build`), E2E (`tsc -p e2e/tsconfig.json`, `e2e`), site (`check:site`), and native (`export-desktop.ts --check`, `cargo fmt`, `clippy`, `cargo test`, `cargo deny`) checks pass with zero warnings or regressions.

## Assumptions

- Moderation at this stage relies on length bounds, restricted-advice detection, plain-language public-post warnings, and Cloudflare platform protections; adding Cloudflare Turnstile or admin moderation endpoints can follow in a dedicated spec once traffic warrants it.
- Profile `manageToken` stays in the posting browser's `localStorage`; clearing site data or switching browsers means the poster cannot edit that post self-serve (acceptable for a zero-registration initial board).
- Existing `src/demo/` walkthrough and `desktop/` native app remain separate from `#/app` and continue to use the Margaret & Dev story and matching domain logic.
- When `agely.dev` is deployed on Cloudflare Pages, the project owner creates/attaches the D1 database binding named `DB` in the Cloudflare Pages dashboard (and applies `migrations/0001_board.sql`) without committing a placeholder `database_id` that would break automated Pages builds.
