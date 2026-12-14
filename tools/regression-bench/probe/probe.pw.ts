// Cross-revision evidence probe. It is copied into a disposable worktree and run there with
// probe.config.ts. It must stay self-contained (no imports from e2e/) so the same file runs
// unchanged against historical revisions whose helpers and fixtures differ.
//
// Value: protects=a like-for-like record of every walkthrough step across revisions;
// fails_when=the walk cannot reach 13 distinct steps; why_new=the visual pilot covers 3 screens
// and the a11y suite stops at the first violating step; seam=none (public controls only);
// no_claim=it records findings and never judges whether a difference is a defect.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const OUT = process.env.PROBE_OUT ?? path.resolve("probe-output");
const CHAPTERS = ["Margaret onboards", "Price", "Dev's brief", "Match", "Book & pay", "Debrief", "Engine"];
// [chapter to jump to, steps before it that are not a chapter start]; same walk as e2e/helpers.ts.
const LATER: readonly (readonly [string, number])[] = [["Price", 1], ["Match", 1], ["Debrief", 2], ["Engine", 1]];

test.use({ locale: "en-US", colorScheme: "light", reducedMotion: "reduce" });

test("probe every walkthrough step", async ({ page }, info) => {
  const dir = path.join(OUT, info.project.name);
  mkdirSync(dir, { recursive: true });
  const runtime: { kind: string; text: string; step: string }[] = [];
  let current = "load";
  page.on("pageerror", (e) => runtime.push({ kind: "pageerror", text: `${e.name}: ${e.message}`, step: current }));
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") runtime.push({ kind: `console.${m.type()}`, text: m.text(), step: current });
  });
  page.on("requestfailed", (r) => runtime.push({ kind: "requestfailed", text: `${r.method()} ${r.url()}`, step: current }));

  const steps: unknown[] = [];
  const visit = async (via: string): Promise<void> => {
    const heading = (await page.locator("h2").first().textContent())?.trim() ?? "untitled step";
    current = heading;
    await page.mouse.move(0, 0);
    await page.evaluate(async () => {
      await document.fonts.ready;
      window.scrollTo(0, 0);
    });
    const id = String(steps.length).padStart(2, "0");
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const small = await page.evaluate(() => {
      const found: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>("body *")) {
        if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const size = Number.parseFloat(getComputedStyle(el).fontSize);
        if (size < 16) found.push(`${el.tagName.toLowerCase()} ${size}px “${el.textContent?.trim().slice(0, 40)}”`);
      }
      return found;
    });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    await page.screenshot({
      path: path.join(dir, `${id}.png`),
      fullPage: true,
      animations: "disabled",
      caret: "hide",
      scale: "css",
      // The footer shows the package version, which differs on every release.
      mask: [page.locator(".app-footer")],
    });
    steps.push({
      id,
      heading,
      via,
      axe: axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(" ")) })),
      smallText: small,
      horizontalOverflow: overflow,
    });
  };

  const chapters = page.getByRole("navigation", { name: "Chapters" });
  await page.goto("/");
  await expect(page.locator("h2").first()).toBeVisible();
  await visit("start");
  for (const chapter of CHAPTERS) {
    await chapters.getByRole("button", { name: chapter, exact: true }).click();
    await visit(`chapter ${chapter}`);
  }
  for (const [chapter, backs] of LATER) {
    await chapters.getByRole("button", { name: chapter, exact: true }).click();
    for (let i = 0; i < backs; i += 1) {
      await page.getByRole("button", { name: "Back", exact: true }).click();
      await visit(`back ${i + 1} from ${chapter}`);
    }
  }
  writeFileSync(path.join(dir, "probe.json"), JSON.stringify({ project: info.project.name, steps, runtime }, null, 2));
  // Guards the guard: a broken walk must not produce a short, quietly "clean" record.
  expect(new Set(steps.map((s) => (s as { heading: string }).heading)).size).toBe(13);
});
