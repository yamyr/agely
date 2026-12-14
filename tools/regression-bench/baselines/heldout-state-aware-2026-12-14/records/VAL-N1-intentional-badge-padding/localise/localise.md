## visual: walkthrough/profile/draft@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: profile / draft"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=448; image 1440×1948 → 1440×1948
  element div>p>span.badge.badge--draft “Draft — not published”: padding-right 12px → 16px; padding-left 12px → 16px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-right changed 12px → 16px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/profile/draft@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: profile / draft"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=448; image 960×1945 → 960×1945
  element div>p>span.badge.badge--draft “Draft — not published”: padding-right 12px → 16px; padding-left 12px → 16px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-right changed 12px → 16px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/price/suggested-unconfirmed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=1152; image 1440×1481 → 1440×1481
  element div.card:3>p>span.badge.badge--draft “Not confirmed yet”: padding-right 12px → 16px; padding-left 12px → 16px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-right changed 12px → 16px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/price/suggested-unconfirmed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=1176; image 960×1505 → 960×1505
  element div.card:3>p>span.badge.badge--draft “Not confirmed yet”: padding-right 12px → 16px; padding-left 12px → 16px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-right changed 12px → 16px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/brief/invalid-budget-revisited@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: brief / invalid-budget-revisited"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=448; image 1440×1213 → 1440×1213
  element div>p:1>span.badge.badge--draft “Draft — check and confirm”: padding-right 12px → 16px; padding-left 12px → 16px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-right changed 12px → 16px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/brief/invalid-budget-revisited@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: brief / invalid-budget-revisited"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=448; image 960×1211 → 960×1211
  element div>p:1>span.badge.badge--draft “Draft — check and confirm”: padding-right 12px → 16px; padding-left 12px → 16px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-right changed 12px → 16px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/booked-payment-held@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: session / booked-payment-held"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=600; image 1440×1086 → 1440×1086
  element div.cards:1>div.card:3>span.badge.badge--demo “Demo link — not a real meeting”: padding-right 12px → 16px; padding-left 12px → 16px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-right changed 12px → 16px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/booked-payment-held@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: session / booked-payment-held"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=768; image 960×1232 → 960×1232
  element div.cards:1>div.card:3>span.badge.badge--demo “Demo link — not a real meeting”: padding-right 12px → 16px; padding-left 12px → 16px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-right changed 12px → 16px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/held-payment-released@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: session / held-payment-released"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=600; image 1440×1006 → 1440×1006
  element div.cards:1>div.card:3>span.badge.badge--demo “Demo link — not a real meeting”: padding-right 12px → 16px; padding-left 12px → 16px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-right changed 12px → 16px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/held-payment-released@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: session / held-payment-released"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=768; image 960×1152 → 960×1152
  element div.cards:1>div.card:3>span.badge.badge--demo “Demo link — not a real meeting”: padding-right 12px → 16px; padding-left 12px → 16px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-right changed 12px → 16px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/workflow/proposed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: workflow / proposed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=448; image 1440×1285 → 1440×1285
  element div>p:1>span.badge.badge--draft “Proposed”: padding-right 12px → 16px; padding-left 12px → 16px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-right changed 12px → 16px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/workflow/proposed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: workflow / proposed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=448; image 960×1282 → 960×1282
  element div>p:1>span.badge.badge--draft “Proposed”: padding-right 12px → 16px; padding-left 12px → 16px
  [confirmed] src/demo/demo.css:138-138 — src/demo/demo.css:138 sets padding on “.badge”, which matches this element; padding-right changed 12px → 16px (reverting this hunk alone makes the failing check pass)
