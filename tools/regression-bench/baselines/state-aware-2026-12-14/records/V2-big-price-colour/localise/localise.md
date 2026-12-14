## visual: walkthrough/price/suggested-unconfirmed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=608; image 1440×1481 → 1440×1481
  element div>div.card:1>p.big-price:2 “$60–$90 per 15 minutes”: color rgb(9, 113, 113) → rgb(27, 36, 48); border-top-color rgb(9, 113, 113) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:240-240 — src/demo/demo.css:240 sets color on “.big-price”, which matches this element; color changed rgb(9, 113, 113) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/price/suggested-unconfirmed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=600; image 960×1505 → 960×1505
  element div>div.card:1>p.big-price:2 “$60–$90 per 15 minutes”: color rgb(9, 113, 113) → rgb(27, 36, 48); border-top-color rgb(9, 113, 113) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:240-240 — src/demo/demo.css:240 sets color on “.big-price”, which matches this element; color changed rgb(9, 113, 113) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/match/margaret-matched@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: expert-matching"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=584; image 1440×1227 → 1440×1227
  element div>div.card>p.big-price:2 “Price overlap: $60–$90 per 15 minutes”: color rgb(9, 113, 113) → rgb(27, 36, 48); border-top-color rgb(9, 113, 113) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:240-240 — src/demo/demo.css:240 sets color on “.big-price”, which matches this element; color changed rgb(9, 113, 113) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/match/margaret-matched@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: expert-matching"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=584; image 960×1251 → 960×1251
  element div>div.card>p.big-price:2 “Price overlap: $60–$90 per 15 minutes”: color rgb(9, 113, 113) → rgb(27, 36, 48); border-top-color rgb(9, 113, 113) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:240-240 — src/demo/demo.css:240 sets color on “.big-price”, which matches this element; color changed rgb(9, 113, 113) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/match/other-expert@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: match / other-expert"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 4 changed region(s), first at y=648; image 1440×1289 → 1440×1289
  element div>div.card>p.big-price:2 “Price overlap: $120–$160 per 15 minutes”: color rgb(9, 113, 113) → rgb(27, 36, 48); border-top-color rgb(9, 113, 113) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:240-240 — src/demo/demo.css:240 sets color on “.big-price”, which matches this element; color changed rgb(9, 113, 113) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/match/other-expert@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: match / other-expert"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=648; image 960×1313 → 960×1313
  element div>div.card>p.big-price:2 “Price overlap: $120–$160 per 15 minutes”: color rgb(9, 113, 113) → rgb(27, 36, 48); border-top-color rgb(9, 113, 113) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:240-240 — src/demo/demo.css:240 sets color on “.big-price”, which matches this element; color changed rgb(9, 113, 113) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/match/other-expert-after-booking@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: match / other-expert-after-booking"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 4 changed region(s), first at y=648; image 1440×1289 → 1440×1289
  element div>div.card>p.big-price:2 “Price overlap: $120–$160 per 15 minutes”: color rgb(9, 113, 113) → rgb(27, 36, 48); border-top-color rgb(9, 113, 113) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:240-240 — src/demo/demo.css:240 sets color on “.big-price”, which matches this element; color changed rgb(9, 113, 113) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/match/other-expert-after-booking@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: match / other-expert-after-booking"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=648; image 960×1313 → 960×1313
  element div>div.card>p.big-price:2 “Price overlap: $120–$160 per 15 minutes”: color rgb(9, 113, 113) → rgb(27, 36, 48); border-top-color rgb(9, 113, 113) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:240-240 — src/demo/demo.css:240 sets color on “.big-price”, which matches this element; color changed rgb(9, 113, 113) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/default@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / default"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=696; image 1440×1019 → 1440×1019
  element div>div>p.big-price:2 “Total: $150 for 30 minutes”: color rgb(9, 113, 113) → rgb(27, 36, 48); border-top-color rgb(9, 113, 113) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:240-240 — src/demo/demo.css:240 sets color on “.big-price”, which matches this element; color changed rgb(9, 113, 113) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/default@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / default"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=696; image 960×1016 → 960×1016
  element div>div>p.big-price:2 “Total: $150 for 30 minutes”: color rgb(9, 113, 113) → rgb(27, 36, 48); border-top-color rgb(9, 113, 113) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:240-240 — src/demo/demo.css:240 sets color on “.big-price”, which matches this element; color changed rgb(9, 113, 113) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/out-of-range-after-send@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / out-of-range-after-send"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=768; image 1440×1090 → 1440×1090
  element div>div>p.big-price:3 “Total: — for 30 minutes”: color rgb(9, 113, 113) → rgb(27, 36, 48); border-top-color rgb(9, 113, 113) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:240-240 — src/demo/demo.css:240 sets color on “.big-price”, which matches this element; color changed rgb(9, 113, 113) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/out-of-range-after-send@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / out-of-range-after-send"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=768; image 960×1087 → 960×1087
  element div>div>p.big-price:3 “Total: — for 30 minutes”: color rgb(9, 113, 113) → rgb(27, 36, 48); border-top-color rgb(9, 113, 113) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:240-240 — src/demo/demo.css:240 sets color on “.big-price”, which matches this element; color changed rgb(9, 113, 113) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/declined@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / declined"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=696; image 1440×1098 → 1440×1098
  element div>div>p.big-price:2 “Total: $150 for 30 minutes”: color rgb(9, 113, 113) → rgb(27, 36, 48); border-top-color rgb(9, 113, 113) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:240-240 — src/demo/demo.css:240 sets color on “.big-price”, which matches this element; color changed rgb(9, 113, 113) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/declined@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / declined"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=696; image 960×1095 → 960×1095
  element div>div>p.big-price:2 “Total: $150 for 30 minutes”: color rgb(9, 113, 113) → rgb(27, 36, 48); border-top-color rgb(9, 113, 113) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:240-240 — src/demo/demo.css:240 sets color on “.big-price”, which matches this element; color changed rgb(9, 113, 113) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
