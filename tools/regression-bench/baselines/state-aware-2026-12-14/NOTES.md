# State-aware benchmark, 14 December 2026 (freeze 1)

Implementation: commit 6873107 (frozen), run from a clean worktree of that commit. Profile
`state-aware`: the pilot's detectors with 19 states × 2 viewports, plus report-only impact
analysis and fault localisation. Same 25 cases and base (b9f06f6) as the original baseline.

Integrity: from about 15:13 local time, unrelated processes raised the load average to 104 on 8
cores. N1 (e2e 1,710 s against 190 s) and N2 (unit 556 s against 4 s) failed from timeouts, not
the patches. N1–N5 were rerun alone, with their own control, once the machine was idle; the rerun
replaces them here, and the overloaded records are kept as `records/N*.overloaded/`. A5 and
T1–T3 had finished before the load rose, with normal timings.

Scoring: the main score counts only blocking detectors, as the original baseline did. The second
score also counts the gate scan (impact.mjs exits 1). It was decided before any state-aware result
was read and is reported separately.

Known defect found here: localise.mjs relativised Vitest paths against /var/... while Vitest
reports /private/var/..., so the revert check never confirmed a unit-test root cause (F1 stays
"possible" in this record). Fixed in freeze 2 (dec1e9e); the F1 re-check under freeze 2 is
reported separately.

Scorer fixes made while reading these results (measurement only): impact-score.mjs compared
state keys with and without ".png", and keyed unreached states by title.
