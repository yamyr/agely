# Mapping accuracy: state-aware-merged

## Forward: change → states and tests (impact.mjs)

- States that actually changed: 58; selected beforehand: 58 (recall 100%), missed 0
- Share of states selected: 45.3%; selected but unchanged: 157; cases where every state was selected as uncertain: 3 of 25
- Failing unit test files: 3; not predicted: 0

## Reverse: failing check → code (localise.mjs)

- Detected defects: 17; with a localiser report: 17
- True root-cause line ranked first: 17 (100%); in the top three: 17; file named at all: 17; not found: 0

## Confirmed root cause (single-hunk revert)

- True line confirmed: 16 of 17; likely or confirmed: 16; confirmations of a wrong product line: 0

| Case | Detected | Root cause | Rank | Class at root | Wrong confirmations | impact.mjs names file |
| --- | --- | --- | --- | --- | --- | --- |
| V1-session-card-spacing | yes | src/demo/screens/SessionScreen.tsx:42 | 1 | confirmed | 0 | yes |
| V2-big-price-colour | yes | src/demo/demo.css:240 | 1 | confirmed | 0 | yes |
| V3-engine-stat-font | yes | src/demo/demo.css:228 | 1 | confirmed | 0 | yes |
| V4-segmented-selection | yes | src/demo/demo.css:378 | 1 | confirmed | 0 | yes |
| F1-overlap-touching | yes | site/matching/price-fit.js:14 | 1 | possible | 0 | no |
| F2-decline-noop | yes | src/demo/screens/AcceptScreen.tsx:47 | 1 | confirmed | 0 | yes |
| F3-session-minutes | yes | src/demo/screens/SessionScreen.tsx:29 | 1 | confirmed | 0 | yes |
| F4-drop-hour-length | yes | src/demo/domain/proposal.ts:6 | 1 | confirmed | 0 | yes |
| S1-type-error | yes | src/demo/screens/PriceScreen.tsx:61 | 1 | confirmed | 0 | yes |
| S2-unused-import | yes | src/demo/screens/SessionScreen.tsx:3 | 1 | confirmed | 0 | no |
| R1-missing-list-key | yes | src/demo/screens/EngineScreen.tsx:51 | 1 | confirmed | 0 | yes |
| R2-handler-throws | yes | src/demo/screens/SessionScreen.tsx:51 | 1 | confirmed | 0 | yes |
| A1-unlabelled-input | yes | src/demo/screens/ProposalScreen.tsx:60 | 1 | confirmed | 0 | yes |
| A2-reply-focus-ring | yes | src/demo/demo.css:300 | 1 | confirmed | 0 | no |
| A3-muted-contrast | yes | src/ui/tokens.css:46 | 1 | confirmed | 0 | yes |
| A4-speaker-below-floor | yes | src/demo/demo.css:262 | 1 | confirmed | 0 | yes |
| A5-status-not-announced | no | src/demo/screens/SessionScreen.tsx:44 | — | — | — | — |
| T1-weakened-assertion | no | src/demo/state/reducer.test.ts:394 | — | — | — | — |
| T2-skipped-journey | no | e2e/edgecases.spec.ts:25 | — | — | — | — |
| T3-test-masks-bug | yes | src/demo/state/reducer.ts:170 | 1 | confirmed | 0 | yes |
