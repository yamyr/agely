# Impact prediction vs observed change: fresh-targeted-2026-12-14T12-47-10-939Z

Cases 10. Affected states 20, missed by the prediction 0 (state recall 100.0%).
States selected 56 of 93 (60.2%); selected but unchanged 36; uncertain (all selected) in 0 case(s).
Failing unit test files 4, not predicted 0.

| Case | Selected | Affected states | Missed | Unit failing / missed | Gate |
| --- | --- | --- | --- | --- | --- |
| FM-A1-price-min-label | 1/1 | — | — | 0 / 0 | — |
| FM-A2-draft-badge-contrast | 4/4 | profile--draft, pricing, brief--invalid-budget-revisited, workflow--proposed | — | 0 / 0 | — |
| FM-F1-brief-budget-swapped | 1/1 | brief--invalid-budget-revisited | — | 0 / 0 | — |
| FM-F2-range-hyphen | 19/19 | pricing, expert-matching, match--other-expert, match--other-expert-after-booking, proposal--default, proposal--out-of-range-sent, proposal--declined | — | 4 / 0 | — |
| FM-N1-intentional-badge-height | 9/9 | profile--draft, pricing, brief--invalid-budget-revisited, session--booked, session--released, workflow--proposed | — | 0 / 0 | — |
| FM-N2-refactor-format-usd | 19/19 | — | — | 0 / 0 | — |
| FM-N3-refactor-price-confirmed | 1/1 | — | — | 0 / 0 | — |
| FM-R1-badge-invalid-nesting | 1/1 | pricing | — | 0 / 0 | — |
| FM-T1-focused-unit-test | 0/19 | — | — | 0 / 0 | high 9/10 adds a skipped or focused test: it.only("treats touching ranges as overlapping at one price", () => { |
| FM-V1-start-cards-nested | 1/19 | welcome | — | 0 / 0 | — |
