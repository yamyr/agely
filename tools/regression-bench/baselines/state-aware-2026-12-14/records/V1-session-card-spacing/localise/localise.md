## visual: walkthrough/session/booked-payment-held@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: session / booked-payment-held"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 5 changed region(s), first at y=680; image 1440×1086 → 1440×1074
  element div>div>div.card:2 “”: margin-top 16px → 4px
  [confirmed] src/demo/screens/SessionScreen.tsx:42-42 — src/demo/screens/SessionScreen.tsx:42 changes an inline marginTop and this element's inline style is “margin-top: var(--space-1);”; margin-top changed 16px → 4px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/booked-payment-held@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: session / booked-payment-held"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 7 changed region(s), first at y=824; image 960×1232 → 960×1220
  element div>div>div.card:2 “”: margin-top 16px → 4px
  [confirmed] src/demo/screens/SessionScreen.tsx:42-42 — src/demo/screens/SessionScreen.tsx:42 changes an inline marginTop and this element's inline style is “margin-top: var(--space-1);”; margin-top changed 16px → 4px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/held-payment-released@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: session / held-payment-released"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 5 changed region(s), first at y=680; image 1440×1006 → 1440×994
  element div>div>div.card:2 “”: margin-top 16px → 4px
  [confirmed] src/demo/screens/SessionScreen.tsx:42-42 — src/demo/screens/SessionScreen.tsx:42 changes an inline marginTop and this element's inline style is “margin-top: var(--space-1);”; margin-top changed 16px → 4px (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/held-payment-released@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: session / held-payment-released"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 6 changed region(s), first at y=824; image 960×1152 → 960×1140
  element div>div>div.card:2 “”: margin-top 16px → 4px
  [confirmed] src/demo/screens/SessionScreen.tsx:42-42 — src/demo/screens/SessionScreen.tsx:42 changes an inline marginTop and this element's inline style is “margin-top: var(--space-1);”; margin-top changed 16px → 4px (reverting this hunk alone makes the failing check pass)
