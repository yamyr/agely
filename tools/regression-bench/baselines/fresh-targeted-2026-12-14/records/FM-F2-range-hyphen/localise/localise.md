## visual: walkthrough/price/suggested-unconfirmed@desktop-1440x900
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=608; image 1440×1481 → 1440×1481
  element div>div.card:1>p.big-price:2 “$60-$90 per 15 minutes”:  text “$60–$90 per 15 minutes” → “$60-$90 per 15 minutes”
  element div.card:3>p>strong “$60-$90 per 15 minutes”:  text “$60–$90 per 15 minutes” → “$60-$90 per 15 minutes”
## visual: walkthrough/price/suggested-unconfirmed@min-960x640
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=600; image 960×1505 → 960×1505
  element div>div.card:1>p.big-price:2 “$60-$90 per 15 minutes”:  text “$60–$90 per 15 minutes” → “$60-$90 per 15 minutes”
  element div.card:3>p>strong “$60-$90 per 15 minutes”:  text “$60–$90 per 15 minutes” → “$60-$90 per 15 minutes”
## visual: walkthrough/match/margaret-matched@desktop-1440x900
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: expert-matching"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=584; image 1440×1227 → 1440×1227
  element div>div.card>p.big-price:2 “Price overlap: $60-$90 per 15 minutes”:  text “Price overlap: $60–$90 per 15 minutes” → “Price overlap: $60-$90 per 15 minutes”
  element div.card>ul.plain-list>li:2 “Your budget is $50-$100 per 15 minutes and Margare”:  text “Your budget is $50–$100 per 15 minutes and Margaret charges $60–$90. You overlap at $60–$90.” → “Your budget is $50-$100 per 15 minutes and Margaret charges $60-$90. You overlap at $60-$90.”
  element div>ul.plain-list>li:2 “Lin Zhao: Charges $120-$160 per 15 minutes, outsid”:  text “Lin Zhao: Charges $120–$160 per 15 minutes, outside your budget.” → “Lin Zhao: Charges $120-$160 per 15 minutes, outside your budget.”
## visual: walkthrough/match/margaret-matched@min-960x640
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: expert-matching"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 4 changed region(s), first at y=584; image 960×1251 → 960×1251
  element div>div.card>p.big-price:2 “Price overlap: $60-$90 per 15 minutes”:  text “Price overlap: $60–$90 per 15 minutes” → “Price overlap: $60-$90 per 15 minutes”
  element div.card>ul.plain-list>li:2 “Your budget is $50-$100 per 15 minutes and Margare”:  text “Your budget is $50–$100 per 15 minutes and Margaret charges $60–$90. You overlap at $60–$90.” → “Your budget is $50-$100 per 15 minutes and Margaret charges $60-$90. You overlap at $60-$90.”
  element div>ul.plain-list>li:2 “Lin Zhao: Charges $120-$160 per 15 minutes, outsid”:  text “Lin Zhao: Charges $120–$160 per 15 minutes, outside your budget.” → “Lin Zhao: Charges $120-$160 per 15 minutes, outside your budget.”
## visual: walkthrough/match/other-expert@desktop-1440x900
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: match / other-expert"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=648; image 1440×1289 → 1440×1289
  element div>div.card>p.big-price:2 “Price overlap: $120-$160 per 15 minutes”:  text “Price overlap: $120–$160 per 15 minutes” → “Price overlap: $120-$160 per 15 minutes”
  element div.card>ul.plain-list>li:2 “Your budget is $120-$160 per 15 minutes and Lin ch”:  text “Your budget is $120–$160 per 15 minutes and Lin charges $120–$160. You overlap at $120–$160.” → “Your budget is $120-$160 per 15 minutes and Lin charges $120-$160. You overlap at $120-$160.”
  element div>ul.plain-list>li:1 “Margaret Okafor: Charges $60-$90 per 15 minutes, o”:  text “Margaret Okafor: Charges $60–$90 per 15 minutes, outside your budget.” → “Margaret Okafor: Charges $60-$90 per 15 minutes, outside your budget.”
## visual: walkthrough/match/other-expert@min-960x640
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: match / other-expert"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 5 changed region(s), first at y=648; image 960×1313 → 960×1313
  element div>div.card>p.big-price:2 “Price overlap: $120-$160 per 15 minutes”:  text “Price overlap: $120–$160 per 15 minutes” → “Price overlap: $120-$160 per 15 minutes”
  element div.card>ul.plain-list>li:2 “Your budget is $120-$160 per 15 minutes and Lin ch”:  text “Your budget is $120–$160 per 15 minutes and Lin charges $120–$160. You overlap at $120–$160.” → “Your budget is $120-$160 per 15 minutes and Lin charges $120-$160. You overlap at $120-$160.”
  element div>ul.plain-list>li:1 “Margaret Okafor: Charges $60-$90 per 15 minutes, o”:  text “Margaret Okafor: Charges $60–$90 per 15 minutes, outside your budget.” → “Margaret Okafor: Charges $60-$90 per 15 minutes, outside your budget.”
