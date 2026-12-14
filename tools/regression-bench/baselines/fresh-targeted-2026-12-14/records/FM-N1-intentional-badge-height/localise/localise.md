## visual: walkthrough/profile/draft@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: profile / draft"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 25 changed region(s), first at y=448; image 1440×1948 → 1440×1956
  element div>p>span.badge.badge--draft “Draft — not published”: padding-top 4px → 8px; padding-bottom 4px → 8px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-top changed 4px → 8px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/profile/draft@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: profile / draft"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 20 changed region(s), first at y=448; image 960×1945 → 960×1953
  element div>p>span.badge.badge--draft “Draft — not published”: padding-top 4px → 8px; padding-bottom 4px → 8px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-top changed 4px → 8px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/price/suggested-unconfirmed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 7 changed region(s), first at y=1152; image 1440×1481 → 1440×1489
  element div.card:3>p>span.badge.badge--draft “Not confirmed yet”: padding-top 4px → 8px; padding-bottom 4px → 8px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-top changed 4px → 8px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/price/suggested-unconfirmed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 6 changed region(s), first at y=1176; image 960×1505 → 960×1513
  element div.card:3>p>span.badge.badge--draft “Not confirmed yet”: padding-top 4px → 8px; padding-bottom 4px → 8px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-top changed 4px → 8px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/brief/invalid-budget-revisited@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: brief / invalid-budget-revisited"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 13 changed region(s), first at y=448; image 1440×1213 → 1440×1221
  element div>p:1>span.badge.badge--draft “Draft — check and confirm”: padding-top 4px → 8px; padding-bottom 4px → 8px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-top changed 4px → 8px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/brief/invalid-budget-revisited@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: brief / invalid-budget-revisited"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 15 changed region(s), first at y=448; image 960×1211 → 960×1219
  element div>p:1>span.badge.badge--draft “Draft — check and confirm”: padding-top 4px → 8px; padding-bottom 4px → 8px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-top changed 4px → 8px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/booked-payment-held@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: session / booked-payment-held"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 11 changed region(s), first at y=592; image 1440×1086 → 1440×1094
  element div.cards:1>div.card:3>span.badge.badge--demo “Demo link — not a real meeting”: padding-top 4px → 8px; padding-bottom 4px → 8px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-top changed 4px → 8px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/booked-payment-held@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: session / booked-payment-held"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 9 changed region(s), first at y=768; image 960×1232 → 960×1240
  element div.cards:1>div.card:3>span.badge.badge--demo “Demo link — not a real meeting”: padding-top 4px → 8px; padding-bottom 4px → 8px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-top changed 4px → 8px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/held-payment-released@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: session / held-payment-released"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 10 changed region(s), first at y=592; image 1440×1006 → 1440×1014
  element div.cards:1>div.card:3>span.badge.badge--demo “Demo link — not a real meeting”: padding-top 4px → 8px; padding-bottom 4px → 8px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-top changed 4px → 8px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/held-payment-released@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: session / held-payment-released"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 8 changed region(s), first at y=768; image 960×1152 → 960×1160
  element div.cards:1>div.card:3>span.badge.badge--demo “Demo link — not a real meeting”: padding-top 4px → 8px; padding-bottom 4px → 8px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-top changed 4px → 8px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/workflow/proposed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: workflow / proposed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 15 changed region(s), first at y=448; image 1440×1285 → 1440×1293
  element div>p:1>span.badge.badge--draft “Proposed”: padding-top 4px → 8px; padding-bottom 4px → 8px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-top changed 4px → 8px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/workflow/proposed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: workflow / proposed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 12 changed region(s), first at y=448; image 960×1282 → 960×1290
  element div>p:1>span.badge.badge--draft “Proposed”: padding-top 4px → 8px; padding-bottom 4px → 8px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-top changed 4px → 8px (reverting this hunk alone makes the failing check pass)
