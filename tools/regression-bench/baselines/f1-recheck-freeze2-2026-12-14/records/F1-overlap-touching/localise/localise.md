## unit: 3 failing unit test(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx vitest run src/demo/domain/match.test.ts src/demo/domain/price.test.ts src/demo/state/reducer.test.ts
  error: src/demo/domain/match.test.ts › matchBrief ranks a tightly priced specialist ahead of a range-bloating expert (SC-001) and handles single-dollar ranges
  error: src/demo/domain/price.test.ts › overlap treats touching ranges as overlapping at one price
  [confirmed] site/matching/price-fit.js:14-14 — site/matching/price-fit.js changed; a failing unit test exercises the changed behaviour (reverting this hunk alone makes the failing check pass)
