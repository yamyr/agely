## typecheck: src/demo/screens/SessionScreen.tsx:3
Root cause: confirmed · severity high · confidence high
Reproduce: bunx tsc --noEmit
  error: TS6133 'formatRange' is declared but its value is never read.
  [confirmed] src/demo/screens/SessionScreen.tsx:3-3 — tsc TS6133 at src/demo/screens/SessionScreen.tsx:3, inside changed lines 3–3 (reverting this hunk alone makes the failing check pass)
