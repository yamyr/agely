// Runs only the evidence probe, with the same browser projects and dev server command as the
// repository's playwright.config.ts at v0.2.1. Kept separate so a historical revision's own
// config, fixtures and test list stay untouched.
import process from "node:process";
import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? "1497");
const url = `http://localhost:${port}`;

export default defineConfig({
  testDir: "regression-probe",
  testMatch: "probe.pw.ts",
  outputDir: "test-results/regression-probe",
  reporter: [["list"]],
  workers: 2,
  use: { baseURL: url, trace: "off" },
  projects: [
    { name: "desktop-1440x900", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "min-960x640", use: { ...devices["Desktop Chrome"], viewport: { width: 960, height: 640 } } },
  ],
  webServer: {
    command: `bun run dev --port ${port} --strictPort`,
    url,
    reuseExistingServer: false,
    stdout: "pipe",
  },
});
