import { expect, test } from "@playwright/test";
import { createTranslator, LOCALES, type Locale } from "../site/i18n/core.js";
import { installPreviewAgentStub } from "./previewAgentStub";
import { productAudit, seedBoardProfiles } from "./productHelpers";

test("every advertised language can open the localized free message board", async ({ page }) => {
  const english = "Free message board";
  for (const { id } of LOCALES) {
    const heading = createTranslator(id)(english);
    if (id !== "en") expect(heading, id).not.toBe(english);
    await page.goto(`/?lang=${id}#/app`);
    await expect(page.locator("html")).toHaveAttribute("lang", id);
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    await expect(page.locator("select[name=language]")).toHaveValue(id);
  }
});

test("a browser agent fixture preserves a direct message board address", async ({ page }) => {
  await installPreviewAgentStub(page);
  await page.goto("/?lang=en#/app");
  await expect(page.getByRole("heading", { name: "Free message board" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to the walkthrough" })).toBeVisible();
});

for (const locale of ["fr", "ta"] as const satisfies readonly Locale[]) {
  test(`${locale} guided interview translates suggestions and keeps authored edits across language changes`, async ({ page }) => {
    await seedBoardProfiles(page);
    await page.goto("/?lang=en#/app/post");
    await page.getByRole("combobox", { name: "Language" }).selectOption(locale);
    const t = createTranslator(locale);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);

    await page.getByLabel(t("Your name")).fill("Margaret Okafor");
    await page.getByRole("button", { name: t("That's my name") }).click();

    const suggestedWork = "I ran procurement for a manufacturer for 34 years.";
    expect(t(suggestedWork)).not.toBe(suggestedWork);
    for (const source of [
      suggestedWork,
      "Choosing suppliers and negotiating the contracts.",
      "I renegotiated a contract so we owned our tooling.",
      "Columbus, Ohio",
    ]) {
      await page.getByRole("button", { name: t(source), exact: true }).click();
    }

    await expect(page.getByRole("heading", { name: t("Review your profile") })).toBeVisible();
    const headline = page.getByLabel(t("Short headline"));
    const customHeadline = "Custom multilingual procurement mentoring";
    await headline.fill(customHeadline);

    await page.getByRole("combobox", { name: t("Language") }).selectOption("en");
    await expect(page.getByLabel("Short headline")).toHaveValue(customHeadline);
    await page.getByRole("combobox", { name: "Language" }).selectOption(locale);
    await expect(page.getByLabel(t("Short headline"))).toHaveValue(customHeadline);
    await productAudit(page, `${locale} draft review`);

    await page.getByRole("button", { name: t("Post my profile to the board") }).click();
    await expect(page.getByRole("heading", { name: "Margaret Okafor" })).toBeVisible();
  });
}

test("browser back keeps the selected language in the message board URL", async ({ page }) => {
  await page.goto("/?lang=en#/app");
  await page.getByRole("link", { name: "Share your experience" }).first().click();
  await expect(page).toHaveURL(/\?lang=en#\/app\/post$/);
  await page.getByRole("combobox", { name: "Language" }).selectOption("fr");
  await expect(page).toHaveURL(/\?lang=fr#\/app\/post$/);
  await page.goBack();
  await expect(page).toHaveURL(/\?lang=fr#\/app$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await page.goForward();
  await expect(page).toHaveURL(/\?lang=fr#\/app\/post$/);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
});

for (const blocked of ["access", "reads", "writes"] as const) {
  test(`blocked storage ${blocked} leaves a localized way back to the walkthrough`, async ({ page }) => {
    await page.addInitScript((mode) => {
      const block = () => {
        throw new DOMException("Storage blocked by test", "SecurityError");
      };
      if (mode === "access") Object.defineProperty(window, "localStorage", { get: block });
      else if (mode === "reads") Storage.prototype.getItem = block;
      else Storage.prototype.setItem = block;
    }, blocked);
    await page.goto("/?lang=fr#/app");
    const t = createTranslator("fr");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.getByRole("heading", { name: "Le stockage du navigateur est indisponible" })).toBeVisible();
    await expect(
      page.getByText(
        t(
          "Agely needs browser storage to keep this stand-in board on your device. Allow site data in your browser settings, then reload this page.",
        ),
      ),
    ).toBeVisible();
    await page.getByRole("link", { name: t("Back to the walkthrough") }).click();
    await expect(page.getByRole("heading", { name: t("Experience shouldn't retire.") })).toBeVisible();
    await expect(page).toHaveURL(/\?lang=fr#\/$/);
  });
}
