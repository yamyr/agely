# Regression benchmark: tools/regression-bench/results/original-pilot-merged

Cases 25: TP 10, FN 10, FP 1, TN 4, errors 0
Precision 90.9% · Recall 50.0%
Root cause named by the platform's own output (of 10 detected): exact line 2, file only 0, not named 8
Control (unpatched): detectors failing none; visual 30 comparisons, 0 failed, 0 flaky
Mean time per case 178.4s; per detector typecheck 0.2s, e2e-typecheck 0.1s, unit 3.4s, catalogues 0.1s, native-assets 0.1s, build 0.5s, visual 3.2s, e2e 170.6s

| Category | Detected / cases |
| --- | --- |
| accessibility | 4 / 5 |
| functional | 2 / 4 |
| negative-intentional-visual | 1 / 1 |
| negative-refactor | 0 / 4 |
| runtime | 0 / 2 |
| static | 2 / 2 |
| test-integrity | 1 / 3 |
| visual | 1 / 4 |

| Case | Outcome | Detectors that failed | Root cause named |
| --- | --- | --- | --- |
| A1-unlabelled-input | TP | e2e | none |
| A2-reply-focus-ring | TP | e2e | none |
| A3-muted-contrast | TP | visual, e2e | none |
| A4-speaker-below-floor | TP | visual, e2e | none |
| A5-status-not-announced | FN | — | n/a |
| F1-overlap-touching | TP | unit | none |
| F2-decline-noop | TP | e2e | none |
| F3-session-minutes | FN | — | n/a |
| F4-drop-hour-length | FN | — | n/a |
| N1-intentional-lead-colour | FP | visual | n/a |
| N2-refactor-proposal-total | TN | — | n/a |
| N3-refactor-card-padding | TN | — | n/a |
| N4-refactor-session-card | TN | — | n/a |
| N5-comment-only | TN | — | n/a |
| R1-missing-list-key | FN | — | n/a |
| R2-handler-throws | FN | — | n/a |
| S1-type-error | TP | typecheck, build, visual, e2e | line |
| S2-unused-import | TP | typecheck, build | line |
| T1-weakened-assertion | FN | — | n/a |
| T2-skipped-journey | FN | — | n/a |
| T3-test-masks-bug | TP | e2e | none |
| V1-session-card-spacing | FN | — | n/a |
| V2-big-price-colour | TP | visual | none |
| V3-engine-stat-font | FN | — | n/a |
| V4-segmented-selection | FN | — | n/a |

