## unit: 3 failing unit test(s)
Root cause: possible · severity medium · confidence low
Reproduce: bunx vitest run ../../../../../../..$TMPDIR/agely-bench-n2-refactor-proposal-total-vrJ46m/agely/site/simulator/engine.test.js ../../../../../../..$TMPDIR/agely-bench-n2-refactor-proposal-total-vrJ46m/agely/src/demo/domain/match.test.ts ../../../../../../..$TMPDIR/agely-bench-n2-refactor-proposal-total-vrJ46m/agely/src/product/usecases/sweep.test.ts
  error: ../../../../../../..$TMPDIR/agely-bench-n2-refactor-proposal-total-vrJ46m/agely/site/simulator/engine.test.js › simulator engine accounts for every req
  error: ../../../../../../..$TMPDIR/agely-bench-n2-refactor-proposal-total-vrJ46m/agely/src/demo/domain/match.test.ts › matchBrief prefers open availability, p
  [possible] src/demo/domain/proposal.ts:9-10 — src/demo/domain/proposal.ts changed; a failing unit test exercises the changed behaviour (the check still fails with this hunk reverted)
  [possible] src/demo/domain/proposal.ts:12-14 — src/demo/domain/proposal.ts changed; a failing unit test exercises the changed behaviour (the check still fails with this hunk reverted)
