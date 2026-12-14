## visual: walkthrough/proposal/default@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / default"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=520; image 1440×1019 → 1440×1019
  element div.field:1>div.segmented>button:2 “30 min”: color rgb(255, 255, 255) → rgb(27, 36, 48); background-color rgb(9, 113, 113) → rgb(255, 255, 255); border-top-color rgb(9, 113, 113) → rgb(228, 222, 212)
  [confirmed] src/demo/demo.css:378-380 — src/demo/demo.css:380 sets color on “.segmented button[aria-pressed="true"]”, which matches this element; color changed rgb(255, 255, 255) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/default@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / default"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=520; image 960×1016 → 960×1016
  element div.field:1>div.segmented>button:2 “30 min”: color rgb(255, 255, 255) → rgb(27, 36, 48); background-color rgb(9, 113, 113) → rgb(255, 255, 255); border-top-color rgb(9, 113, 113) → rgb(228, 222, 212)
  [confirmed] src/demo/demo.css:378-380 — src/demo/demo.css:380 sets color on “.segmented button[aria-pressed="true"]”, which matches this element; color changed rgb(255, 255, 255) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/out-of-range-after-send@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / out-of-range-after-send"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=520; image 1440×1090 → 1440×1090
  element div.field:1>div.segmented>button:2 “30 min”: color rgb(255, 255, 255) → rgb(27, 36, 48); background-color rgb(9, 113, 113) → rgb(255, 255, 255); border-top-color rgb(9, 113, 113) → rgb(228, 222, 212)
  [confirmed] src/demo/demo.css:378-380 — src/demo/demo.css:380 sets color on “.segmented button[aria-pressed="true"]”, which matches this element; color changed rgb(255, 255, 255) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/out-of-range-after-send@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / out-of-range-after-send"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=520; image 960×1087 → 960×1087
  element div.field:1>div.segmented>button:2 “30 min”: color rgb(255, 255, 255) → rgb(27, 36, 48); background-color rgb(9, 113, 113) → rgb(255, 255, 255); border-top-color rgb(9, 113, 113) → rgb(228, 222, 212)
  [confirmed] src/demo/demo.css:378-380 — src/demo/demo.css:380 sets color on “.segmented button[aria-pressed="true"]”, which matches this element; color changed rgb(255, 255, 255) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/declined@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / declined"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=520; image 1440×1098 → 1440×1098
  element div.field:1>div.segmented>button:2 “30 min”: color rgb(255, 255, 255) → rgb(27, 36, 48); background-color rgb(9, 113, 113) → rgb(255, 255, 255); border-top-color rgb(9, 113, 113) → rgb(228, 222, 212)
  [confirmed] src/demo/demo.css:378-380 — src/demo/demo.css:380 sets color on “.segmented button[aria-pressed="true"]”, which matches this element; color changed rgb(255, 255, 255) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/declined@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / declined"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=520; image 960×1095 → 960×1095
  element div.field:1>div.segmented>button:2 “30 min”: color rgb(255, 255, 255) → rgb(27, 36, 48); background-color rgb(9, 113, 113) → rgb(255, 255, 255); border-top-color rgb(9, 113, 113) → rgb(228, 222, 212)
  [confirmed] src/demo/demo.css:378-380 — src/demo/demo.css:380 sets color on “.segmented button[aria-pressed="true"]”, which matches this element; color changed rgb(255, 255, 255) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
