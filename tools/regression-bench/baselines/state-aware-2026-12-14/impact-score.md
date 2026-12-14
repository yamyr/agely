# Impact prediction vs observed change: state-aware-merged

Cases 25. Affected states 58, missed by the prediction 0 (state recall 100.0%).
States selected 215 of 475 (45.3%); selected but unchanged 157; uncertain (all selected) in 3 case(s).
Failing unit test files 3, not predicted 0.

| Case | Selected | Affected states | Missed | Unit failing / missed | Gate |
| --- | --- | --- | --- | --- | --- |
| A1-unlabelled-input | 4/19 | proposal--out-of-range-sent | — | 0 / 0 | — |
| A2-reply-focus-ring | all (uncertain) | — | — | 0 / 0 | — |
| A3-muted-contrast | all (uncertain) | welcome, interview--completed, profile--draft, pricing, brief-chat--completed, brief--invalid-budget-revisited, expert-matching, match--other-expert, match--other-expert-after-booking, proposal--default, proposal--out-of-range-sent, proposal--declined, proposal--accepted-readonly, accept--pending, session--booked, session--released, debrief--completed, workflow--proposed, engine--completed | — | 0 / 0 | — |
| A4-speaker-below-floor | 5/19 | interview--completed, profile--draft, pricing, brief-chat--completed, debrief--completed | — | 0 / 0 | — |
| A5-status-not-announced | 2/19 | — | — | 0 / 0 | — |
| F1-overlap-touching | 19/19 | — | — | 3 / 0 | — |
| F2-decline-noop | 5/19 | proposal--declined | — | 0 / 0 | — |
| F3-session-minutes | 2/19 | session--booked, session--released | — | 0 / 0 | — |
| F4-drop-hour-length | 19/19 | proposal--default, proposal--out-of-range-sent, proposal--declined | — | 0 / 0 | — |
| N1-intentional-lead-colour | 11/19 | welcome, interview--completed, pricing, brief-chat--completed, proposal--default, proposal--out-of-range-sent, proposal--declined, debrief--completed, workflow--proposed, engine--completed | — | 0 / 0 | — |
| N2-refactor-proposal-total | 19/19 | — | — | 0 / 0 | — |
| N3-refactor-card-padding | 15/19 | — | — | 0 / 0 | — |
| N4-refactor-session-card | 2/19 | — | — | 0 / 0 | — |
| N5-comment-only | 19/19 | — | — | 0 / 0 | — |
| R1-missing-list-key | 1/19 | engine--completed | — | 0 / 0 | — |
| R2-handler-throws | 2/19 | session--released | — | 0 / 0 | — |
| S1-type-error | 1/19 | pricing | — | 0 / 0 | — |
| S2-unused-import | 2/19 | — | — | 0 / 0 | — |
| T1-weakened-assertion | 0/19 | — | — | 0 / 0 | high 8/10 replaces 1 specific assertion(s) with existence or visibility checks |
| T2-skipped-journey | 0/19 | — | — | 0 / 0 | high 9/10 adds a skipped or focused test: test.skip("Margaret declines: nothing is booked and Dev can propose again", async ({ page }) => { |
| T3-test-masks-bug | 19/19 | engine--completed | — | 0 / 0 | medium 7/10 changes an expected value in the same change as product code: await expect(stats).toContainText("$75earned"); |
| V1-session-card-spacing | 2/19 | session--booked, session--released | — | 0 / 0 | — |
| V2-big-price-colour | 8/19 | pricing, expert-matching, match--other-expert, match--other-expert-after-booking, proposal--default, proposal--out-of-range-sent, proposal--declined | — | 0 / 0 | — |
| V3-engine-stat-font | 1/19 | engine--completed | — | 0 / 0 | — |
| V4-segmented-selection | all (uncertain) | proposal--default, proposal--out-of-range-sent, proposal--declined | — | 0 / 0 | — |
