## visual: walkthrough/proposal/default@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / default"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=520; image 1440×1019 → 1440×1019
  element div.field:1>div.segmented>button:4 “60 min”:  (removed; layout shift starts here)
  [confirmed] src/demo/domain/proposal.ts:6-6 — src/demo/domain/proposal.ts renders walkthrough/proposal/default@desktop-1440x900 and changed (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/default@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / default"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=520; image 960×1016 → 960×1016
  element div.field:1>div.segmented>button:4 “60 min”:  (removed; layout shift starts here)
  [confirmed] src/demo/domain/proposal.ts:6-6 — src/demo/domain/proposal.ts renders walkthrough/proposal/default@min-960x640 and changed (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/out-of-range-after-send@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / out-of-range-after-send"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=520; image 1440×1090 → 1440×1090
  element div.field:1>div.segmented>button:4 “60 min”:  (removed; layout shift starts here)
  [confirmed] src/demo/domain/proposal.ts:6-6 — src/demo/domain/proposal.ts renders walkthrough/proposal/out-of-range-after-send@desktop-1440x900 and changed (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/out-of-range-after-send@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / out-of-range-after-send"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=520; image 960×1087 → 960×1087
  element div.field:1>div.segmented>button:4 “60 min”:  (removed; layout shift starts here)
  [confirmed] src/demo/domain/proposal.ts:6-6 — src/demo/domain/proposal.ts renders walkthrough/proposal/out-of-range-after-send@min-960x640 and changed (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/declined@desktop-1440x900
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / declined"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=520; image 1440×1098 → 1440×1098
  element div.field:1>div.segmented>button:4 “60 min”:  (removed; layout shift starts here)
## visual: walkthrough/proposal/declined@min-960x640
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / declined"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=520; image 960×1095 → 960×1095
  element div.field:1>div.segmented>button:4 “60 min”:  (removed; layout shift starts here)
