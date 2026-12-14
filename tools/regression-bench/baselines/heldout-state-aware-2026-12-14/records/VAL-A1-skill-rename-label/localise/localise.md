## e2e: 4 failing journey(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --grep "shows an honest no-match when Margaret drops the needed skill"
  error: [desktop-1440x900] shows an honest no-match when Margaret drops the needed skill: Test timeout of 30000ms exceeded.
  error: [min-960x640] shows an honest no-match when Margaret drops the needed skill: Test timeout of 30000ms exceeded.
  [confirmed] src/demo/screens/ProfileScreen.tsx:23-23 — src/demo/screens/ProfileScreen.tsx changed; journeys failed after the change (reverting this hunk alone makes the failing check pass)
