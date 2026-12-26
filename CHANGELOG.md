# Changelog

## 0.2.3 — 2026-12-26

### Browser testing

- [Jiayi’s contribution](https://github.com/yamyr/agely/pull/62) adds opt-in
  screenshot comparisons for 19 walkthrough states at two window sizes.
  Reports include element positions, styles and browser errors to help
  developers trace a change.
- The [regression benchmark](tools/regression-bench/README.md) measures which
  defects the checks catch. An experimental fast mode selects tests based on
  the files that changed. The full CI checks remain in place.
- The 38 screenshot references still await human review. See the
  [visual testing guide](docs/tooling/visual-regression.md) for setup and limits.

### Mac walkthrough

- The walkthrough works as it did in 0.2.2. The Apple silicon installer
  remains a developer preview signed ad hoc without Apple notarization.

## 0.2.2 — 2026-12-14

### Mac walkthrough

- Text fields now use Unicode 18 rules to decide where the cursor stops when
  you move through text or delete a character. This updates
  `unicode-segmentation` from 1.13.3 to 1.14.0.
- The Apple silicon installer remains an ad hoc signed developer preview
  without Apple notarization.

### Website and tests

- Updated the website build tools to Vite 8.4.1 and the React plugin 6.3.1.
  Browser tests now use Playwright 1.65.2. The marketplace try-out is unchanged.

## 0.2.1 — 2026-12-13

### Mac walkthrough

- You can go back during a Codex interview without a late answer replacing
  the current conversation. If a reply fails, retry it without retyping or
  continue with the script.
- The app checks that the selected Codex model can answer before showing it
  as ready. It isolates each command and rejects incomplete or oversized replies.
- Text fields now handle composition, paste and keyboard focus more reliably.
  Agely loads translations as you use them and remembers your language offline.
  This release also corrects Hindi time labels and Simplified Chinese selection.
- The Apple silicon installer is an ad hoc signed developer preview. It has
  no Apple notarization.

### Website and marketplace try-out

- Back and Forward work when you open the marketplace directly. The walkthrough
  keeps the agreed price, duration and problem visible after a booking. Editing
  the terms before acceptance requires a fresh proposal.
- The walkthrough, marketplace and simulator agree on price comparisons.
  The simulator spends less time ranking large groups of experts.
- Agely verifies meeting links, times and payment receipts before confirming a
  booking. After an interrupted save, it looks for the existing booking or
  cancellation before asking you to retry.
- A delayed save can no longer replace an earlier decision in the same store.
  If it interrupts account deletion, you can retry or keep your account with
  the keyboard.
- The walkthrough and site support English and 17 draft translations.
  The marketplace try-out uses simulated accounts, meetings and payments.

### Connected marketplace development

- The Worker checks calendar conflicts and proposal decisions when the database
  commits a booking. Apply migrations 0002 through 0004 in order before upgrading
  an existing 0001 database. See the [setup guide](specs/008-live-marketplace/quickstart.md).
- Receipt recovery and provider responses were tested with offline fixtures.
  Live payment setup and reconciliation of holds without a booking remain open.
  This release does not enable real payments on the try-out.

## 0.2.0 — 2026-12-04

### Website and marketplace

- Replaced raw price-overlap width and unbounded seniority matching with objective five-signal evaluation (calibrated price fit, availability balance, brief problem relevance, 15-year capped experience, and cold-start-neutral reliability) plus deterministic per-brief tie-breaking across the walkthrough, marketplace try-out, and market simulator baseline.
- Added buyer choice among up to three shortlisted matches in the marketplace try-out, persisting the selected candidate into proposals and stale-match checks while keeping keyboard focus on retry.
- Added English and 17 draft translations for the new objective-matching messages, shortlist UI, and release notes.

### Desktop app

- Replaced the Tauri walkthrough with a native Rust/GPUI app for Apple silicon Macs. Preserved all 13 steps, editable drafts, explicit decisions, English and 17 draft translations, and optional local Codex conversations.
- Added native Unicode and IME text editing, keyboard navigation, visible focus while scrolling, saved language selection, and background Codex tasks that reject stale replies after a restart.
- Aligned native walkthrough matching with objective five-signal evaluation, 15-year experience cap, and brief-seeded tie-breaking.
- Published the first native GPUI Apple silicon macOS walkthrough installer (`Agely_0.2.0_aarch64.dmg`). This developer preview uses an ad hoc signature and has no Apple notarization.

## 0.1.3 — 2026-11-19

### Website

- Put the interactive demo, marketplace, and desktop downloads beside a shorter introduction. Added links to skip the header and jump to the story.
- Gave story text more room on phones, restored expense dates in the mobile cost ledger, and made both cost tables accessible by keyboard. In-page links move focus without reloading and links between pages keep the selected language.
- Consolidated navigation and action link sizing, improved long-heading wrapping, and added draft translations for the new navigation and release notes in all 17 supported languages.

### Desktop app

- Published an updated Apple silicon macOS walkthrough installer. This developer preview uses an ad hoc signature and has no Apple notarization.

## 0.1.2 — 2026-11-15

### Website

- Prevented repeated clicks from creating duplicate proposals or sessions in a marketplace tab. Only one proposal can be accepted for the same expert when the proposed times overlap.
- Kept keyboard focus on the action button after a failed send, withdrawal, acceptance, or decline so people can retry. Added draft translations for the withdrawal and decline errors in all 17 supported languages.

### Desktop app

- Published an updated Apple silicon macOS installer for the walkthrough. The developer preview uses an ad hoc signature and has no Apple notarization.

## 0.1.1 — 2026-11-15

### Website

- Kept the buyer’s latest time choice, rejected times skipped by a clock change, and brought the booking result into view after sending or withdrawing a proposal.
- Improved keyboard focus in the marketplace and simulator. People can request a replacement for an expired sign-in code without re-entering their email address.
- Added a localized link to the marketplace and automatic English captions to the demo video.
- Reduced the translation download to one request, kept the previous catalog URLs available, and sped up website checks while preserving coverage.

### Desktop app

- Clarified who received shipments and who owned tooling in the optional live Codex interview. Added specific guidance when Codex cannot check sign-in.
- Updated the Apple silicon macOS installer. This developer preview uses an ad hoc signature and has no Apple notarization.

## 0.1.0 — 2026-11-14

### Website

- Added the [marketplace try-out](https://agely.dev/app). In one browser you can try both roles, publish an expert profile, confirm a price, review a buyer brief, see why a match fits, book a session, and download a calendar invitation. Sign-in, meetings, and payments are simulated. The try-out keeps data in the current browser and sends no invitations or money.
- Extended English and 17 draft translations to marketplace screens. Improved language selection, localized price and duration entry, and recovery when the browser blocks storage. The simulator keeps its selected week when you change languages.
- Added a [releases page](https://agely.dev/releases/) with desktop downloads and version history.

### Desktop app

- Published the first Apple Silicon macOS installer. It includes the scripted Margaret and Dev walkthrough in English and 17 draft translations, with no account needed for the scripted experience.
- Kept optional live conversations through a locally installed and signed-in Codex CLI. This preview uses an ad hoc signature and Apple has not notarized it.

## 0.0.1 — Initial prototype

- Built the Tauri walkthrough for expert onboarding, pricing, a buyer brief, matching, booking, simulated earnings, and a reusable workflow. Added optional live Codex conversations with a scripted fallback.
- Launched the website with a demo video, a browser walkthrough, a market simulator, and a cost ledger that identifies estimates.
- Added English and 17 draft translations to the website and walkthrough. Added accessibility and browser checks, project governance, attribution, and the MIT licence.
- Used `0.0.1` as the source version. Desktop use was through a local build.
