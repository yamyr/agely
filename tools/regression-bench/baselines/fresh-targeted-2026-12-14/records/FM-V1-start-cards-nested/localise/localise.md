## visual: walkthrough/start/default@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: welcome"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=480; image 1440×1296 → 1440×1476
  element body>div “”:  (moved; layout shift starts here)
  [confirmed] src/demo/screens/StartScreen.tsx:16-16 — src/demo/screens/StartScreen.tsx renders walkthrough/start/default@desktop-1440x900 and changed (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/start/default@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: welcome"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=472; image 960×1293 → 960×1473
  element body>div “”:  (moved; layout shift starts here)
  [confirmed] src/demo/screens/StartScreen.tsx:16-16 — src/demo/screens/StartScreen.tsx renders walkthrough/start/default@min-960x640 and changed (reverting this hunk alone makes the failing check pass)
