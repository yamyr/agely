## e2e: 4 failing journey(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --grep "every control is reachable by keyboard with a visible focus ring"
  error: [desktop-1440x900] every control is reachable by keyboard with a visible focus ring: Error: no focus ring on ““That sounds right.””
  error: [min-960x640] every control is reachable by keyboard with a visible focus ring: Error: no focus ring on ““That sounds right.””
  [confirmed] src/demo/demo.css:300-303 — src/demo/demo.css changed; journeys failed after the change (reverting this hunk alone makes the failing check pass)
