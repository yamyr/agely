import { execFileSync } from "node:child_process";
import { defineConfig } from "@playwright/test";
import browserConfig from "./playwright.config";

// Recorded in each state's manifest entry so a screenshot can be traced to the code it shows.
function commit(): string {
  if (process.env.GIT_COMMIT) return process.env.GIT_COMMIT;
  try {
    const sha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    const dirty = execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim() !== "";
    return dirty ? `${sha}+dirty` : sha;
  } catch {
    return "unknown";
  }
}

export default defineConfig(browserConfig, {
  testMatch: "**/visual.spec.ts",
  testIgnore: [],
  outputDir: "test-results/visual",
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report/visual" }]],
  snapshotPathTemplate: "{testDir}/visual-baselines/{platform}/{projectName}/{arg}{ext}",
  // A missing reference must fail. Creating or replacing one is an explicit review action.
  updateSnapshots: "none",
  expect: { toHaveScreenshot: { threshold: 0, maxDiffPixels: 0 } },
  metadata: { commit: commit() },
});
