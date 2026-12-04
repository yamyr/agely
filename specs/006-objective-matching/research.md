# Research: Objective Matching and Buyer Choice

## R1. Preventing Price-Range Bloat Gaming

- **Decision**: Replace raw `overlap.max - overlap.min` with an inclusive-span composite `priceFit` (`0..1000`):
  - `insideRatio = overlapSpan / expertSpan` (70% weight)
  - `midpointAlignment = 1 - min(|expertMid - budgetMid|, maxSpan) / maxSpan` (30% weight)
  - where `span(r) = r.max - r.min + 1`.
- **Rationale**: Raw overlap width rewards quoting `$1–$500` over an honest `$60–$90` specialist. `insideRatio` collapses for bloated ranges (`51/500 = 0.102`), while inclusive `+1` span ensures single-dollar prices like `$75–$75` (`span = 1`) are never penalized as zero-width.
- **Alternatives considered**: Pure Jaccard (`overlapSpan / unionSpan`) penalizes exact narrow prices (`$75–$75` inside `$50–$100` gets `1/51`) as heavily as bloated ranges. Always picking the cheapest expert would drive a race to the bottom against older experts' earnings.

## R2. Replacing Manual Skill Priority With Objective Signals

- **Decision**: Omit manual skill-priority UI completely and evaluate skill alignment from existing brief and profile text (`problemFit`, `0..1000`): normalize (`NFKC`), lowercase, tokenize Unicode alphanumeric words (`>= 3` characters, excluding common function stopwords), and compute saturated overlap (`min(matched, denom) / denom`, `denom = min(briefTokens, 4)`) against the expert's matched skill label/description, headline, and `exampleProblems`.
- **Rationale**: Forced `1..N` self-ranking rewards 1-skill profiles over 5-skill profiles and invites keyword-order gaming without adding real signal. Problem-token matching uses evidence the expert already provides in their conversational profile and the buyer's confirmed brief, requires zero extra forms (Constitution Principle I), and fails safely to neutral (`0`) for terse or non-whitespace scripts.
- **Alternatives considered**: Adding a Core/Supporting toggle on the profile still introduces subjective self-reporting bias and extra UI steps. Fuzzy embeddings would add dependencies and violate Principle V.

## R3. Experience Cap and Cold-Start-Neutral Marketplace Signals

- **Decision**:
  - Cap `yearsExperience` credit at 15 years (`min(max(years, 0), 15) / 15`).
  - Pass aggregate `ExpertMatchSignals` computed from `StorePort` (`proposal` and `session` entities):
    - `availability = round(1000 / (1 + activeLoad))` where `activeLoad = confirmedSessions + waitingProposals`.
    - `reliability`: cold-start neutral (`1000`) when `< 3` answered proposals (`accepted + declined`) or `< 3` resolved sessions (`held + cancelled`), using Laplace-smoothed `(good + 1) / (total + 1)` only at `>= 3` samples.
  - Combine with integer weights: `35 * priceFit + 25 * availability + 20 * problemFit + 10 * experience + 10 * reliability` (`0..100_000`).
- **Rationale**: Prevents senior-number monopolies (`40 > 34`) and winner-take-all hoarding (addressing the `earningShare` failure identified by Agely's simulator), avoids locking out newly registered experts, and ensures identical integer math across TypeScript and Rust.
- **Alternatives considered**: Sorting strictly by `activeLoad` first (like simulator `spread: true`) would ignore poor price fit or repeated declines; weighting availability at 25% balances fairness with fit quality.

## R4. Deterministic Brief-Seeded Tie-Breaking and Buyer Choice

- **Decision**: Break exact total-score ties with a deterministic FNV-1a 32-bit hash of `${tieBreakerSeed}:${expert.id}` (using `brief.id` in the product and `${competencyTag}:${problem}` in the pure domain/walkthrough). Return up to 3 top candidates in `MatchResult.candidates` and store `StoredMatch.selectedExpertId` (defaulting to `candidates[0].expert.id`).
- **Rationale**: Eliminates account-creation / array-order bias while keeping reloads 100% deterministic. Giving the buyer a shortlist of up to 3 candidates directly fulfills Constitution Principle II ("People decide, agents propose") while preserving compatibility for single-match flows (`candidates.length === 1`) and legacy stored matches without `selectedExpertId`.
- **Alternatives considered**: Random tie-breaking on every render breaks reload stability; showing all qualifying experts without a limit clutters narrow 960×640 and phone screens.
