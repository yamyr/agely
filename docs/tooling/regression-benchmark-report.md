# Regression intelligence: final benchmark report (14 December 2026)

What changed between the original visual regression pilot and the improved architecture, measured
on the same controlled defects, on held-out cases written before any improvement, and on a fresh
set written for the change-aware fast mode. Every number here comes from an executed run; the
records are in `tools/regression-bench/baselines/`. Nothing here changes CI: `.github/workflows/`
is untouched, and fast mode is benchmark tooling only.

Commit hashes below are the ones that ran, from before the branch history was sanitised; see
[history-sanitisation.md](history-sanitisation.md) for the rewritten equivalents.

## Datasets and runs

| Set | Cases | Written | Used for |
| --- | --- | --- | --- |
| Main (`cases/`) | 20 defects, 5 non-defects | before phase 2 | development and the before/after comparison |
| Held-out (`cases/validation/`) | 8 defects, 3 non-defects | before phase 2, never read until run | one run each, after freezing |
| Fresh (`cases/fastmode/`, 678f157) | 9 defects, 3 non-defects | after the held-out run, before fast mode existed | evaluating fast mode, one run each |

All cases are patches against b9f06f6 (v0.2.1), applied in throwaway worktrees. Each run starts
with an unpatched control; every control passed with 0 failed and 0 flaky visual comparisons.

Implementations:
- **Original pilot**: 092f3d9. 3 states at 2 viewports, plus the repository's checks.
- **Improved, full verification**:
  - freeze 1 (6873107) on the main set;
  - freeze 2 (dec1e9e: freeze 1 plus one path fix) on the held-out set;
  - cac29dc on the fresh set.
  - It adds 19 walkthrough states at 2 viewports, diagnostics and evidence, report-only impact
    analysis and fault localisation.
- **Improved, fast mode**: cac29dc, `--profile targeted`. It runs only the selected states, unit
  files and e2e journeys, and falls back to full verification when unsure.

## Detection: before and after

Blocking detectors only, the way the original baseline was scored.

| Set | Mode | TP | FN | FP | TN | Precision | Recall |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Main (25) | Original pilot | 10 | 10 | 1 | 4 | 90.9% | 50.0% |
| Main (25) | Improved, full | 17 | 3 | 1 | 4 | 94.4% | **85.0%** |
| Main (25) | Fast mode (development run) | 17 | 3 | 1 | 4 | 94.4% | 85.0% |
| Held-out (11) | Original pilot | 4 | 4 | 1 | 2 | 80.0% | 50.0% |
| Held-out (11) | Improved, full | 6 | 2 | 1 | 2 | 85.7% | **75.0%** |
| Fresh (12) | Original pilot | 6 | 3 | 1 | 2 | 85.7% | 66.7% |
| Fresh (12) | Improved, full | 7 | 2 | 1 | 2 | 87.5% | **77.8%** |
| Fresh (12) | Fast mode | 7 | 2 | 1 | 2 | 87.5% | **77.8%** |

**Revised scoring, reported separately: gate scan counted.** `impact.mjs` flags weakened,
skipped and focused tests. It is report-only, so the main score above does not count it. This
second view was decided before any improved result was read.

| Set | Mode | Precision | Recall |
| --- | --- | --- | --- |
| Main | Improved, full | 95.0% | 95.0% |
| Held-out | Improved, full | 87.5% | 87.5% |
| Fresh | Improved, full | 88.9% | 88.9% |
| Fresh | Fast mode | 88.9% | 88.9% |

**The only false positive in every set is the intended visual change** (N1, VAL-N1, FM-N1). The
platform does not approve visual changes, so an intended change always needs a person to review
and accept the new reference. No refactor case (11 in all) failed any check in any mode.

### By category (detected / cases, blocking detectors)

| Category | Main: pilot | Main: improved | Held-out: pilot | Held-out: improved | Fresh: pilot | Fresh: improved (full and fast) |
| --- | --- | --- | --- | --- | --- | --- |
| Visual | 1/4 | 4/4 | 1/3 | 2/3 | 1/2 | 1/2 |
| Functional | 2/4 | 4/4 | 2/2 | 2/2 | 2/2 | 2/2 |
| Runtime | 0/2 | 2/2 | 0/1 | 1/1 | 0/1 | 1/1 |
| Accessibility | 4/5 | 4/5 | 1/1 | 1/1 | 2/2 | 2/2 |
| Static | 2/2 | 2/2 | — | — | 1/1 | 1/1 |
| Test integrity | 1/3 | 1/3 (3/3 with gate) | 0/1 | 0/1 (1/1 with gate) | 0/1 | 0/1 (1/1 with gate) |

The gains are in visual and runtime defects on screens the pilot never captured. Runtime errors
are now caught as console errors while a state is reached.

### Defects every mode still misses

| Case | What | Why |
| --- | --- | --- |
| VAL-V3, FM-V2 | CSS changes in the product app | The product app has no visual states; only the demo walkthrough does |
| A5 | A status message no longer announced | No check looks at live regions |
| T1, T2, VAL-T1, FM-T1 | Weakened assertion, skipped journey, dropped alert text, `it.only` | Seen only by the report-only gate scan |

