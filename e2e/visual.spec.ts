import { expect, test } from "@playwright/test";
import os from "node:os";
import { collectDiagnostics } from "./diagnostics";
import { captureEvidence } from "./evidence";
import { installPreviewAgentStub } from "./previewAgentStub";
import { VISUAL_STATES } from "./visualStates";

const LOCALE = "en-US";
test.use({ locale: LOCALE, colorScheme: "light", reducedMotion: "reduce" });

// Session dates are two days after "now" (src/demo/state/dates.ts). A fixed clock keeps the
// booked-session screenshots stable; screens without dates render the same either way.
const CLOCK = new Date(2026, 10, 11, 15, 0, 0);

for (const s of VISUAL_STATES) {
  // The first three titles are the pilot's originals, kept so their history stays readable.
  const legacy = { welcome: "welcome", pricing: "pricing", "expert-matching": "expert-matching" } as Record<string, string>;
  const title = legacy[s.snapshot] ? `visual walkthrough: ${legacy[s.snapshot]}` : `visual walkthrough: ${s.screen} / ${s.state}`;

  test(title, async ({ page, browser }, testInfo) => {
    const manifest = {
      app: s.app,
      screen: s.screen,
      state: s.state,
      scenario: s.scenario,
      viewport: testInfo.project.name,
      locale: LOCALE,
      renderer: { browser: `${browser.browserType().name()} ${browser.version()}`, platform: process.platform, arch: process.arch, os: os.release() },
      commit: String(testInfo.config.metadata.commit ?? "unknown"),
      snapshot: `${s.snapshot}.png`,
      components: s.components,
      why: s.why,
    };
    testInfo.annotations.push({ type: "visual-state", description: `${s.app}/${s.screen}/${s.state}` });

    // Keep the footer version stable and render the normal scripted browser preview state.
    await installPreviewAgentStub(page, {
      agent_status: {
        state: "unavailable",
        model: null,
        detail: "The live agent runs only in the desktop app; this browser preview uses the scripted conversations.",
        fix: "Run bun run desktop to use it.",
      },
    });
    await page.clock.setFixedTime(CLOCK);
    const diagnostics = collectDiagnostics(page);

    await s.setup(page);

    const region = page.getByRole("region", { name: s.region, exact: true });
    await expect(region.getByRole("heading", { level: 2 }).first()).toBeVisible();
    if (s.heading) await expect(region.getByRole("heading", { level: 2, name: s.heading, exact: true })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    // Chapter clicks can leave hover styling and move focus down the page.
    await page.mouse.move(0, 0);
    await page.evaluate(async () => {
      await document.fonts.ready;
      window.scrollTo(0, 0);
    });

    // A validation message belongs to some states; anywhere else an alert is a failure.
    const alerts = await page.getByRole("alert").allTextContents();
    await diagnostics.resolveSources();
    await testInfo.attach("visual-state.json", { body: JSON.stringify({ ...manifest, alerts, diagnostics: diagnostics.all }, null, 2), contentType: "application/json" });
    // Element boxes and computed styles at the moment of capture, for screenshot-to-code tracing.
    await testInfo.attach("evidence.json", { body: JSON.stringify(await captureEvidence(page)), contentType: "application/json" });
    if (s.expectAlert) expect.soft(alerts.length, "expected a validation message").toBeGreaterThan(0);
    else expect.soft(alerts, "unexpected alert in this state").toEqual([]);
    expect.soft(diagnostics.unexpected(), "runtime errors while reaching this state").toEqual([]);

    await expect(page).toHaveScreenshot(`${s.snapshot}.png`, {
      fullPage: true,
      animations: "disabled",
      caret: "hide",
      scale: "css",
    });
  });
}
