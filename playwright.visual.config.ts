import { defineConfig } from "@playwright/test";
import browserConfig from "./playwright.config";

export default defineConfig(browserConfig, {
  testMatch: "**/visual.spec.ts",
  testIgnore: [],
  outputDir: "test-results/visual",
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report/visual" }]],
  snapshotPathTemplate: "{testDir}/visual-baselines/{platform}/{projectName}/{arg}{ext}",
  // A missing reference must fail. Creating or replacing one is an explicit review action.
  updateSnapshots: "none",
  expect: { toHaveScreenshot: { threshold: 0, maxDiffPixels: 0 } },
});
