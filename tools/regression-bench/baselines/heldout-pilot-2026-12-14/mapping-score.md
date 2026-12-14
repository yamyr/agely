# Mapping accuracy: pilot-heldout-2026-12-14T09-17-45-777Z

## Forward: change → states and tests (impact.mjs)

- States that actually changed: 0; selected beforehand: 0 (recall n/a), missed 0
- Share of states selected: 0.0%; selected but unchanged: 0; cases where every state was selected as uncertain: 0 of 0
- Failing unit test files: 0; not predicted: 0

## Reverse: failing check → code (localise.mjs)

- Detected defects: 4; with a localiser report: 0
- True root-cause line ranked first: 0 (n/a); in the top three: 0; file named at all: 0; not found: 0

## Confirmed root cause (single-hunk revert)

- True line confirmed: 0 of 0; likely or confirmed: 0; confirmations of a wrong product line: 0

| Case | Detected | Root cause | Rank | Class at root | Wrong confirmations | impact.mjs names file |
| --- | --- | --- | --- | --- | --- | --- |
| VAL-V1-workflow-badge | no | src/demo/screens/WorkflowScreen.tsx:27 | — | — | — | — |
| VAL-V2-skill-source-colour | yes | src/demo/demo.css:367 | — | not found | — | — |
| VAL-V3-product-nav-current | no | src/product/product.css:77 | — | — | — | — |
| VAL-F1-remove-renames | yes | src/demo/screens/ProfileScreen.tsx:27 | — | not found | — | — |
| VAL-F2-approve-hidden | yes | src/demo/screens/WorkflowScreen.tsx:36 | — | not found | — | — |
| VAL-R1-workflow-list-key | no | src/demo/screens/WorkflowScreen.tsx:10 | — | — | — | — |
| VAL-A1-skill-rename-label | yes | src/demo/screens/ProfileScreen.tsx:23 | — | not found | — | — |
| VAL-T1-alert-text-dropped | no | e2e/walkthrough.spec.ts:187 | — | — | — | — |
