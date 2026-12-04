# Feature Specification: Objective Matching and Buyer Choice

**Feature Branch**: `006-objective-matching`
**Created**: 2026-12-04
**Status**: Draft
**Input**: User request: "relook at the ranking and overall evaluation of candidates, and let's brainstorm most unbiased objective ranking" with "buyer choice among top matches" and "drop manual skill ranking in favor of objective signals".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Unbiased, Objective Candidate Evaluation (Priority: P1)

When a buyer confirms a brief, Agely evaluates every eligible expert using objective, resistance-tested criteria rather than raw price-range width, unbounded seniority, account creation order, or self-declared skill rankings. An expert who quotes an artificially wide price range cannot outrank a tighter, well-aligned specialist; a veteran with 40 years does not automatically monopolize ties against an equally seasoned 34-year peer; newly joined experts with zero prior sessions face no cold-start penalty; and experts with lighter active workloads are favored so paid work spreads more evenly.

**Why this priority**: The matching rule governs who earns on Agely. Removing structural bias (range-bloat gaming, seniority lock-in, cold-start penalties, and insertion-order tie bias) directly serves Agely's mission of fair earnings for older adults without adding manual profile forms.

**Independent Test**: Seed competing eligible experts differing on range bloat, years above/below the experience cap, brief problem relevance, active workload, and historical acceptance/cancellation rate; confirm the brief and inspect candidate ordering, score breakdown, and deterministic tie-breaking across reloads and different briefs.

**Acceptance Scenarios**:

1. **Given** two eligible experts with identical experience and zero active load where Expert A quotes `$60–$90` and Expert B quotes `$1–$500` for a `$50–$100` budget, **When** matching runs, **Then** Expert A ranks ahead of Expert B because Expert A's range fits tightly inside the buyer's budget without range bloat.
2. **Given** two eligible experts with identical price fit and experience where Expert A has active confirmed sessions or waiting proposals and Expert B has none, **When** matching runs, **Then** Expert B ranks ahead of Expert A so demand spreads across available experts.
3. **Given** two eligible experts with identical price fit and availability where Expert A's skill description or example problems directly reference terms in the buyer's brief problem and Expert B's do not, **When** matching runs, **Then** Expert A ranks ahead of Expert B.
4. **Given** a newly joined expert with zero prior sessions and a veteran with 15+ years and many prior completions (both with identical price fit, problem fit, and zero current active load), **When** matching runs, **Then** the new expert is not penalized for having zero prior history.
5. **Given** two experts both having 15 or more years of experience (for example 18 and 40 years) and identical scores on all other criteria, **When** matching runs on different briefs, **Then** ties are broken deterministically per brief rather than by account creation order or unbounded years.
6. **Given** an expert with at least three answered proposals who repeatedly declines or cancels confirmed sessions, **When** matching runs against an equally qualified reliable or new expert, **Then** the unreliable expert ranks lower while still remaining eligible if no better fit exists.

---

### User Story 2 - Buyer Choice Among Top Matches (Priority: P1)

When more than one eligible expert fits a buyer's brief, Agely presents a shortlist of up to three top candidates—with plain-language reasons for each—rather than dictating a single winner. The buyer chooses which shortlisted expert to propose a session to, and that choice persists into the proposal and booking flow. Experts continue onboarding without any manual skill-ranking step.

**Why this priority**: Letting buyers choose from comparable top fits removes winner-take-all bias and fulfills Agely's core rule that agents propose and people decide.

**Independent Test**: Seed multiple matching experts, confirm a buyer brief, view the shortlist of up to three matches with plain-language reasons, select a candidate who is not ranked first, reload, and verify the proposal screen and sent proposal target that chosen expert.

**Acceptance Scenarios**:

