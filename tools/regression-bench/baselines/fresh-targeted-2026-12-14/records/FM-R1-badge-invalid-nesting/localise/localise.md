## visual: walkthrough/price/suggested-unconfirmed@desktop-1440x900
Root cause: possible · severity low · confidence low
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: pricing"
  error: Error: runtime errors while reaching this state
  runtime console.error: In HTML, %s cannot be a descendant of <%s>.
This will cause a hydration error.%s <div> p 

  ...
    <I18nProvider>
      <App>
        <div
  [possible] src/demo/screens/PriceScreen.tsx:62-62 — src/demo/screens/PriceScreen.tsx renders walkthrough/price/suggested-unconfirmed@desktop-1440x900 and changed (the check still fails with this hunk reverted)
  [possible] src/demo/screens/PriceScreen.tsx:64-64 — src/demo/screens/PriceScreen.tsx renders walkthrough/price/suggested-unconfirmed@desktop-1440x900 and changed (the check still fails with this hunk reverted)
## visual: walkthrough/price/suggested-unconfirmed@min-960x640
Root cause: possible · severity low · confidence low
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: pricing"
  error: Error: runtime errors while reaching this state
  runtime console.error: In HTML, %s cannot be a descendant of <%s>.
This will cause a hydration error.%s <div> p 

  ...
    <I18nProvider>
      <App>
        <div
  [possible] src/demo/screens/PriceScreen.tsx:62-62 — src/demo/screens/PriceScreen.tsx renders walkthrough/price/suggested-unconfirmed@min-960x640 and changed (the check still fails with this hunk reverted)
  [possible] src/demo/screens/PriceScreen.tsx:64-64 — src/demo/screens/PriceScreen.tsx renders walkthrough/price/suggested-unconfirmed@min-960x640 and changed (the check still fails with this hunk reverted)
