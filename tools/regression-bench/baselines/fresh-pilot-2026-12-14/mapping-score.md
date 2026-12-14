# Mapping accuracy: pilot-fastmode-2026-12-14T09-58-48-634Z

## Forward: change → states and tests (impact.mjs)

- States that actually changed: 0; selected beforehand: 0 (recall n/a), missed 0
- Share of states selected: 0.0%; selected but unchanged: 0; cases where every state was selected as uncertain: 0 of 0
- Failing unit test files: 0; not predicted: 0

## Reverse: failing check → code (localise.mjs)

- Detected defects: 6; with a localiser report: 0
- True root-cause line ranked first: 0 (n/a); in the top three: 0; file named at all: 0; not found: 0

## Confirmed root cause (single-hunk revert)

- True line confirmed: 0 of 0; likely or confirmed: 0; confirmations of a wrong product line: 0

| Case | Detected | Root cause | Rank | Class at root | Wrong confirmations | impact.mjs names file |
| --- | --- | --- | --- | --- | --- | --- |
| FM-V1-start-cards-nested | yes | src/demo/screens/StartScreen.tsx:16 | — | not found | — | — |
| FM-V2-earnings-centred | no | src/product/product.css:225 | — | — | — | — |
| FM-F1-brief-budget-swapped | yes | src/demo/screens/BriefScreen.tsx:19 | — | not found | — | — |
| FM-F2-range-hyphen | yes | src/demo/domain/price.ts:35 | — | not found | — | — |
| FM-R1-badge-invalid-nesting | no | src/demo/screens/PriceScreen.tsx:62 | — | — | — | — |
| FM-A1-price-min-label | yes | src/demo/screens/PriceScreen.tsx:43 | — | not found | — | — |
| FM-A2-draft-badge-contrast | yes | src/demo/demo.css:146 | — | not found | — | — |
| FM-T1-focused-unit-test | no | src/demo/domain/price.test.ts:61 | — | — | — | — |
| FM-S1-earnings-type | yes | src/product/screens/ExpertEarningsScreen.tsx:26 | — | not found | — | — |
