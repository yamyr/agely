# Data Model: Objective Matching and Buyer Choice

## Domain Types (`src/demo/domain/types.ts` and `desktop/src/model.rs`)

### `ExpertMatchSignals` (optional per-expert input to `matchBrief`)
| Field | Type | Constraints / Default | Purpose |
| --- | --- | --- | --- |
| `activeLoad` | integer | `>= 0`, default `0` | Active `confirmed` sessions + `waiting` proposals |
| `answeredProposals` | integer | `>= 0`, default `0` | `accepted` + `declined` proposals |
| `acceptedProposals` | integer | `0..answeredProposals`, default `0` | Accepted proposals |
| `resolvedSessions` | integer | `>= 0`, default `0` | `held` + `cancelled` sessions |
| `heldSessions` | integer | `0..resolvedSessions`, default `0` | Completed `held` sessions |

### `MatchScore`
| Field | Type | Range | Meaning |
| --- | --- | --- | --- |
| `total` | integer | `0..100_000` | Weighted objective score |
| `priceFit` | integer | `0..1000` | Normalized inside-budget coverage & midpoint fit |
| `availability` | integer | `0..1000` | Open-load fairness (`1000 / (1 + activeLoad)`) |
| `problemFit` | integer | `0..1000` | Brief problem token overlap with matched skill / profile |
| `experience` | integer | `0..1000` | Capped experience (`min(years, 15) / 15`) |
| `reliability` | integer | `0..1000` | Cold-start-neutral (`<3` = `1000`) acceptance & completion |

### `MatchedCandidate`
| Field | Type | Meaning |
| --- | --- | --- |
| `expert` | `Expert` | Public expert projection (no private fields or email) |
| `matchedCompetencies` | `Competency[]` | Competencies matching `brief.competencyTag` |
| `overlap` | `PriceRange` | Shared range `overlap(expert.priceRange, brief.budget)` |
| `explanation` | `string[]` | Localized plain-language fit reasons |
| `score` | `MatchScore` | Objective factor breakdown |

### `MatchResult` (`kind === "match"`)
Retains existing top-candidate fields (`expert`, `matchedCompetencies`, `overlap`, `explanation`) for backwards compatibility, plus:
- `candidates?: readonly MatchedCandidate[]`: up to 3 top candidates in rank order (starting with `expert`).

## Product Types (`src/product/model/types.ts`)

### `StoredMatch`
| Field | Type | Default / Rule |
| --- | --- | --- |
| `id` | `string` | Brief ID |
| `computedAt` | `Instant` | UTC timestamp when match was computed |
| `result` | `MatchResult` | Result from `matchBrief` |
| `selectedExpertId` | `string?` | Buyer's chosen expert ID from `result.candidates`; falls back to `result.expert.id` |

## Validation & Privacy Invariants

- Aggregate signal computation in `src/product/usecases/match.ts` MUST NOT copy any buyer IDs, buyer names, or emails into `StoredMatch`.
- `selectMatchExpert(ctx, briefId, expertId)` MUST reject any `expertId` not present in the brief's stored `candidates` shortlist (`"expert-not-in-match"`), and MUST reject when the brief already has a `waiting` or `accepted` proposal (`"already-proposed"`).
- `isStale` and `sendProposal` MUST evaluate the resolved selected expert (`selectedCandidate(match)`).
