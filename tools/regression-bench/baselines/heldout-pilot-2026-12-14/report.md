# Regression benchmark: tools/regression-bench/results/pilot-heldout-2026-12-14T09-17-45-777Z

Cases 11: TP 4, FN 4, FP 1, TN 2, errors 0
Precision 80.0% · Recall 50.0%
Root cause named by the platform's own output (of 4 detected): exact line 0, file only 0, not named 4
Control (unpatched): detectors failing none; visual 30 comparisons, 0 failed, 0 flaky
Mean time per case 205.5s; per detector typecheck 0.3s, e2e-typecheck 0.1s, unit 3.8s, catalogues 0.2s, native-assets 0.1s, build 0.6s, visual 3.3s, e2e 197.1s

| Category | Detected / cases |
| --- | --- |
| accessibility | 1 / 1 |
| functional | 2 / 2 |
| negative-intentional-visual | 1 / 1 |
| negative-refactor | 0 / 2 |
| runtime | 0 / 1 |
| test-integrity | 0 / 1 |
| visual | 1 / 3 |

| Case | Outcome | Detectors that failed | Root cause named | Localiser |
| --- | --- | --- | --- | --- |
| VAL-A1-skill-rename-label | TP | e2e | none | not run |
| VAL-F1-remove-renames | TP | e2e | none | not run |
| VAL-F2-approve-hidden | TP | e2e | none | not run |
| VAL-N1-intentional-badge-padding | FP | visual | n/a | — |
| VAL-N2-refactor-workflow-section | TN | — | n/a | — |
| VAL-N3-refactor-price-contains | TN | — | n/a | — |
| VAL-R1-workflow-list-key | FN | — | n/a | — |
| VAL-T1-alert-text-dropped | FN | — | n/a | — |
| VAL-V1-workflow-badge | FN | — | n/a | — |
| VAL-V2-skill-source-colour | TP | e2e | none | not run |
| VAL-V3-product-nav-current | FN | — | n/a | — |