## visual: walkthrough/match/other-expert-after-booking@desktop-1440x900
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: match / other-expert-after-booking"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=648; image 1440×1289 → 1440×1289
  element div>div.card>p.big-price:2 “Price overlap: $120-$160 per 15 minutes”:  text “Price overlap: $120–$160 per 15 minutes” → “Price overlap: $120-$160 per 15 minutes”
  element div.card>ul.plain-list>li:2 “Your budget is $120-$160 per 15 minutes and Lin ch”:  text “Your budget is $120–$160 per 15 minutes and Lin charges $120–$160. You overlap at $120–$160.” → “Your budget is $120-$160 per 15 minutes and Lin charges $120-$160. You overlap at $120-$160.”
  element div>ul.plain-list>li:1 “Margaret Okafor: Charges $60-$90 per 15 minutes, o”:  text “Margaret Okafor: Charges $60–$90 per 15 minutes, outside your budget.” → “Margaret Okafor: Charges $60-$90 per 15 minutes, outside your budget.”
## visual: walkthrough/match/other-expert-after-booking@min-960x640
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: match / other-expert-after-booking"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 5 changed region(s), first at y=648; image 960×1313 → 960×1313
  element div>div.card>p.big-price:2 “Price overlap: $120-$160 per 15 minutes”:  text “Price overlap: $120–$160 per 15 minutes” → “Price overlap: $120-$160 per 15 minutes”
  element div.card>ul.plain-list>li:2 “Your budget is $120-$160 per 15 minutes and Lin ch”:  text “Your budget is $120–$160 per 15 minutes and Lin charges $120–$160. You overlap at $120–$160.” → “Your budget is $120-$160 per 15 minutes and Lin charges $120-$160. You overlap at $120-$160.”
  element div>ul.plain-list>li:1 “Margaret Okafor: Charges $60-$90 per 15 minutes, o”:  text “Margaret Okafor: Charges $60–$90 per 15 minutes, outside your budget.” → “Margaret Okafor: Charges $60-$90 per 15 minutes, outside your budget.”
## visual: walkthrough/proposal/default@desktop-1440x900
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / default"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=600; image 1440×1019 → 1440×1019
  element div.field-row:2>div.field>label “Price per 15 minutes ($), between $60-$90”:  text “Price per 15 minutes ($), between $60–$90” → “Price per 15 minutes ($), between $60-$90”
## visual: walkthrough/proposal/default@min-960x640
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / default"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=600; image 960×1016 → 960×1016
  element div.field-row:2>div.field>label “Price per 15 minutes ($), between $60-$90”:  text “Price per 15 minutes ($), between $60–$90” → “Price per 15 minutes ($), between $60-$90”
## visual: walkthrough/proposal/out-of-range-after-send@desktop-1440x900
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / out-of-range-after-send"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=600; image 1440×1090 → 1440×1090
  element div.field-row:2>div.field>label “Price per 15 minutes ($), between $60-$90”:  text “Price per 15 minutes ($), between $60–$90” → “Price per 15 minutes ($), between $60-$90”
  element div>div>p.notice.notice--error:2 “$95 is outside the range you and Margaret share ($”:  text “$95 is outside the range you and Margaret share ($60–$90). Choose a price in that range.” → “$95 is outside the range you and Margaret share ($60-$90). Choose a price in that range.”
## visual: walkthrough/proposal/out-of-range-after-send@min-960x640
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / out-of-range-after-send"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=600; image 960×1087 → 960×1087
  element div.field-row:2>div.field>label “Price per 15 minutes ($), between $60-$90”:  text “Price per 15 minutes ($), between $60–$90” → “Price per 15 minutes ($), between $60-$90”
  element div>div>p.notice.notice--error:2 “$95 is outside the range you and Margaret share ($”:  text “$95 is outside the range you and Margaret share ($60–$90). Choose a price in that range.” → “$95 is outside the range you and Margaret share ($60-$90). Choose a price in that range.”
## visual: walkthrough/proposal/declined@desktop-1440x900
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / declined"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=600; image 1440×1098 → 1440×1098
  element div.field-row:2>div.field>label “Price per 15 minutes ($), between $60-$90”:  text “Price per 15 minutes ($), between $60–$90” → “Price per 15 minutes ($), between $60-$90”
## visual: walkthrough/proposal/declined@min-960x640
Root cause: unknown · severity medium · confidence none
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / declined"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=600; image 960×1095 → 960×1095
  element div.field-row:2>div.field>label “Price per 15 minutes ($), between $60-$90”:  text “Price per 15 minutes ($), between $60–$90” → “Price per 15 minutes ($), between $60-$90”
## unit: 5 failing unit test(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx vitest run src/demo/domain/match.test.ts src/demo/domain/price.test.ts src/demo/domain/proposal.test.ts src/demo/state/reducer.test.ts
  error: src/demo/domain/match.test.ts › matchBrief matches Margaret on competency and price overlap, and explains why
  error: src/demo/domain/match.test.ts › matchBrief reports a price gap when the competency exists but the prices do not overlap
  [confirmed] src/demo/domain/price.ts:35-35 — src/demo/domain/price.ts changed; a failing unit test exercises the changed behaviour (reverting this hunk alone makes the failing check pass)
## e2e: 28 failing journey(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --grep "explains a price range whose minimum is above its maximum"
  error: [desktop-1440x900] explains a price range whose minimum is above its maximum: Error: expect(locator).toBeVisible() failed
  error: [min-960x640] explains a price range whose minimum is above its maximum: Error: expect(locator).toBeVisible() failed
  [confirmed] src/demo/domain/price.ts:35-35 — src/demo/domain/price.ts changed; journeys failed after the change (reverting this hunk alone makes the failing check pass)
