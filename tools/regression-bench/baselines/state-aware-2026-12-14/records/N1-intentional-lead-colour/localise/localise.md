## visual: walkthrough/start/default@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: welcome"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=368; image 1440×1296 → 1440×1296
  element div>div>p.lead:1 “Agely is an expert network where older people sell”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/start/default@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: welcome"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 4 changed region(s), first at y=368; image 960×1293 → 960×1293
  element div>div>p.lead:1 “Agely is an expert network where older people sell”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/interview/completed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: interview / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=448; image 1440×1698 → 1440×1698
  element div>div>p.lead “No forms. The agent interviews Margaret about her ”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/interview/completed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: interview / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=448; image 960×1695 → 960×1695
  element div>div>p.lead “No forms. The agent interviews Margaret about her ”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/price/suggested-unconfirmed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=448; image 1440×1481 → 1440×1481
  element div>div>p.lead “The agent suggests a price per 15 minutes. Margare”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/price/suggested-unconfirmed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: pricing"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=448; image 960×1505 → 960×1505
  element div>div>p.lead “The agent suggests a price per 15 minutes. Margare”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/briefChat/completed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: briefChat / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=448; image 1440×1430 → 1440×1430
  element div>div>p.lead “Dev talks to his buyer's agent, which turns a busi”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/briefChat/completed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: briefChat / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=448; image 960×1428 → 960×1428
  element div>div>p.lead “Dev talks to his buyer's agent, which turns a busi”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/default@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / default"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=448; image 1440×1019 → 1440×1019
  element div>div>p.lead:1 “The two of them agree the details. Nothing is book”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/default@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / default"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=448; image 960×1016 → 960×1016
  element div>div>p.lead:1 “The two of them agree the details. Nothing is book”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/out-of-range-after-send@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / out-of-range-after-send"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=448; image 1440×1090 → 1440×1090
  element div>div>p.lead:1 “The two of them agree the details. Nothing is book”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/out-of-range-after-send@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / out-of-range-after-send"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=448; image 960×1087 → 960×1087
  element div>div>p.lead:1 “The two of them agree the details. Nothing is book”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/declined@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: proposal / declined"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=448; image 1440×1098 → 1440×1098
  element div>div>p.lead:1 “The two of them agree the details. Nothing is book”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/proposal/declined@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: proposal / declined"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=448; image 960×1095 → 960×1095
  element div>div>p.lead:1 “The two of them agree the details. Nothing is book”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/debrief/completed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: debrief / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=448; image 1440×1464 → 1440×1464
  element div>div>p.lead “The session with Dev has happened. The agent asks ”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/debrief/completed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: debrief / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=448; image 960×1461 → 960×1461
  element div>div>p.lead “The session with Dev has happened. The agent asks ”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/workflow/proposed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: workflow / proposed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=512; image 1440×1285 → 1440×1285
  element div>div>p.lead:2 “The agent wrote this from Margaret's debrief. It b”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/workflow/proposed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: workflow / proposed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=512; image 960×1282 → 960×1282
  element div>div>p.lead:2 “The agent wrote this from Margaret's debrief. It b”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/engine/completed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: engine / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 1 changed region(s), first at y=448; image 1440×1180 → 1440×1180
  element div>div>p.lead “Every session teaches the engine how Margaret thin”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/engine/completed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: engine / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 2 changed region(s), first at y=448; image 960×1175 → 960×1175
  element div>div>p.lead “Every session teaches the engine how Margaret thin”: color rgb(86, 96, 108) → rgb(27, 36, 48); border-top-color rgb(86, 96, 108) → rgb(27, 36, 48)
  [confirmed] src/demo/demo.css:131-131 — src/demo/demo.css:131 sets color on “.lead”, which matches this element; color changed rgb(86, 96, 108) → rgb(27, 36, 48) (reverting this hunk alone makes the failing check pass)
