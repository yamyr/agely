## visual: walkthrough/workflow/proposed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: workflow / proposed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=448; image 1440×1285 → 1440×1285
  element div>p:1>span.badge.badge--done “Proposed”:  (added; layout shift starts here)
  [confirmed] src/demo/screens/WorkflowScreen.tsx:27-27 — src/demo/screens/WorkflowScreen.tsx renders walkthrough/workflow/proposed@desktop-1440x900 and changed (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/workflow/proposed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: workflow / proposed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=448; image 960×1282 → 960×1282
  element div>p:1>span.badge.badge--done “Proposed”:  (added; layout shift starts here)
  [confirmed] src/demo/screens/WorkflowScreen.tsx:27-27 — src/demo/screens/WorkflowScreen.tsx renders walkthrough/workflow/proposed@min-960x640 and changed (reverting this hunk alone makes the failing check pass)
