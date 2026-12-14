import { expect, test } from "@playwright/test";
import { jumpTo } from "./helpers";
import { installPreviewAgentStub } from "./previewAgentStub";

test.use({ locale: "en-US", colorScheme: "light", reducedMotion: "reduce" });

const screens = [
  { id: "welcome", region: "Meet Margaret and Dev", chapter: null },
  { id: "pricing", region: "Margaret sets her price", chapter: "Price" },
  { id: "expert-matching", region: "Agely finds a match", chapter: "Match" },
] as const;

for (const { id, region, chapter } of screens) {
  test(`visual walkthrough: ${id}`, async ({ page }) => {
    // Keep the footer version stable and render the normal scripted browser preview state.
    await installPreviewAgentStub(page, {
      agent_status: {
        state: "unavailable",
        model: null,
        detail: "The live agent runs only in the desktop app; this browser preview uses the scripted conversations.",
        fix: "Run bun run desktop to use it.",
      },
    });

    if (chapter === null) {
      await page.goto("/");
      await expect(page.getByRole("heading", { name: "Live agent: off in the browser preview" })).toBeVisible();
    } else {
      await jumpTo(page, chapter);
    }

    await expect(page.getByRole("region", { name: region, exact: true }).getByRole("heading", { level: 2 })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    // Chapter clicks can leave hover styling and move focus down the page.
    await page.mouse.move(0, 0);
    await page.evaluate(async () => {
      await document.fonts.ready;
      window.scrollTo(0, 0);
    });

    await expect(page).toHaveScreenshot(`${id}.png`, {
      fullPage: true,
      animations: "disabled",
      caret: "hide",
      scale: "css",
    });
  });
}
