## visual: walkthrough/brief/invalid-budget-revisited@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: brief / invalid-budget-revisited"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=840; image 1440×1213 → 1440×1213
  element div.field-row:3>div.field:1>input “”:  text “ [value ]” → “ [value 100]”
  element div.field-row:3>div.field:2>input “”:  text “ [value 100]” → “ [value ]”
  [confirmed] src/demo/screens/BriefScreen.tsx:19-19 — text changed “” → “”; src/demo/screens/BriefScreen.tsx renders this state and changed at 19 (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/brief/invalid-budget-revisited@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: brief / invalid-budget-revisited"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=840; image 960×1211 → 960×1211
  element div.field-row:3>div.field:1>input “”:  text “ [value ]” → “ [value 100]”
  element div.field-row:3>div.field:2>input “”:  text “ [value 100]” → “ [value ]”
  [confirmed] src/demo/screens/BriefScreen.tsx:19-19 — text changed “” → “”; src/demo/screens/BriefScreen.tsx renders this state and changed at 19 (reverting this hunk alone makes the failing check pass)
## visual: desktop-1440x900|visual walkthrough: match / other-expert
Root cause: unknown · severity low · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: match / other-expert"
  error: Test timeout of 30000ms exceeded.
## visual: min-960x640|visual walkthrough: match / other-expert
Root cause: unknown · severity low · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: match / other-expert"
  error: Test timeout of 30000ms exceeded.
## visual: desktop-1440x900|visual walkthrough: match / other-expert-after-booking
Root cause: unknown · severity low · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: match / other-expert-after-booking"
  error: Test timeout of 30000ms exceeded.
## visual: min-960x640|visual walkthrough: match / other-expert-after-booking
Root cause: unknown · severity low · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: match / other-expert-after-booking"
  error: Test timeout of 30000ms exceeded.
## e2e: 6 failing journey(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --grep "an oversized budget stays unconfirmed and reopens without numeric error text"
  error: [desktop-1440x900] an oversized budget stays unconfirmed and reopens without numeric error text: Error: expect(locator).toHaveValue(expected) failed
  error: [min-960x640] an oversized budget stays unconfirmed and reopens without numeric error text: Error: expect(locator).toHaveValue(expected) failed
  [confirmed] src/demo/screens/BriefScreen.tsx:19-19 — src/demo/screens/BriefScreen.tsx changed; journeys failed after the change (reverting this hunk alone makes the failing check pass)