## Mapping and localisation, measured separately

| Measure | Main | Held-out | Fresh |
| --- | --- | --- | --- |
| **Forward** (change to states): changed states selected beforehand | 58/58 (100%) | 10/10 (100%) | 20/22 (91%) |
| Share of states selected | 45.3% | 25.8% | 24.6% |
| Cases where every state was selected because impact was uncertain | 3/25 | 1/11 | 0/12 |
| **Reverse** (failure to code): true root-cause line ranked first | 17/17 | 6/6 | 7/7 |
| **Confirmed root cause** (single-hunk revert makes the failing check pass) | 16/17 | 6/6 | 6/7 |
| Wrong confirmations | 0 | 0 | 0 |

- **Main set: 16/17 confirmed.** The one exception was F1. localise.mjs compared Vitest's
  `/private/var/...` paths with `/var/...`, so the revert check found no tests.
  - Freeze 2 fixed that. Re-checking F1 under freeze 2 confirmed it (17/17); this result is
    reported separately in `baselines/f1-recheck-freeze2-2026-12-14`.
  - The frozen result stays 16/17.
- **Fresh set: 6/7 confirmed.** The exception was FM-R1, which changes an opening tag and its
  closing tag.
  - Reverting either line alone leaves code that does not compile, so the check still fails.
  - The localiser correctly stopped at "possible".
- **Fresh set: 2 changed states missed.** These are FM-F1's two match-screen states. See fast
  mode below.

**Scoring corrections**, made while reading the main results; they change measurement only:
- `impact-score.mjs` compared state keys with and without `.png`, which first gave 0% forward
  recall;
- it keyed unreached states by title;
- it skips set-aside records.

## A4 end to end: one defect from patch to confirmed cause

**The change.** One line of `src/demo/demo.css` (case `A4-speaker-below-floor`):

```diff
 .turn__speaker {
   display: block;
-  font-size: var(--text-xs);
+  font-size: 0.8125rem;
```

**Screenshots.** 10 visual checks failed: interview/completed, profile/draft, pricing,
briefChat/completed and debrief/completed, each at both viewports. Below is interview/completed at
1440×900: the reference, the patched page and Playwright's diff.

![Expected, actual and diff of the interview screen](evidence/a4-interview-completed.png)

**DOM evidence**, captured with each screenshot: each speaker name, for example
`ol.conversation>li.turn.turn--agent:1>span.turn__speaker` "Onboarding agent", went from font-size
18px to 14.625px and line-height 27px to 21.9375px. The page shrank from 1440×1698 to 1440×1653.

**Accessibility.**
- 34 e2e journeys failed on the readable-text rule (no visible text under 16px).
- Example: `i18n.spec.ts:129` "de screen 3 keeps accessible names, readable text and fits the
  window" expected 0 elements under 16px and found 1.
- The failing locales included de, fi and zh-Hans, on screens 3 and 9.
- The localiser named the requirement broken: Constitution I / AGENTS.md, text below the 16px
  floor.

**Causal check.**
- Reverting only `demo.css:262` in a copy made all 10 failing visual checks pass.
- It also made the 12 e2e journeys re-run from the failing set pass.
- The class is "confirmed", severity high, confidence high.
- Limitation: the e2e re-check ran 12 of the 34 failing journeys, not all.

**Reproduce:**
`bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: interview / completed"`

## Fast mode (change-aware verification)

**How it chooses.**
- **Visual states:** from `impact.mjs`, which follows the import graph and maps CSS classes to
  components.
- **e2e journeys:** from a coverage map (`maps/e2e-map-b9f06f6.json`).
  - The map records which app modules each of the 430 journeys executed.
  - It is built in 4 minutes by `e2e-map.mjs` with a Node resolve hook.
  - No spec file is changed.
- **Unit files:** from Vitest's import graph.
- **When it falls back to full verification:**
  - impact is uncertain;
  - a test, configuration or gate file changed;
  - a changed file reaches at least half of the states or journeys;
  - the map was built for another commit;
  - a changed file runs in no recorded journey.
- Mandatory CI is unaffected: fast mode is not wired into CI.

**Fresh set: three modes, one run each.**

| Mode | Total time, 12 cases | Mean per case | Recall | Precision | Root cause confirmed |
| --- | --- | --- | --- | --- | --- |
| Original pilot | 40.2 min | 201 s | 66.7% | 85.7% | none (no localiser) |
| Improved, full | 47.5 min | 237 s | 77.8% | 87.5% | 6/7 |
| Improved, fast mode | **24.8 min** | **124 s** | 77.8% | 87.5% | 6/7 |

- **Speed.** Fast mode took 48% less time than full verification, and 38% less than the original
  pilot, while keeping the improved detection.
- **Fallbacks:** 4 of 12 cases ran in full:
  - shared `price.ts` and `money.ts`;
  - a changed test file;
  - `StartScreen.tsx`, which runs in 298 of 430 journeys.
- **The other 8 cases ran targeted, between 14 s and 162 s each.** For example:

