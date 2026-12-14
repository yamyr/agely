## typecheck: src/product/screens/ExpertEarningsScreen.tsx:26
Root cause: confirmed · severity high · confidence high
Reproduce: bunx tsc --noEmit
  error: TS2345 Argument of type 'string' is not assignable to parameter of type 'number'.
  [confirmed] src/product/screens/ExpertEarningsScreen.tsx:26-26 — tsc TS2345 at src/product/screens/ExpertEarningsScreen.tsx:26, inside changed lines 26–26 (reverting this hunk alone makes the failing check pass)
