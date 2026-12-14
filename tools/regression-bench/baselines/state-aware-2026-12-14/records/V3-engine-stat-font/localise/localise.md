## visual: walkthrough/engine/completed@desktop-1440x900
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: engine / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=552; image 1440×1180 → 1440×1180
  element div.stat-row:1>div.stat:1>span.stat__value:1 “1”: font-family Fraunces, Georgia, "Times New Roman", serif → system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif
  element div.stat-row:1>div.stat:2>span.stat__value:1 “1”: font-family Fraunces, Georgia, "Times New Roman", serif → system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif
  element div.stat-row:1>div.stat:3>span.stat__value:1 “$150”: font-family Fraunces, Georgia, "Times New Roman", serif → system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif
  [confirmed] src/demo/demo.css:228-228 — src/demo/demo.css:228 sets font-family on “.stat__value”, which matches this element; font-family changed Fraunces, Georgia, "Times New Roman", serif → system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/engine/completed@min-960x640
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: engine / completed"
  error: Error: expect(page).toHaveScreenshot(expected) failed
  pixels: 3 changed region(s), first at y=552; image 960×1175 → 960×1175
  element div.stat-row:1>div.stat:1>span.stat__value:1 “1”: font-family Fraunces, Georgia, "Times New Roman", serif → system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif
  element div.stat-row:1>div.stat:2>span.stat__value:1 “1”: font-family Fraunces, Georgia, "Times New Roman", serif → system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif
  element div.stat-row:1>div.stat:3>span.stat__value:1 “$150”: font-family Fraunces, Georgia, "Times New Roman", serif → system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif
  [confirmed] src/demo/demo.css:228-228 — src/demo/demo.css:228 sets font-family on “.stat__value”, which matches this element; font-family changed Fraunces, Georgia, "Times New Roman", serif → system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif (reverting this hunk alone makes the failing check pass)
