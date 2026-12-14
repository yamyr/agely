## visual: walkthrough/workflow/proposed@desktop-1440x900
Root cause: confirmed · severity low · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project desktop-1440x900 --grep "visual walkthrough: workflow / proposed"
  error: Error: runtime errors while reaching this state
  runtime console.error: Each child in a list should have a unique "key" prop.%s%s See https://react.dev/link/warning-keys for more information. 

Check the render m
  [confirmed] src/demo/screens/WorkflowScreen.tsx:10-10 — React names Section in “Each child in a list should have a unique "key" prop.%s%s See https://react.dev/…”; src/demo/screens/WorkflowScreen.tsx defines it and changed at 10 (reverting this hunk alone makes the failing check pass)
## visual: walkthrough/workflow/proposed@min-960x640
Root cause: confirmed · severity low · confidence high
Reproduce: bunx playwright test --config playwright.visual.config.ts --project min-960x640 --grep "visual walkthrough: workflow / proposed"
  error: Error: runtime errors while reaching this state
  runtime console.error: Each child in a list should have a unique "key" prop.%s%s See https://react.dev/link/warning-keys for more information. 

Check the render m
  [confirmed] src/demo/screens/WorkflowScreen.tsx:10-10 — React names Section in “Each child in a list should have a unique "key" prop.%s%s See https://react.dev/…”; src/demo/screens/WorkflowScreen.tsx defines it and changed at 10 (reverting this hunk alone makes the failing check pass)
