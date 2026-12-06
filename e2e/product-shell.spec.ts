import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";

// The product shell on stand-ins (spec 004): sign-in with an on-screen code, role choice,
// persistence across a reload, honest labels and the Older Adults First checks.

async function audit(page: Page, where: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), `accessibility on ${where}`).toEqual([]);
  const tooSmall = await page.evaluate(() =>
    Array.from(document.body.querySelectorAll<HTMLElement>("*"))
      .filter((el) => Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "") && el.offsetParent !== null)
      .filter((el) => Number.parseFloat(getComputedStyle(el).fontSize) < 16)
      .map((el) => `${el.tagName}.${el.className}`),
  );
  expect(tooSmall, `text below 16px on ${where}`).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `overflow on ${where}`).toBeLessThanOrEqual(0);
}

async function signIn(page: Page, email: string): Promise<void> {
  await page.getByLabel("Your email address").fill(email);
  await page.getByRole("button", { name: "Send me a code" }).click();
  const code = await page.locator(".stand-in__code strong").innerText();
  await page.getByLabel("Six-digit code").fill(code);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("a person signs in with a stand-in code, chooses a role, and is still signed in after a reload", async ({ page }) => {
  await page.goto("/#/app");
  await expect(page.getByText(/try-out version of Agely/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sign in to try Agely" })).toBeVisible();
  await audit(page, "sign-in");

  await page.getByLabel("Your email address").fill("not-an-email");
  await page.getByRole("button", { name: "Send me a code" }).click();
  await expect(page.getByRole("alert")).toContainText("doesn't look like an email address");

  await page.getByLabel("Your email address").fill("Ruth@Example.com");
  await page.getByRole("button", { name: "Send me a code" }).click();
  await expect(page.locator(".stand-in").getByText(/a real version would email this code/)).toBeVisible();
  await audit(page, "code");

  await page.getByLabel("Six-digit code").fill("000000x");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toContainText("That code isn't right");

  const code = await page.locator(".stand-in__code strong").innerText();
  expect(code).toMatch(/^\d{6}$/);
  await page.getByLabel("Six-digit code").fill(code);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByRole("heading", { name: "How do you want to use Agely?" })).toBeVisible();
  await expect(page.getByText("Signed in as ruth@example.com")).toBeVisible();
  await audit(page, "role choice");

  await page.getByRole("button", { name: "Continue as an expert" }).click();
  await expect(page.getByText("acting as an expert")).toBeVisible();

  await expect(page).toHaveURL(/#\/app\/home$/);
  await page.reload();
  await expect(page.getByText("Signed in as ruth@example.com, acting as an expert.")).toBeVisible();

  await page.getByRole("navigation", { name: "Your Agely" }).getByRole("link", { name: "Account" }).click();
  await expect(page).toHaveURL(/#\/app\/account$/);
  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
  await expect(page.getByText("an expert", { exact: true })).toBeVisible();
  await audit(page, "account");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to try Agely" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sign in to try Agely" })).toBeVisible();
});

test("the same address gets the same account and role back, whatever its case", async ({ page }) => {
  await page.goto("/#/app");
  await signIn(page, "sam@example.com");
  await page.getByRole("button", { name: "Continue as a buyer" }).click();
  await expect(page.getByText("acting as a buyer")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();

  await signIn(page, "SAM@example.com");
  await expect(page.getByText("Signed in as sam@example.com, acting as a buyer.")).toBeVisible();
});

test("an expired sign-in code can be replaced without entering the email again", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-14T00:00:00Z"));
  await page.goto("/?lang=en#/app");
  await page.getByLabel("Your email address").fill("ruth@example.com");
  await page.getByRole("button", { name: "Send me a code" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Enter your code" })).toBeFocused();
  const codeField = page.getByLabel("Six-digit code");
  await codeField.fill(await page.locator(".stand-in__code strong").innerText());
  await page.clock.setFixedTime(new Date("2026-11-14T00:11:00Z"));
  await page.getByRole("button", { name: "Sign in", exact: true }).press("Enter");
  await expect(page.getByRole("alert")).toContainText("That code has expired");

  await page.getByRole("button", { name: "Send me a code" }).press("Enter");
  await expect(page.getByText("We made a six-digit code for ruth@example.com.")).toBeVisible();
  await expect(codeField).toBeEmpty();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Enter your code" })).toBeFocused();
  await codeField.fill(await page.locator(".stand-in__code strong").innerText());
  await page.getByRole("button", { name: "Sign in", exact: true }).press("Enter");
  await expect(page.getByRole("heading", { name: "How do you want to use Agely?" })).toBeFocused();
});

test("every service says it is a stand-in, on every state of the shell", async ({ page }) => {
  await page.goto("/#/app");
  const services = page.getByRole("region", { name: "What is connected" });
  for (const state of ["signed out", "signed in"]) {
    for (const [service, label] of [["sign-in", "Stand-in sign-in"], ["storage", "Stand-in storage"], ["agent", "Stand-in agent"], ["payments", "Stand-in payments: no money has moved"], ["meetings", "Stand-in meeting link"]] as const) {
      await expect(services.locator(`li[data-stand-in="${service}"]`), `${label} when ${state}`).toContainText(label);
    }
    await expect(services.getByRole("listitem").filter({ hasText: /^Voice:/ }), `voice status when ${state}`).toContainText(/Browser speech is ready|Stand-in voice/);
    if (state === "signed out") await signIn(page, "ruth@example.com");
  }
});

test("the walkthrough is still the default and links to the product", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Demo — scripted data")).toBeVisible();
  await page.getByRole("link", { name: "Try the product" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to try Agely" })).toBeVisible();
  await page.getByRole("link", { name: "Back to the walkthrough" }).click();
  await expect(page.getByText("Demo — scripted data")).toBeVisible();
  // The walkthrough stores nothing (FR-023).
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("agely.product")))).toEqual([]);
});

test("an address a person may not open takes them somewhere they may", async ({ page }) => {
  // Signed out, every product address is sign-in.
  await page.goto("/#/app/account");
  await expect(page.getByRole("heading", { name: "Sign in to try Agely" })).toBeVisible();
  await expect(page).toHaveURL(/#\/app$/);

  await signIn(page, "ruth@example.com");
  await expect(page).toHaveURL(/#\/app\/home$/);

  // Signed in, an address that does not exist is home, and sign-in is not shown again.
  await page.goto("/#/app/no-such-page");
  await expect(page).toHaveURL(/#\/app\/home$/);
  await page.goto("/#/app");
  await expect(page.getByRole("heading", { name: "How do you want to use Agely?" })).toBeVisible();
  await expect(page).toHaveURL(/#\/app\/home$/);
});
