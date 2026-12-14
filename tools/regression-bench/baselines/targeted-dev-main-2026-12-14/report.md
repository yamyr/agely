# Regression benchmark: tools/regression-bench/results/targeted-dev-2026-12-14T10-51-56-821Z

Cases 25: TP 17, FN 3, FP 1, TN 4, errors 0
Precision 94.4% · Recall 85.0%
With the gate scan counted as a detection: TP 19, FN 1, FP 1, TN 4; precision 95.0% · recall 95.0%
Root cause named by the platform's own output (of 17 detected): exact line 17, file only 0, not named 0
Localiser classification of the true root-cause line (17 detected defects with a report): confirmed 17, likely 0, possible 0, unknown 0; wrong confirmations 0
Control (unpatched): detectors failing none; visual n/a
Mean time per case 136.9s; per detector impact 0.1s, plan 0.0s, typecheck 0.2s, e2e-typecheck 0.1s, unit-targeted 1.7s, catalogues 0.2s, native-assets 0.1s, build 0.5s, visual-targeted 12.6s, e2e-targeted 110.8s, localise 10.5s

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
| A1-unlabelled-input | TP | visual-targeted, e2e-targeted | line | confirmed |
| A2-reply-focus-ring | TP | e2e-targeted | line | confirmed |
| A3-muted-contrast | TP | visual-targeted, e2e-targeted | line | confirmed |
| A4-speaker-below-floor | TP | visual-targeted, e2e-targeted | line | confirmed |
| A5-status-not-announced | FN | — | n/a | — |
| F1-overlap-touching | TP | unit-targeted | line | confirmed |
| F2-decline-noop | TP | visual-targeted, e2e-targeted | line | confirmed |
| F3-session-minutes | TP | visual-targeted | line | confirmed |
| F4-drop-hour-length | TP | visual-targeted | line | confirmed |
| N1-intentional-lead-colour | FP | visual-targeted | n/a | — |
| N2-refactor-proposal-total | TN | — | n/a | — |
| N3-refactor-card-padding | TN | — | n/a | — |
| N4-refactor-session-card | TN | — | n/a | — |
| N5-comment-only | TN | — | n/a | — |
| R1-missing-list-key | TP | visual-targeted | line | confirmed |
| R2-handler-throws | TP | visual-targeted | line | confirmed |
| S1-type-error | TP | typecheck, build, visual-targeted, e2e-targeted | line | confirmed |
| S2-unused-import | TP | typecheck, build | line | confirmed |
| T1-weakened-assertion | FN | gate-scan | n/a | — |
| T2-skipped-journey | FN | gate-scan | n/a | — |
| T3-test-masks-bug | TP | visual-targeted, e2e-targeted, gate-scan | line | confirmed |
| V1-session-card-spacing | TP | visual-targeted | line | confirmed |
| V2-big-price-colour | TP | visual-targeted | line | confirmed |
| V3-engine-stat-font | TP | visual-targeted | line | confirmed |
| V4-segmented-selection | TP | visual-targeted | line | confirmed |

