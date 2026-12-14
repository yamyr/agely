## visual: walkthrough/profile/draft@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: profile / draft"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=464; image 1440×1948 → 1440×1948
  element div>p>span.badge.badge--draft “Draft — not published”: color rgb(59, 71, 86) → rgb(154, 163, 173); border-top-color rgb(59, 71, 86) → rgb(154, 163, 173)
  [confirmed] src/demo/demo.css:146-146 — src/demo/demo.css:146 sets color on “.badge--draft”, which matches this element; color changed rgb(59, 71, 86) → rgb(154, 163, 173) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/profile/draft@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: profile / draft"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=456; image 960×1945 → 960×1945
  element div>p>span.badge.badge--draft “Draft — not published”: color rgb(59, 71, 86) → rgb(154, 163, 173); border-top-color rgb(59, 71, 86) → rgb(154, 163, 173)
  [confirmed] src/demo/demo.css:146-146 — src/demo/demo.css:146 sets color on “.badge--draft”, which matches this element; color changed rgb(59, 71, 86) → rgb(154, 163, 173) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/price/suggested-unconfirmed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=1168; image 1440×1481 → 1440×1481
  element div.card:3>p>span.badge.badge--draft “Not confirmed yet”: color rgb(59, 71, 86) → rgb(154, 163, 173); border-top-color rgb(59, 71, 86) → rgb(154, 163, 173)
  [confirmed] src/demo/demo.css:146-146 — src/demo/demo.css:146 sets color on “.badge--draft”, which matches this element; color changed rgb(59, 71, 86) → rgb(154, 163, 173) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/price/suggested-unconfirmed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=1192; image 960×1505 → 960×1505
  element div.card:3>p>span.badge.badge--draft “Not confirmed yet”: color rgb(59, 71, 86) → rgb(154, 163, 173); border-top-color rgb(59, 71, 86) → rgb(154, 163, 173)
  [confirmed] src/demo/demo.css:146-146 — src/demo/demo.css:146 sets color on “.badge--draft”, which matches this element; color changed rgb(59, 71, 86) → rgb(154, 163, 173) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/brief/invalid-budget-revisited@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: brief / invalid-budget-revisited"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=464; image 1440×1213 → 1440×1213
  element div>p:1>span.badge.badge--draft “Draft — check and confirm”: color rgb(59, 71, 86) → rgb(154, 163, 173); border-top-color rgb(59, 71, 86) → rgb(154, 163, 173)
  [confirmed] src/demo/demo.css:146-146 — src/demo/demo.css:146 sets color on “.badge--draft”, which matches this element; color changed rgb(59, 71, 86) → rgb(154, 163, 173) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/brief/invalid-budget-revisited@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: brief / invalid-budget-revisited"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=456; image 960×1211 → 960×1211
  element div>p:1>span.badge.badge--draft “Draft — check and confirm”: color rgb(59, 71, 86) → rgb(154, 163, 173); border-top-color rgb(59, 71, 86) → rgb(154, 163, 173)
  [confirmed] src/demo/demo.css:146-146 — src/demo/demo.css:146 sets color on “.badge--draft”, which matches this element; color changed rgb(59, 71, 86) → rgb(154, 163, 173) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/workflow/proposed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: workflow / proposed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=464; image 1440×1285 → 1440×1285
  element div>p:1>span.badge.badge--draft “Proposed”: color rgb(59, 71, 86) → rgb(154, 163, 173); border-top-color rgb(59, 71, 86) → rgb(154, 163, 173)
  [confirmed] src/demo/demo.css:146-146 — src/demo/demo.css:146 sets color on “.badge--draft”, which matches this element; color changed rgb(59, 71, 86) → rgb(154, 163, 173) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/workflow/proposed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: workflow / proposed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=456; image 960×1282 → 960×1282
  element div>p:1>span.badge.badge--draft “Proposed”: color rgb(59, 71, 86) → rgb(154, 163, 173); border-top-color rgb(59, 71, 86) → rgb(154, 163, 173)
  [confirmed] src/demo/demo.css:146-146 — src/demo/demo.css:146 sets color on “.badge--draft”, which matches this element; color changed rgb(59, 71, 86) → rgb(154, 163, 173) (reverting this hunk alone makes the failing check pass)
## e2e: 20 failing journey(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --grep "every step passes axe's WCAG 2.1 AA checks"
  error: [desktop-1440x900] every step passes axe's WCAG 2.1 AA checks: Error: accessibility violations on “What should Margaret charge?”
  error: [min-960x640] every step passes axe's WCAG 2.1 AA checks: Error: accessibility violations on “What should Margaret charge?”
  [confirmed] src/demo/demo.css:146-146 — src/demo/demo.css changed; journeys failed after the change (reverting this hunk alone makes the failing check pass)