| Case | States run | Journeys run | Time | Full verification |
| --- | --- | --- | --- | --- |
| FM-S1 | 0 | 10 | 14 s | 236 s |
| FM-N3 | 1 | 48 | 26 s | 187 s |
| FM-A1 | 1 | 48 | 70 s | 192 s |

- **Selection, targeted cases:** 17 of 152 states (11%) and 570 of 3,440 journeys (17%).
- **Selection, all 12 cases including fallbacks:** 93 of 228 states (41%) and 2,290 of 5,160
  journeys (44%).

**Same defects?** Yes: every defect that full verification detected, fast mode detected too, in
all 12 fresh cases (and all 25 main cases in the development run). Root-cause results were the
same.

**Every failing check?** Not quite.
- In FM-F1 (brief budget minimum and maximum swapped), full verification failed 3 states at 2
  viewports; fast mode ran only 1 of them.
- The two match-screen states are reached by entering a budget on the brief screen, but
  `impact.mjs` selects states by the components that *render* them, not by the screens the test
  passes through to reach them.
- The defect was still caught, by the selected brief state and the e2e journeys.
- With fewer independent signals, a defect that changed only the downstream screens would be
  missed.
- Fast mode was frozen, so this was not tuned away. It is the top recommendation below.

## Execution time

| Run | Mean per case | e2e share |
| --- | --- | --- |
| Main: original pilot | 178 s | 171 s |
| Main: improved, full | 207 s | 173 s |
| Main: fast mode (development) | 137 s | 111 s |
| Held-out: pilot / improved | 206 s / 205 s | 197 s / 179 s |

- **The full e2e suite dominates every mode.** It is 430 journeys, about 170 s.
- **Visual capture is small:** 19 states × 2 viewports take 15–23 s.
- **Localisation** takes 5–17 s on average. It only runs when something fails, and costs more when
  it re-runs e2e journeys.

## Integrity notes

- From about 15:13 to 16:10, unrelated processes raised the load average to 104. This
  invalidated N1 and N2 of the main improved run (e2e 1,710 s and unit timeouts).
  - N1–N5 were rerun alone on an idle machine.
  - The overloaded records are kept as `records/N*.overloaded/`.
- Every later run was checked for normal per-case timings before use.
- The held-out cases were byte-identical to the frozen commit and had never been run before their
  run. The fresh cases match their `SHA256SUMS`.
- The original baseline's A1 record was contaminated. It is kept as
  `A1-unlabelled-input.contaminated` next to the rerun.

## Remaining limitations

- **Coverage:**
  - one machine (macOS arm64), Chromium only;
  - visual states in English only;
  - demo walkthrough only, with no product-app states.
- **The cases are synthetic defects** written by the same agent that built the platform.
- **The sets are small** (11 held-out, 12 fresh), so one case moves recall by 8–12 points.
- **Fast mode's coverage map is tied to one commit** and has to be rebuilt (about 4 minutes) when
  the base moves.
- **Fast mode's state selection** follows rendering, not the steps that reach a state (FM-F1).
- **"Confirmed" means a single-hunk revert passes.** A defect spread over hunks that only compile
  together stays "possible" (FM-R1).
- **The e2e part of a causal check** re-runs a sample of failing journeys, not all of them.

## Recommendations, in priority order

1. **Path-aware state selection.** Record which modules run while each visual state is *reached*,
   using the same coverage hook already used for e2e, and select states from that. This fixes the
   FM-F1 gap and narrows selection further. Evaluate it on a new fresh set before relying on fast
   mode.
2. **Visual states for the product app.** This is the largest remaining recall gap (VAL-V3, FM-V2).
3. **Make the gate scan a reviewed check.** It is the only thing that catches weakened, skipped or
   focused tests (5 of 5 such cases across the sets). Surface its findings for review; do not
   auto-fail or auto-approve on them.
4. **A live-region check for status messages** (A5).
5. **Localiser: when a single-hunk revert no longer compiles, revert adjacent hunks together**
   (FM-R1).
6. **Benchmark infrastructure.** Give each case its own Vite cache so 2–3 cases can run in
   parallel; today each benchmark run takes 40–90 minutes.

## Next milestone

Path-aware impact mapping and product-app visual states (recommendations 1 and 2), validated on a
new set of fresh cases written before the change. After that, the advisory CI job proposed in
`docs/tooling/visual-regression.md` can be considered. It would run fast mode as an early signal
next to the existing mandatory gates, never instead of them, and only with your approval to change
`.github/workflows/`.

## Records

`tools/regression-bench/baselines/`:
- `original-pilot-2026-12-14` and `state-aware-2026-12-14`: the main set.
- `heldout-pilot-2026-12-14` and `heldout-state-aware-2026-12-14`: the held-out set.
- `fresh-pilot-2026-12-14`, `fresh-state-aware-2026-12-14` and `fresh-targeted-2026-12-14`: the
  fresh set.
- `targeted-dev-main-2026-12-14`: the fast-mode development run.
- `f1-recheck-freeze2-2026-12-14`: the F1 re-check under freeze 2.

Each folder has `report.md`, and where relevant `mapping-score.md`, plus per-case records.
