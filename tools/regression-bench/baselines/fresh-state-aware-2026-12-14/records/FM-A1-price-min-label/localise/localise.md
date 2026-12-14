## e2e: 4 failing journey(s)
Root cause: confirmed · severity medium · confidence high
Reproduce: bunx playwright test --grep "explains a price range whose minimum is above its maximum"
  error: [desktop-1440x900] explains a price range whose minimum is above its maximum: Test timeout of 30000ms exceeded.
  error: [min-960x640] explains a price range whose minimum is above its maximum: Test timeout of 30000ms exceeded.
  [confirmed] src/demo/screens/PriceScreen.tsx:43-43 — src/demo/screens/PriceScreen.tsx changed; journeys failed after the change (reverting this hunk alone makes the failing check pass)
