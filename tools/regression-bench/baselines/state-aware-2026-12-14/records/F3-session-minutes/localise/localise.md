## visual: walkthrough/session/booked-payment-held@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: session / booked-payment-held"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=600; image 1440×1086 → 1440×1086
  element div.cards:1>div.card:1>p:3 “60 minutes”:  text “30 minutes” → “60 minutes”
  [confirmed] src/demo/screens/SessionScreen.tsx:29-29 — text changed “30 minutes” → “60 minutes”; src/demo/screens/SessionScreen.tsx renders this state and changed at 29 (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/booked-payment-held@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: session / booked-payment-held"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=568; image 960×1232 → 960×1232
  element div.cards:1>div.card:1>p:3 “60 minutes”:  text “30 minutes” → “60 minutes”
  [confirmed] src/demo/screens/SessionScreen.tsx:29-29 — text changed “30 minutes” → “60 minutes”; src/demo/screens/SessionScreen.tsx renders this state and changed at 29 (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/held-payment-released@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: session / held-payment-released"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=600; image 1440×1006 → 1440×1006
  element div.cards:1>div.card:1>p:3 “60 minutes”:  text “30 minutes” → “60 minutes”
  [confirmed] src/demo/screens/SessionScreen.tsx:29-29 — text changed “30 minutes” → “60 minutes”; src/demo/screens/SessionScreen.tsx renders this state and changed at 29 (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/held-payment-released@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: session / held-payment-released"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=568; image 960×1152 → 960×1152
  element div.cards:1>div.card:1>p:3 “60 minutes”:  text “30 minutes” → “60 minutes”
  [confirmed] src/demo/screens/SessionScreen.tsx:29-29 — text changed “30 minutes” → “60 minutes”; src/demo/screens/SessionScreen.tsx renders this state and changed at 29 (reverting this hunk alone makes the failing check pass)
