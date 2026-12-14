# Regression benchmark: tools/regression-bench/results/heldout-2026-12-14T08-35-54-326Z

Cases 11: TP 6, FN 2, FP 1, TN 2, errors 0
Precision 85.7% · Recall 75.0%
With the gate scan counted as a detection: TP 7, FN 1, FP 1, TN 2; precision 87.5% · recall 87.5%
Root cause named by the platform's own output (of 6 detected): exact line 6, file only 0, not named 0
Localiser classification of the true root-cause line (6 detected defects with a report): confirmed 6, likely 0, possible 0, unknown 0; wrong confirmations 0
Control (unpatched): detectors failing none; visual 190 comparisons, 0 failed, 0 flaky
Mean time per case 204.9s; per detector typecheck 0.2s, e2e-typecheck 0.1s, unit 3.5s, catalogues 0.1s, native-assets 0.1s, build 0.5s, visual 16.1s, e2e 179.0s, impact 0.1s, localise 4.9s

| Category | Detected / cases |
| --- | --- |
| accessibility | 1 / 1 |
| functional | 2 / 2 |
| negative-intentional-visual | 1 / 1 |
| negative-refactor | 0 / 2 |
| runtime | 1 / 1 |
| test-integrity | 0 / 1 |
| visual | 2 / 3 |

| Case | Outcome | Detectors that failed | Root cause named | Localiser |
| --- | --- | --- | --- | --- |
| VAL-A1-skill-rename-label | TP | e2e | line | confirmed |
| VAL-F1-remove-renames | TP | e2e | line | confirmed |
| VAL-F2-approve-hidden | TP | visual, e2e | line | confirmed |
| VAL-N1-intentional-badge-padding | FP | visual | n/a | — |
| VAL-N2-refactor-workflow-section | TN | — | n/a | — |
| VAL-N3-refactor-price-contains | TN | — | n/a | — |
| VAL-R1-workflow-list-key | TP | visual | line | confirmed |
| VAL-T1-alert-text-dropped | FN | gate-scan | n/a | — |
| VAL-V1-workflow-badge | TP | visual | line | confirmed |
| VAL-V2-skill-source-colour | TP | visual, e2e | line | confirmed |
| VAL-V3-product-nav-current | FN | — | n/a | — |

