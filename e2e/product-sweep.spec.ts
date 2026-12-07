import { type Page, expect, test } from "@playwright/test";
import { ROUTE_NAMES, type RouteName } from "../src/product/routes";
import { productAudit, seedBoardProfiles } from "./productHelpers";

type Service = "board" | "agent" | "voice";

const DEPENDS_ON: Record<RouteName, readonly Exclude<Service, "voice">[]> = {
  board: ["board"],
  post: ["agent"],
  review: [],
  profile: [],
  edit: [],
};

const visited = new Set<RouteName>();

async function check(page: Page, route: RouteName): Promise<void> {
  await expect(page.getByText(/Free public message board/), `public notice on ${route}`).toBeVisible();
  const services = page.getByRole("region", { name: "What is connected" });
  for (const [service, label] of [
    ["board", "Stand-in board"],
    ["agent", "Stand-in agent"],
  ] as const) {
    await expect(services.locator(`li[data-stand-in="${service}"]`), `${label} listed on ${route}`).toContainText(label);
  }
  await expect(services.getByText(/Voice:/), `Voice status listed on ${route}`).toBeVisible();
  for (const service of DEPENDS_ON[route]) {
    await expect(page.locator(`.demo-stage [data-stand-in="${service}"]`).first(), `${service} stand-in labelled on ${route}`).toBeVisible();
  }

  await productAudit(page, route);

  for (let i = 0; i < 14; i += 1) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (el === null || el === document.body) return null;
      return {
        label: (el.textContent ?? el.getAttribute("aria-label") ?? el.id).trim().slice(0, 40),
        outline: getComputedStyle(el).outlineStyle,
      };
    });
    if (focused !== null) expect(focused.outline, `no focus ring on “${focused.label}” (${route})`).not.toBe("none");
  }
  visited.add(route);
}

test("keyboard focus follows board navigation and keeps focus on language changes", async ({ page }) => {
  await seedBoardProfiles(page);
  await page.goto("/?lang=en#/app");
  await expect(page.getByRole("heading", { name: "Free message board" })).toBeVisible();

  const postLink = page.getByRole("navigation", { name: "Message board" }).getByRole("link", { name: "Share your experience" });
  await postLink.press("Enter");
  const postHeading = page.getByRole("heading", { name: "Tell us about your work" });
  await expect(postHeading).toBeFocused();
  await expect(postHeading).toHaveCSS("outline-style", "solid");

  const language = page.locator("#language");
  await language.focus();
  await language.selectOption("fr");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(language).toBeFocused();
  await language.selectOption("en");

  await page.goBack();
  await expect(page.getByRole("heading", { name: "Free message board" })).toBeFocused();
});

test("every board route is honest and meets the Older Adults First rules", async ({ page }) => {
  test.setTimeout(180_000);
  await seedBoardProfiles(page);
  await page.goto("/#/app");
  await expect(page.getByRole("heading", { name: "Free message board" })).toBeVisible();
  await check(page, "board");

  await page.getByRole("link", { name: "Share your experience" }).first().click();
  await expect(page.getByRole("heading", { name: "Tell us about your work" })).toBeVisible();
  await check(page, "post");

  await page.getByLabel("Your name").fill("Ruth Adeyemi");
  await page.getByRole("button", { name: "That's my name" }).click();
  for (const reply of [
    "I was a hospital pharmacist for 38 years.",
    "Staff scheduling and dealing with vendors.",
    "I passed a hard audit after fixing our process.",
    "Leeds, England",
  ]) {
    await page.getByRole("button", { name: reply, exact: true }).click();
  }
  await expect(page.getByRole("heading", { name: "Review your profile" })).toBeVisible();
  await check(page, "review");

  await page.getByRole("button", { name: "Post my profile to the board" }).click();
  await expect(page.getByRole("heading", { name: "Ruth Adeyemi" })).toBeVisible();
  await check(page, "profile");

  await page.getByRole("link", { name: "Edit my profile" }).click();
  await expect(page.getByRole("heading", { name: "Edit your profile" })).toBeVisible();
  await check(page, "edit");

  expect([...visited].sort(), "every route in src/product/routes.ts is covered by this sweep").toEqual([...ROUTE_NAMES].sort());
});
