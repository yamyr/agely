## unit: 3 failing unit test(s)
Root cause: possible · severity medium · confidence low
Reproduce: bunx vitest run ../../../../../../..$TMPDIR/agely-bench-f1-overlap-touching-CegoIc/agely/src/demo/domain/match.test.ts ../../../../../../..$TMPDIR/agely-bench-f1-overlap-touching-CegoIc/agely/src/demo/domain/price.test.ts ../../../../../../..$TMPDIR/agely-bench-f1-overlap-touching-CegoIc/agely/src/demo/state/reducer.test.ts
  error: ../../../../../../..$TMPDIR/agely-bench-f1-overlap-touching-CegoIc/agely/src/demo/domain/match.test.ts › matchBrief ranks a tightly priced specialist a
  error: ../../../../../../..$TMPDIR/agely-bench-f1-overlap-touching-CegoIc/agely/src/demo/domain/price.test.ts › overlap treats touching ranges as overlapping 
  [possible] site/matching/price-fit.js:14-14 — site/matching/price-fit.js changed; a failing unit test exercises the changed behaviour (the check still fails with this hunk reverted)
