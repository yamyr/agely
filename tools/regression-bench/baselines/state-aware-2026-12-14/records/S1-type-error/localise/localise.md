## visual: walkthrough/price/suggested-unconfirmed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=1152; image 1440×1481 → 1440×1481
  element div.card:3>p>strong “$NaN–$NaN per 15 minutes”:  text “$60–$90 per 15 minutes” → “$NaN–$NaN per 15 minutes”
  [confirmed] src/demo/screens/PriceScreen.tsx:61-61 — text changed “$60–$90 per 15 minutes” → “$NaN–$NaN per 15 minutes”; src/demo/screens/PriceScreen.tsx renders this state and changed at 61 (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/price/suggested-unconfirmed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=1176; image 960×1505 → 960×1505
  element div.card:3>p>strong “$NaN–$NaN per 15 minutes”:  text “$60–$90 per 15 minutes” → “$NaN–$NaN per 15 minutes”
  [confirmed] src/demo/screens/PriceScreen.tsx:61-61 — text changed “$60–$90 per 15 minutes” → “$NaN–$NaN per 15 minutes”; src/demo/screens/PriceScreen.tsx renders this state and changed at 61 (reverting this hunk alone makes the failing check pass)
## typecheck: src/demo/screens/PriceScreen.tsx:61
Root cause: confirmed · severity high · confidence high
Reproduce: bunx tsc --noEmit
  error: TS2345 Argument of type 'number' is not assignable to parameter of type 'PriceRange'.
  [confirmed] src/demo/screens/PriceScreen.tsx:61-61 — tsc TS2345 at src/demo/screens/PriceScreen.tsx:61, inside changed lines 61–61 (reverting this hunk alone makes the failing check pass)
## e2e: 8 failing journey(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --grep "explains a price range whose minimum is above its maximum"
  error: [desktop-1440x900] explains a price range whose minimum is above its maximum: Error: expect(locator).toBeVisible() failed
  error: [min-960x640] explains a price range whose minimum is above its maximum: Error: expect(locator).toBeVisible() failed
  [confirmed] src/demo/screens/PriceScreen.tsx:61-61 — src/demo/screens/PriceScreen.tsx changed; journeys failed after the change (reverting this hunk alone makes the failing check pass)
