# Mapping accuracy: heldout-2026-12-14T08-35-54-326Z

## Forward: change → states and tests (impact.mjs)

- States that actually changed: 10; selected beforehand: 10 (recall 100%), missed 0
- Share of states selected: 25.8%; selected but unchanged: 44; cases where every state was selected as uncertain: 1 of 11
- Failing unit test files: 0; not predicted: 0

## Reverse: failing check → code (localise.mjs)

- Detected defects: 6; with a localiser report: 6
- True root-cause line ranked first: 6 (100%); in the top three: 6; file named at all: 6; not found: 0

## Confirmed root cause (single-hunk revert)

- True line confirmed: 6 of 6; likely or confirmed: 6; confirmations of a wrong product line: 0

| Case | Detected | Root cause | Rank | Class at root | Wrong confirmations | impact.mjs names file |
| --- | --- | --- | --- | --- | --- | --- |
| VAL-V1-workflow-badge | yes | src/demo/screens/WorkflowScreen.tsx:27 | 1 | confirmed | 0 | yes |
| VAL-V2-skill-source-colour | yes | src/demo/demo.css:367 | 1 | confirmed | 0 | yes |
| VAL-V3-product-nav-current | no | src/product/product.css:77 | — | — | — | — |
| VAL-F1-remove-renames | yes | src/demo/screens/ProfileScreen.tsx:27 | 1 | confirmed | 0 | no |
| VAL-F2-approve-hidden | yes | src/demo/screens/WorkflowScreen.tsx:36 | 1 | confirmed | 0 | yes |
| VAL-R1-workflow-list-key | yes | src/demo/screens/WorkflowScreen.tsx:10 | 1 | confirmed | 0 | yes |
| VAL-A1-skill-rename-label | yes | src/demo/screens/ProfileScreen.tsx:23 | 1 | confirmed | 0 | no |
| VAL-T1-alert-text-dropped | no | e2e/walkthrough.spec.ts:187 | — | — | — | — |