1. **Given** three or more published, priced experts who fit a brief, **When** matching runs, **Then** up to three top candidates are shown as selectable matches, each displaying name, headline, experience, shared price overlap, and plain-language reasons for the fit, while any remaining qualifying experts appear in "Why not the others".
2. **Given** a shortlist with multiple matching candidates, **When** the buyer chooses the second candidate to propose a session to, **Then** that selection is saved with the match, persists across page reloads, and opens the proposal screen pre-filled for the chosen expert's shared price range.
3. **Given** a match where exactly one expert qualifies, **When** the buyer views the match screen, **Then** Agely displays that expert clearly with a direct action to propose a session, with no unnecessary selection friction.
4. **Given** a buyer who already selected an expert before that expert unpublished or repriced out of budget, **When** the buyer reopens the match or tries to propose, **Then** the match is flagged as no longer available and the buyer can re-run matching to get fresh availability and candidates.
5. **Given** an expert completing onboarding, **When** they review their draft profile, **Then** they can publish directly without ranking skills manually.

---

### User Story 3 - Shared Logic Across Walkthrough, Desktop, and Simulator (Priority: P2)

The browser walkthrough, native GPUI desktop walkthrough, and marketplace simulator share the same calibrated price-fit, capped-experience, problem-relevance, and brief-seeded tie-breaking domain logic so behavior and claims remain consistent everywhere in Agely.

**Why this priority**: Constitution and research rules keep one matching rule across walkthrough, product, and simulator instead of letting implementations drift.

**Independent Test**: Run the TypeScript domain tests, Rust GPUI model tests, and simulator engine tests; verify the scripted walkthrough and native app continue to match Margaret cleanly and simulator spread-work behavior remains intact.

**Acceptance Scenarios**:

1. **Given** the scripted walkthrough (`Margaret`, `Harold`, `Lin`) in both browser and native GPUI desktop apps, **When** matching runs on Dev's brief, **Then** Margaret still matches cleanly and Harold and Lin are shown with accurate non-match reasons.
2. **Given** the simulator running with work-spreading turned off versus turned on, **When** a balanced market scenario is simulated, **Then** the baseline uses the calibrated price-fit and capped-experience comparison and spreading work across experts still reaches a broader share of experts.

---

### Edge Cases

- What happens when an expert quotes a single-dollar range (`$75–$75`) inside a `$50–$100` budget? Inclusive span (`max - min + 1`) ensures the exact point price is treated as `span = 1` with full inside-budget coverage rather than zero width.
- What happens when a buyer's brief contains non-Latin text (Japanese, Chinese, Tamil, Hindi, Ukrainian) or no words matching profile text? Problem relevance safely evaluates to `0` (neutral across candidates) rather than breaking tokenization or disadvantaging non-English briefs.
- What happens when an expert already has an open waiting or accepted proposal for the same brief and the buyer revisits the match screen? The buyer cannot send a competing proposal for the same brief while one is waiting or accepted, and the proposal screen continues to show the active proposal's expert.
- What happens when `StoredMatch` was created before shortlist support (no `candidates` array or no `selectedExpertId` field)? Existing consumers fall back cleanly to the primary matched expert without failing to render or localize.
- What happens when two candidates tie identically on all objective criteria? Deterministic per-brief hashing produces the exact same order on every reload of that brief while varying fairly across different briefs.
- What happens to privacy when computing active load and reliability from store records? Only aggregate non-identifying counters (`activeLoad`, `answeredProposals`, `acceptedProposals`, `resolvedSessions`, `heldSessions`) are passed to matching; no other buyer's identity or private data ever appears in a stored match.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Matching MUST retain all existing binary eligibility gates: published profile, confirmed non-null price range, matching requested skill tag, non-empty price overlap with the buyer's budget, and excluding the buyer's own expert profile.
- **FR-002**: Matching MUST evaluate eligible candidates using five objective criteria without any manual skill-priority input:
  1. Calibrated price fit (rewarding how much of the expert's quoted range sits inside the buyer's budget and proximity to the budget midpoint, penalizing bloated ranges).
  2. Active availability / workload balance (preferring experts with fewer active confirmed sessions and waiting proposals).
  3. Problem-text relevance (matching meaningful terms from the buyer's confirmed brief against the expert's matched skill text, headline, and example problems).
  4. Diminishing-returns experience (capping experience credit at 15 years so seniority differences above 15 years do not create a monopoly).
  5. Cold-start-neutral reliability (treating experts with fewer than 3 answered proposals identically to high-acceptance peers, and penalizing only repeated declines or cancellations above that minimum sample).
