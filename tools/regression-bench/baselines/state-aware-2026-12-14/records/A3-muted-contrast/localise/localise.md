## visual: walkthrough/start/default@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: welcome"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 15 changed region(s), first at y=184; image 1440×1296 → 1440×1296
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 1 of 13”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/start/default@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: welcome"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 16 changed region(s), first at y=184; image 960×1293 → 960×1293
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 1 of 13”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/interview/completed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: interview / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 20 changed region(s), first at y=184; image 1440×1698 → 1440×1698
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 2 of 13 · Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:4>button “Match”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/interview/completed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: interview / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 20 changed region(s), first at y=184; image 960×1695 → 960×1695
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 2 of 13 · Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:4>button “Match”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/profile/draft@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: profile / draft"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 12 changed region(s), first at y=184; image 1440×1948 → 1440×1948
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 3 of 13 · Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:4>button “Match”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/profile/draft@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: profile / draft"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 12 changed region(s), first at y=184; image 960×1945 → 960×1945
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 3 of 13 · Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:4>button “Match”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/price/suggested-unconfirmed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 12 changed region(s), first at y=184; image 1440×1481 → 1440×1481
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 4 of 13 · Price”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:4>button “Match”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/price/suggested-unconfirmed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 13 changed region(s), first at y=184; image 960×1505 → 960×1505
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 4 of 13 · Price”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:4>button “Match”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/briefChat/completed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: briefChat / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 17 changed region(s), first at y=184; image 1440×1430 → 1440×1430
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 5 of 13 · Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:4>button “Match”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/briefChat/completed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: briefChat / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 17 changed region(s), first at y=184; image 960×1428 → 960×1428
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 5 of 13 · Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:4>button “Match”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/brief/invalid-budget-revisited@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: brief / invalid-budget-revisited"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 11 changed region(s), first at y=184; image 1440×1213 → 1440×1213
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 6 of 13 · Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:4>button “Match”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/brief/invalid-budget-revisited@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: brief / invalid-budget-revisited"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 11 changed region(s), first at y=184; image 960×1211 → 960×1211
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 6 of 13 · Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:4>button “Match”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/match/margaret-matched@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: expert-matching"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 8 changed region(s), first at y=184; image 1440×1227 → 1440×1227
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 7 of 13 · Match”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/match/margaret-matched@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: expert-matching"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 8 changed region(s), first at y=184; image 960×1251 → 960×1251
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 7 of 13 · Match”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/match/other-expert@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: match / other-expert"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 9 changed region(s), first at y=184; image 1440×1289 → 1440×1289
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 7 of 13 · Match”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/match/other-expert@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: match / other-expert"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 9 changed region(s), first at y=184; image 960×1313 → 960×1313
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 7 of 13 · Match”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/match/other-expert-after-booking@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: match / other-expert-after-booking"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 8 changed region(s), first at y=184; image 1440×1289 → 1440×1289
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 7 of 13 · Match”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/match/other-expert-after-booking@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: match / other-expert-after-booking"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 8 changed region(s), first at y=184; image 960×1313 → 960×1313
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 7 of 13 · Match”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/default@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / default"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 10 changed region(s), first at y=184; image 1440×1019 → 1440×1019
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 8 of 13 · Book & pay”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/default@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / default"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 10 changed region(s), first at y=184; image 960×1016 → 960×1016
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 8 of 13 · Book & pay”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/out-of-range-after-send@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / out-of-range-after-send"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 10 changed region(s), first at y=184; image 1440×1090 → 1440×1090
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 8 of 13 · Book & pay”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/out-of-range-after-send@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / out-of-range-after-send"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 10 changed region(s), first at y=184; image 960×1087 → 960×1087
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 8 of 13 · Book & pay”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/declined@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / declined"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 10 changed region(s), first at y=184; image 1440×1098 → 1440×1098
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 8 of 13 · Book & pay”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/declined@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / declined"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 10 changed region(s), first at y=184; image 960×1095 → 960×1095
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 8 of 13 · Book & pay”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/accepted-readonly@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / accepted-readonly"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 9 changed region(s), first at y=184; image 1440×900 → 1440×900
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 8 of 13 · Book & pay”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/accepted-readonly@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / accepted-readonly"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 9 changed region(s), first at y=184; image 960×826 → 960×826
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 8 of 13 · Book & pay”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/accept/pending@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: accept / pending"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 10 changed region(s), first at y=184; image 1440×909 → 1440×909
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 9 of 13 · Book & pay”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/accept/pending@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: accept / pending"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 10 changed region(s), first at y=184; image 960×906 → 960×906
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 9 of 13 · Book & pay”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/booked-payment-held@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: session / booked-payment-held"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 13 changed region(s), first at y=184; image 1440×1086 → 1440×1086
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 10 of 13 · Book & pay”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/booked-payment-held@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: session / booked-payment-held"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 13 changed region(s), first at y=184; image 960×1232 → 960×1232
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 10 of 13 · Book & pay”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/held-payment-released@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: session / held-payment-released"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 12 changed region(s), first at y=184; image 1440×1006 → 1440×1006
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 10 of 13 · Book & pay”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/held-payment-released@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: session / held-payment-released"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 12 changed region(s), first at y=184; image 960×1152 → 960×1152
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 10 of 13 · Book & pay”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/debrief/completed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: debrief / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 18 changed region(s), first at y=184; image 1440×1464 → 1440×1464
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 11 of 13 · Debrief”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/debrief/completed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: debrief / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 20 changed region(s), first at y=184; image 960×1461 → 960×1461
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 11 of 13 · Debrief”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/workflow/proposed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: workflow / proposed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 11 changed region(s), first at y=184; image 1440×1285 → 1440×1285
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 12 of 13 · Debrief”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/workflow/proposed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: workflow / proposed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 11 changed region(s), first at y=184; image 960×1282 → 960×1282
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 12 of 13 · Debrief”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/engine/completed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: engine / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 12 changed region(s), first at y=184; image 1440×1180 → 1440×1180
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 13 of 13 · Engine”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/engine/completed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: engine / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 13 changed region(s), first at y=184; image 960×1175 → 960×1175
  element div.demo:2>div.demo-bar:1>span.demo-progress:2 “Step 13 of 13 · Engine”: color rgb(86, 96, 108) → rgb(138, 146, 155); border-top-color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:1>button “Margaret onboards”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:2>button “Price”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  element ol.chapter-list>li:3>button “Dev's brief”: color rgb(86, 96, 108) → rgb(138, 146, 155)
  [confirmed] src/ui/tokens.css:46-46 — token --text-muted changed at src/ui/tokens.css:46; src/demo/demo.css:34 uses it for color on “.demo-progress”; color changed rgb(86, 96, 108) → rgb(138, 146, 155) (reverting this hunk alone makes the failing check pass)
## e2e: 208 failing journey(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --grep "every step passes axe's WCAG 2.1 AA checks"
  error: [desktop-1440x900] every step passes axe's WCAG 2.1 AA checks: Error: accessibility violations on “Experience shouldn't retire.”
  error: [min-960x640] every step passes axe's WCAG 2.1 AA checks: Error: accessibility violations on “Experience shouldn't retire.”
  [confirmed] src/ui/tokens.css:46-46 — src/ui/tokens.css changed; journeys failed after the change (reverting this hunk alone makes the failing check pass)
