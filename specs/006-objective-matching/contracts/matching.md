# Contract: Objective Matching & Buyer Shortlist Selection

## Pure Domain (`src/demo/domain/match.ts` & `desktop/src/model.rs`)

- `matchBrief(brief, experts, locale = "en", options?)`
  - `options.signals?: Readonly<Record<string, ExpertMatchSignals>>` — optional per-expert workload and reliability counts; omitted entries use neutral defaults (`activeLoad = 0`, `reliability = 1000`).
  - `options.tieBreakerSeed?: string` — deterministic tie-break seed (defaults to `${brief.competencyTag}:${brief.problem}`).
  - Returns `MatchResult`:
    - When `candidates.length === 0`: `{ kind: "none", reason: "price" | "competency", explanation, others }`.
    - When `candidates.length >= 1`: `{ kind: "match", expert, matchedCompetencies, overlap, explanation, candidates, others }`, where `candidates` contains up to `3` top-ranked `MatchedCandidate` items and `others` contains candidates ranked `4+` (`reason: "ranked"`) followed by `competency`, `price`, and `unpublished` non-matches.

## Product Use Cases (`src/product/usecases/match.ts` & `booking.ts`)

| Use Case | Actor | Behavior | Refuses when |
| --- | --- | --- | --- |
| `runMatch(ctx, briefId)` | Brief's buyer | Aggregates `ExpertMatchSignals` per matchable expert from `proposal` & `session` records, runs `matchBrief(..., { signals, tieBreakerSeed: brief.id })`, stores `StoredMatch` with `selectedExpertId = candidates[0].expert.id`. | `not-signed-in`, `not-yours`, `not-confirmed` |
| `selectMatchExpert(ctx, briefId, expertId)` *explicit* | Brief's buyer | Updates `StoredMatch.selectedExpertId` to `expertId` when chosen from the shortlist. | `not-signed-in`, `not-yours`, `no-match`, `expert-not-in-match`, `already-proposed` |
| `selectedCandidate(match)` | Pure helper | Returns the `MatchedCandidate` matching `selectedExpertId` in `result.candidates` (falling back to `result.expert` for legacy `StoredMatch`). | `null` when `result.kind === "none"` |
| `sendProposal(ctx, briefId, input)` *explicit* | Brief's buyer | Proposes to `selectedCandidate(match).expert.id` after checking `sharedRange` and open-proposal uniqueness. | Same as spec 004 (`no-match`, `stale-match`, `already-proposed`, etc.) |

## UI Behavior (`src/product/screens/BuyerMatchScreen.tsx` & `BuyerProposalScreen.tsx`)

- **Single candidate (`candidates.length === 1`)**: Shows `"Agely matched you with {0}"` and primary link/button `"Propose a session"`.
- **Multiple candidates (`candidates.length > 1`)**: Shows `"Agely found {0} matches for you"` and renders each candidate card with name, headline, experience, shared price overlap, objective reasons, current selection state (`Selected` indicator when active), and an explicit `"Propose a session to {0}"` button that calls `selectMatchExpert` and navigates to `#/app/buyer/proposal`.
- **Proposal screen (`BuyerProposalScreen.tsx`)**: Pre-fills and validates against the buyer's selected candidate (or active waiting/accepted proposal's expert when one exists).
