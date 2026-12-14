## visual: walkthrough/profile/draft@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: profile / draft"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 4 changed region(s), first at y=776; image 1440×1948 → 1440×1948
  element ul.plain-list:1>li.competency:1>div.competency__source:3 “From the interview (line 6)”: color rgb(94, 104, 116) → rgb(14, 165, 164); border-top-color rgb(94, 104, 116) → rgb(14, 165, 164)
  element ul.plain-list:1>li.competency:2>div.competency__source:3 “From the interview (line 4)”: color rgb(94, 104, 116) → rgb(14, 165, 164); border-top-color rgb(94, 104, 116) → rgb(14, 165, 164)
  element ul.plain-list:1>li.competency:3>div.competency__source:3 “From: Supplier audit checklist.pdf”: color rgb(94, 104, 116) → rgb(14, 165, 164); border-top-color rgb(94, 104, 116) → rgb(14, 165, 164)
  element ul.plain-list:1>li.competency:4>div.competency__source:3 “From: Margaret Okafor CV.pdf”: color rgb(94, 104, 116) → rgb(14, 165, 164); border-top-color rgb(94, 104, 116) → rgb(14, 165, 164)
  [confirmed] src/demo/demo.css:367-367 — src/demo/demo.css:367 sets color on “.competency__source”, which matches this element; color changed rgb(94, 104, 116) → rgb(14, 165, 164) (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/profile/draft@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: profile / draft"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 4 changed region(s), first at y=776; image 960×1945 → 960×1945
  element ul.plain-list:1>li.competency:1>div.competency__source:3 “From the interview (line 6)”: color rgb(94, 104, 116) → rgb(14, 165, 164); border-top-color rgb(94, 104, 116) → rgb(14, 165, 164)
  element ul.plain-list:1>li.competency:2>div.competency__source:3 “From the interview (line 4)”: color rgb(94, 104, 116) → rgb(14, 165, 164); border-top-color rgb(94, 104, 116) → rgb(14, 165, 164)
  element ul.plain-list:1>li.competency:3>div.competency__source:3 “From: Supplier audit checklist.pdf”: color rgb(94, 104, 116) → rgb(14, 165, 164); border-top-color rgb(94, 104, 116) → rgb(14, 165, 164)
  element ul.plain-list:1>li.competency:4>div.competency__source:3 “From: Margaret Okafor CV.pdf”: color rgb(94, 104, 116) → rgb(14, 165, 164); border-top-color rgb(94, 104, 116) → rgb(14, 165, 164)
  [confirmed] src/demo/demo.css:367-367 — src/demo/demo.css:367 sets color on “.competency__source”, which matches this element; color changed rgb(94, 104, 116) → rgb(14, 165, 164) (reverting this hunk alone makes the failing check pass)
## e2e: 20 failing journey(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --grep "every step passes axe's WCAG 2.1 AA checks"
  error: [desktop-1440x900] every step passes axe's WCAG 2.1 AA checks: Error: accessibility violations on “Margaret's profile is live”
  error: [min-960x640] every step passes axe's WCAG 2.1 AA checks: Error: accessibility violations on “Margaret's profile is live”
  [confirmed] src/demo/demo.css:367-367 — src/demo/demo.css changed; journeys failed after the change (reverting this hunk alone makes the failing check pass)
