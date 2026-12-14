# Regression benchmark: tools/regression-bench/results/pilot-fastmode-2026-12-14T09-58-48-634Z

Cases 12: TP 6, FN 3, FP 1, TN 2, errors 0
Precision 85.7% · Recall 66.7%
Root cause named by the platform's own output (of 6 detected): exact line 1, file only 0, not named 5
Control (unpatched): detectors failing none; visual 30 comparisons, 0 failed, 0 flaky
Mean time per case 200.8s; per detector typecheck 0.3s, e2e-typecheck 0.1s, unit 3.8s, catalogues 0.1s, native-assets 0.1s, build 0.5s, visual 3.5s, e2e 192.3s

| Category | Detected / cases |
| --- | --- |
| accessibility | 2 / 2 |
| functional | 2 / 2 |
| negative-intentional-visual | 1 / 1 |
| negative-refactor | 0 / 2 |
| runtime | 0 / 1 |
| static | 1 / 1 |
| test-integrity | 0 / 1 |
| visual | 1 / 2 |

| Case | Outcome | Detectors that failed | Root cause named | Localiser |
| --- | --- | --- | --- | --- |
| FM-A1-price-min-label | TP | e2e | none | not run |
| FM-A2-draft-badge-contrast | TP | visual, e2e | none | not run |
| FM-F1-brief-budget-swapped | TP | e2e | none | not run |
| FM-F2-range-hyphen | TP | unit, visual, e2e | none | not run |
| FM-N1-intentional-badge-height | FP | visual | n/a | — |
| FM-N2-refactor-format-usd | TN | — | n/a | — |
| FM-N3-refactor-price-confirmed | TN | — | n/a | — |
| FM-R1-badge-invalid-nesting | FN | — | n/a | — |
| FM-S1-earnings-type | TP | typecheck, build | line | not run |
| FM-T1-focused-unit-test | FN | — | n/a | — |
| FM-V1-start-cards-nested | TP | visual | none | not run |
| FM-V2-earnings-centred | FN | — | n/a | — |

