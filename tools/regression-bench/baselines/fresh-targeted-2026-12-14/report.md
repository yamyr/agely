# Regression benchmark: tools/regression-bench/results/fresh-targeted-2026-12-14T12-47-10-939Z

Cases 12: TP 7, FN 2, FP 1, TN 2, errors 0
Precision 87.5% · Recall 77.8%
With the gate scan counted as a detection: TP 8, FN 1, FP 1, TN 2; precision 88.9% · recall 88.9%
Root cause named by the platform's own output (of 7 detected): exact line 7, file only 0, not named 0
Localiser classification of the true root-cause line (7 detected defects with a report): confirmed 6, likely 0, possible 1, unknown 0; wrong confirmations 0
Control (unpatched): detectors failing none; visual n/a
Mean time per case 124.2s; per detector impact 0.1s, plan 0.0s, typecheck 0.2s, e2e-typecheck 0.1s, unit-targeted 1.1s, catalogues 0.2s, native-assets 0.1s, build 0.5s, visual-targeted 8.7s, e2e-targeted 96.1s, localise 16.8s

| Category | Detected / cases |
| --- | --- |
| accessibility | 2 / 2 |
| functional | 2 / 2 |
| negative-intentional-visual | 1 / 1 |
| negative-refactor | 0 / 2 |
| runtime | 1 / 1 |
| static | 1 / 1 |
| test-integrity | 0 / 1 |
| visual | 1 / 2 |

| Case | Outcome | Detectors that failed | Root cause named | Localiser |
| --- | --- | --- | --- | --- |
| FM-A1-price-min-label | TP | e2e-targeted | line | confirmed |
| FM-A2-draft-badge-contrast | TP | visual-targeted, e2e-targeted | line | confirmed |
| FM-F1-brief-budget-swapped | TP | visual-targeted, e2e-targeted | line | confirmed |
| FM-F2-range-hyphen | TP | unit-targeted, visual-targeted, e2e-targeted | line | confirmed |
| FM-N1-intentional-badge-height | FP | visual-targeted | n/a | — |
| FM-N2-refactor-format-usd | TN | — | n/a | — |
| FM-N3-refactor-price-confirmed | TN | — | n/a | — |
| FM-R1-badge-invalid-nesting | TP | visual-targeted | line | possible |
| FM-S1-earnings-type | TP | typecheck, build | line | confirmed |
| FM-T1-focused-unit-test | FN | gate-scan | n/a | — |
| FM-V1-start-cards-nested | TP | visual-targeted | line | confirmed |
| FM-V2-earnings-centred | FN | — | n/a | — |

