## visual: walkthrough/engine/completed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: engine / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=552; image 1440×1180 → 1440×1180
  element div.stat-row:1>div.stat:3>span.stat__value:1 “$75”:  text “$150” → “$75”
  [confirmed] src/demo/state/reducer.ts:170-170 — text changed “$150” → “$75”; src/demo/state/reducer.ts renders this state and changed at 170 (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/engine/completed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: engine / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=552; image 960×1175 → 960×1175
  element div.stat-row:1>div.stat:3>span.stat__value:1 “$75”:  text “$150” → “$75”
  [confirmed] src/demo/state/reducer.ts:170-170 — text changed “$150” → “$75”; src/demo/state/reducer.ts renders this state and changed at 170 (reverting this hunk alone makes the failing check pass)
## e2e: 4 failing journey(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --grep "a French walkthrough keeps every human decision separate through first earnings"
  error: [desktop-1440x900] a French walkthrough keeps every human decision separate through first earnings: Error: expect(locator).toContainText(expected) failed
  error: [min-960x640] a French walkthrough keeps every human decision separate through first earnings: Error: expect(locator).toContainText(expected) failed
  [confirmed] src/demo/state/reducer.ts:170-170 — src/demo/state/reducer.ts changed; journeys failed after the change (reverting this hunk alone makes the failing check pass)
