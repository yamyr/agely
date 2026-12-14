## e2e: 2 failing journey(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --grep "shows an honest no-match when Margaret drops the needed skill"
  error: [desktop-1440x900] shows an honest no-match when Margaret drops the needed skill: Error: expect(locator).toBeVisible() failed
  error: [min-960x640] shows an honest no-match when Margaret drops the needed skill: Error: expect(locator).toBeVisible() failed
  [confirmed] src/demo/screens/ProfileScreen.tsx:27-27 — src/demo/screens/ProfileScreen.tsx changed; journeys failed after the change (reverting this hunk alone makes the failing check pass)
