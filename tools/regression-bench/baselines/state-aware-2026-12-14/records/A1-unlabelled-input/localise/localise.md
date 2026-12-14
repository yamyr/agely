## visual: desktop-1440x900|visual walkthrough: proposal / out-of-range-after-send
Root cause: unknown · severity low · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / out-of-range-after-send"
  error: Test timeout of 30000ms exceeded.
  error: Error: locator.fill: Test timeout of 30000ms exceeded.
## visual: min-960x640|visual walkthrough: proposal / out-of-range-after-send
Root cause: unknown · severity low · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / out-of-range-after-send"
  error: Test timeout of 30000ms exceeded.
  error: Error: locator.fill: Test timeout of 30000ms exceeded.
## e2e: 22 failing journey(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --grep "every step passes axe's WCAG 2.1 AA checks"
  error: [desktop-1440x900] every step passes axe's WCAG 2.1 AA checks: Error: accessibility violations on “Dev proposes a session to Margaret”
  error: [min-960x640] every step passes axe's WCAG 2.1 AA checks: Error: accessibility violations on “Dev proposes a session to Margaret”
  [confirmed] src/demo/screens/ProposalScreen.tsx:60-60 — src/demo/screens/ProposalScreen.tsx changed; journeys failed after the change (reverting this hunk alone makes the failing check pass)
