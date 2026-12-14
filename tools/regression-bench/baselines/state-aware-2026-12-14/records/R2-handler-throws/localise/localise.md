## visual: walkthrough/session/held-payment-released@desktop-1440x900
Root cause: confirmed · severity high · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: session / held-payment-released"
  error: Error: runtime errors while reaching this state
  runtime pageerror: TypeError: Cannot read properties of undefined (reading 'track') @ src/demo/screens/SessionScreen.tsx:51
  [confirmed] src/demo/screens/SessionScreen.tsx:51-51 — pageerror “TypeError: Cannot read properties of undefined (reading 'track')” maps through the source map to src/demo/screens/SessionScreen.tsx:51, inside changed lines 51–51 (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/session/held-payment-released@min-960x640
Root cause: confirmed · severity high · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: session / held-payment-released"
  error: Error: runtime errors while reaching this state
  runtime pageerror: TypeError: Cannot read properties of undefined (reading 'track') @ src/demo/screens/SessionScreen.tsx:51
  [confirmed] src/demo/screens/SessionScreen.tsx:51-51 — pageerror “TypeError: Cannot read properties of undefined (reading 'track')” maps through the source map to src/demo/screens/SessionScreen.tsx:51, inside changed lines 51–51 (reverting this hunk alone makes the failing check pass)
