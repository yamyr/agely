## visual: desktop-1440x900|visual walkthrough: workflow / proposed
Root cause: unknown · severity low · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: workflow / proposed"
  error: Error: expect(locator).toBeVisible() failed
## visual: min-960x640|visual walkthrough: workflow / proposed
Root cause: unknown · severity low · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: workflow / proposed"
  error: Error: expect(locator).toBeVisible() failed
## e2e: 4 failing journey(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --grep "a French walkthrough keeps every human decision separate through first earnings"
  error: [desktop-1440x900] a French walkthrough keeps every human decision separate through first earnings: Test timeout of 30000ms exceeded.
  error: [min-960x640] a French walkthrough keeps every human decision separate through first earnings: Test timeout of 30000ms exceeded.
  [confirmed] src/demo/screens/WorkflowScreen.tsx:36-36 — src/demo/screens/WorkflowScreen.tsx changed; journeys failed after the change (reverting this hunk alone makes the failing check pass)
