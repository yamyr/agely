# Mapping accuracy: fresh-full-2026-12-14T11-54-53-424Z

## Forward: change → states and tests (impact.mjs)

- States that actually changed: 22; selected beforehand: 20 (recall 91%), missed 2
- Share of states selected: 24.6%; selected but unchanged: 36; cases where every state was selected as uncertain: 0 of 12
- Failing unit test files: 4; not predicted: 0

## Reverse: failing check → code (localise.mjs)

- Detected defects: 7; with a localiser report: 7
- True root-cause line ranked first: 7 (100%); in the top three: 7; file named at all: 7; not found: 0

## Confirmed root cause (single-hunk revert)

- True line confirmed: 6 of 7; likely or confirmed: 6; confirmations of a wrong product line: 0

| Case | Detected | Root cause | Rank | Class at root | Wrong confirmations | impact.mjs names file |
| --- | --- | --- | --- | --- | --- | --- |
| FM-V1-start-cards-nested | yes | src/demo/screens/StartScreen.tsx:16 | 1 | confirmed | 0 | yes |
| FM-V2-earnings-centred | no | src/product/product.css:225 | — | — | — | — |
| FM-F1-brief-budget-swapped | yes | src/demo/screens/BriefScreen.tsx:19 | 1 | confirmed | 0 | yes |
| FM-F2-range-hyphen | yes | src/demo/domain/price.ts:35 | 1 | confirmed | 0 | yes |
| FM-R1-badge-invalid-nesting | yes | src/demo/screens/PriceScreen.tsx:62 | 1 | possible | 0 | yes |
| FM-A1-price-min-label | yes | src/demo/screens/PriceScreen.tsx:43 | 1 | confirmed | 0 | no |
| FM-A2-draft-badge-contrast | yes | src/demo/demo.css:146 | 1 | confirmed | 0 | yes |
| FM-T1-focused-unit-test | no | src/demo/domain/price.test.ts:61 | — | — | — | — |
| FM-S1-earnings-type | yes | src/product/screens/ExpertEarningsScreen.tsx:26 | 1 | confirmed | 0 | no |