- **FR-003**: When eligible candidates tie on overall objective score, tie-breaking MUST be deterministic per brief and MUST NOT depend on store insertion order or account ID lexicographic order alone.
- **FR-004**: Matching MUST return an ordered shortlist of up to 3 top qualifying candidates (when at least 1 qualifies), placing any additional qualifying candidates beyond the top 3 in the unchosen list with reason `"ranked"`.
- **FR-005**: Every shortlisted candidate MUST carry plain-language reasons explaining why they fit (covering skill match, shared price range, experience, and notable objective strengths such as tight budget fit, direct problem relevance, or open availability), without exposing raw internal scores or other buyers' data.
- **FR-006**: The buyer match screen MUST allow the buyer to inspect every shortlisted candidate and explicitly choose which candidate to propose a session to. Choosing a candidate MUST persist on the stored match and pre-fill the proposal screen for that chosen expert.
- **FR-007**: `sendProposal` and stale-match checks MUST operate against the buyer's currently selected shortlisted candidate (defaulting to the top-ranked candidate if none was explicitly changed) and MUST reject selecting any expert outside the brief's stored shortlist.
- **FR-008**: Expert onboarding MUST NOT require or display any manual skill-ranking screen or ranking controls.
- **FR-009**: The native GPUI desktop model (`desktop/src/model.rs`) MUST mirror the pure TypeScript matching evaluation rules (`matchBrief`) so native and browser domain rules stay aligned.
- **FR-010**: The marketplace simulator (`site/simulator/engine.js`) MUST use the calibrated price-fit and capped-experience baseline comparator when its work-spreading toggle is off.
- **FR-011**: Every new or updated user-facing message MUST be registered in the translation inventories, translated across all 17 supported draft locales, exported into fresh native assets, and checked for accessibility (16px floor, 56px controls, visible focus, WCAG 2.1 AA).

### Key Entities *(include if feature involves data)*

- **ExpertMatchSignals**: Optional aggregate workload and reliability metrics supplied per expert during product matching (`activeLoad`, `answeredProposals`, `acceptedProposals`, `resolvedSessions`, `heldSessions`), defaulting to cold-start neutral when omitted.
- **MatchedCandidate**: A shortlisted eligible expert entry carrying the public expert projection, matched skills, shared price overlap, objective factor flags/breakdown, and plain-language explanation lines.
- **StoredMatch**: Existing persisted match record extended with an optional `selectedExpertId` recording the buyer's chosen expert from the shortlist.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a seeded test where a range-bloating expert (`$1–$500`, 40 years) competes against a tightly priced specialist (`$60–$90`, 20 years) for a `$50–$100` budget, the specialist ranks first 100% of the time.
- **SC-002**: Across two otherwise identical experts where one has zero active sessions/proposals and the other has active load, the free expert ranks first 100% of the time; and a brand-new expert with zero history scores equal on reliability to a veteran with 100% acceptance.
- **SC-003**: Across 20 distinct briefs with identical tied candidates, tie-breaking distributes the #1 rank across candidates rather than giving 100% of #1 spots to the first-inserted account, while reloading any brief reproduces the exact same ranking 100% of the time.
- **SC-004**: Buyers can choose a non-#1 shortlisted candidate in the UI and complete a proposal flow to that chosen expert end-to-end in automated browser tests, passing all accessibility (axe WCAG 2.1 AA, 16px floor, focus rings) and overflow checks at both 1440×900 and 960×640.
- **SC-005**: All repository checks (`tsc`, Vitest, `check:i18n`, `export-desktop.ts --check`, `build`, Playwright E2E, `check:site`, and `desktop/` `cargo fmt`, `clippy`, `test`, `deny`) pass with zero warnings or regressions.

## Assumptions

- Existing binary eligibility rules (published, confirmed price, exact catalogue `skillTag` match, non-empty budget overlap) remain the foundation; free-text fuzzy tag matching is out of scope.
- Shortlist size of up to 3 candidates gives buyers meaningful choice while keeping one screen readable on phones and 960×640 windows (Older Adults First).
- No backend, network call, or external NLP/ML library is added; problem-text relevance uses pure deterministic Unicode tokenization over existing profile and brief fields.
- PR #50's manual skill-priority route and screen are omitted entirely rather than partially kept.
