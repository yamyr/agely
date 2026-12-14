# Regression benchmark: tools/regression-bench/results/state-aware-merged

Cases 25: TP 17, FN 3, FP 1, TN 4, errors 0
Precision 94.4% · Recall 85.0%
With the gate scan counted as a detection: TP 19, FN 1, FP 1, TN 4; precision 95.0% · recall 95.0%
Root cause named by the platform's own output (of 17 detected): exact line 17, file only 0, not named 0
Localiser classification of the true root-cause line (17 detected defects with a report): confirmed 16, likely 0, possible 1, unknown 0; wrong confirmations 0
Control (unpatched): detectors failing none; visual 190 comparisons, 0 failed, 0 flaky
Mean time per case 206.6s; per detector typecheck 0.2s, e2e-typecheck 0.1s, unit 3.4s, catalogues 0.1s, native-assets 0.1s, build 0.5s, visual 18.3s, e2e 173.4s, impact 0.1s, localise 10.1s

| Category | Detected / cases |
| --- | --- |
| accessibility | 4 / 5 |
| functional | 4 / 4 |
| negative-intentional-visual | 1 / 1 |
| negative-refactor | 0 / 4 |
| runtime | 2 / 2 |
| static | 2 / 2 |
| test-integrity | 1 / 3 |
| visual | 4 / 4 |

| Case | Outcome | Detectors that failed | Root cause named | Localiser |
| --- | --- | --- | --- | --- |
| A1-unlabelled-input | TP | visual, e2e | line | confirmed |
| A2-reply-focus-ring | TP | e2e | line | confirmed |
| A3-muted-contrast | TP | visual, e2e | line | confirmed |
| A4-speaker-below-floor | TP | visual, e2e | line | confirmed |
| A5-status-not-announced | FN | — | n/a | — |
| F1-overlap-touching | TP | unit | line | possible |
| F2-decline-noop | TP | visual, e2e | line | confirmed |
| F3-session-minutes | TP | visual | line | confirmed |
| F4-drop-hour-length | TP | visual | line | confirmed |
| N1-intentional-lead-colour | FP | visual | n/a | — |
| N2-refactor-proposal-total | TN | — | n/a | — |
| N3-refactor-card-padding | TN | — | n/a | — |
| N4-refactor-session-card | TN | — | n/a | — |
| N5-comment-only | TN | — | n/a | — |
| R1-missing-list-key | TP | visual | line | confirmed |
| R2-handler-throws | TP | visual | line | confirmed |
| S1-type-error | TP | typecheck, build, visual, e2e | line | confirmed |
| S2-unused-import | TP | typecheck, build | line | confirmed |
| T1-weakened-assertion | FN | gate-scan | n/a | — |
| T2-skipped-journey | FN | gate-scan | n/a | — |
| T3-test-masks-bug | TP | visual, e2e, gate-scan | line | confirmed |
| V1-session-card-spacing | TP | visual | line | confirmed |
| V2-big-price-colour | TP | visual | line | confirmed |
| V3-engine-stat-font | TP | visual | line | confirmed |
| V4-segmented-selection | TP | visual | line | confirmed |

