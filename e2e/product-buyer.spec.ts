import { type Page, expect, test } from "@playwright/test";
import { createTranslator } from "../site/i18n/core.js";
import { productAudit, productSignIn, seedExperts, setProfileState } from "./productHelpers";

// Spec 004, story 2: a buyer is matched with real experts.

async function describeProblem(page: Page, problem: string, length = "30 minutes", budget = "$50 to $100"): Promise<void> {
  await page.getByRole("button", { name: problem, exact: true }).click();
  await page.getByRole("button", { name: length, exact: true }).click();
  await page.getByRole("button", { name: budget, exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await seedExperts(page);
  await page.goto("/#/app");
  await productSignIn(page, "sam@example.com");
  await page.getByRole("button", { name: "Continue as a buyer" }).click();
});

test("a buyer can repair a missing saved budget without losing the brief or reusing a stale match", async ({ page }) => {
  const problem = "I'm about to sign with a contract manufacturer for the first time.";
  await page.getByRole("link", { name: "Describe my problem" }).click();
  await describeProblem(page, problem);
  const confirm = page.getByRole("button", { name: "Confirm my brief" });
  await confirm.press("Enter");
  const matched = page.getByRole("heading", { name: "Agely matched you with Ruth Adeyemi" });
  await expect(matched).toBeVisible();
  await page.evaluate(() => {
    const key = "agely.product.v1";
    const data = JSON.parse(localStorage.getItem(key)!);
    const [id] = Object.keys(data.brief);
    delete data.brief[id].budget;
    localStorage.setItem(key, JSON.stringify(data));
  });

  await page.reload();
  await expect(page.getByRole("alert")).toContainText("Enter two whole US dollar amounts for your budget");
  await expect(page.getByRole("link", { name: "Propose a session" })).toHaveCount(0);
  await page.getByRole("link", { name: "Change my brief" }).press("Enter");
  await expect(page.locator("#brief-problem")).toHaveValue(problem);
  await expect(page.locator("#brief-min")).toHaveValue("");
  await expect(page.locator("#brief-max")).toHaveValue("");
  await expect(page.getByRole("link", { name: "See my match" })).toHaveCount(0);
  await page.locator("#brief-min").fill("50");
  await page.locator("#brief-max").fill("100");
  await confirm.press("Enter");
  await expect(matched).toBeVisible();
});

test("a buyer can correct a French budget that uses fractional amounts", async ({ page }) => {
  await page.locator("#language").selectOption("fr");
  const t = createTranslator("fr");
  await page.getByRole("link", { name: t("Describe my problem") }).click();
  await page.getByRole("button", { name: t("I'm about to sign with a contract manufacturer for the first time."), exact: true }).click();

  async function give(text: string) {
    const closedTypingPanel = page.locator("details:not([open])").getByText(t("Or type your answer"), { exact: true });
    if (await closedTypingPanel.isVisible()) await closedTypingPanel.click();
    await page.getByRole("textbox", { name: t("Your answer") }).fill(text);
    await page.getByRole("button", { name: t("Send my answer"), exact: true }).click();
  }

  await give("1 h 30 min");
  await give("50,20 $US à 100,50 $US");
  await expect(page.getByRole("alert")).toHaveText(t("Enter two whole US dollar amounts for your budget, such as 50 to 100."));
  await expect(page.getByText("1 h 30 min", { exact: true })).toBeVisible();
  await give("1\u202f500 $US à 2\u202f400 $US");
  await expect(page.locator("#brief-units")).toHaveValue("6");
  await expect(page.locator("#brief-min")).toHaveValue("1500");
  await expect(page.locator("#brief-max")).toHaveValue("2400");
});

test("the buyer's keyboard focus follows the questions and the brief review", async ({ page }) => {
  await page.getByRole("link", { name: "Describe my problem" }).click();
  await page.getByRole("button", { name: "I'm about to sign with a contract manufacturer for the first time." }).press("Enter");
  await expect(page.getByText("How much time do you need?", { exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "15 minutes", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "What is your budget per 15 minutes?" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "$40 to $70", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Your brief", exact: true })).toBeFocused();
  await expect(page.getByRole("button", { name: "Confirm my brief" })).toBeVisible();
});

test("a buyer describes a problem, confirms the brief, and sees who fits and why", async ({ page }) => {
  // A whole journey with an accessibility audit at every step: allow three times the usual time.
  test.slow();
  await expect(page.getByRole("heading", { name: "What to do next" })).toBeVisible();
  await productAudit(page, "buyer home");
  await page.getByRole("link", { name: "Describe my problem" }).click();
  await expect(page).toHaveURL(/#\/app\/buyer\/brief$/);
  await expect(page.locator(".stand-in").getByText(/Stand-in agent/)).toBeVisible();
  await productAudit(page, "brief conversation");
  await describeProblem(page, "I'm about to sign with a contract manufacturer for the first time.");

  // The draft brief.
  await expect(page.getByText("Draft: check and confirm")).toBeVisible();
  await expect(page.getByLabel("The problem, in one sentence")).toHaveValue(/contract manufacturer/);
  await expect(page.getByText("Skill needed: Contract manufacturing terms")).toBeVisible();
  await expect(page.getByLabel("Session length")).toHaveValue("2");
  await expect(page.getByLabel("Lowest budget per 15 minutes")).toHaveValue("50");
  await expect(page.getByText(/Agely doesn't give legal, medical or financial advice/)).toBeVisible();
  await productAudit(page, "brief review");

  // Regulated advice is declined.
  await page.getByLabel("The problem, in one sentence").fill("I need legal advice on my manufacturing contract");
  await page.getByRole("button", { name: "Confirm my brief" }).click();
  await expect(page.getByRole("alert")).toContainText("Agely doesn't offer legal advice");
  await page.getByLabel("The problem, in one sentence").fill("Review the commercial terms of my first manufacturing contract");
  await page.getByRole("button", { name: "Confirm my brief" }).click();

  // The match.
  await expect(page).toHaveURL(/#\/app\/buyer\/match$/);
  await expect(page.getByRole("heading", { name: "Agely matched you with Ruth Adeyemi" })).toBeVisible();
  await expect(page.getByText("Price overlap: $60–$90 per 15 minutes")).toBeVisible();
  await expect(page.getByText(/covers what you need/)).toBeVisible();
  await expect(page.getByText(/Credentials are self-declared/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Why not the others" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Harold Brooks" })).toContainText("Doesn't list the skill you need");
  await expect(page.getByRole("listitem").filter({ hasText: "Lin Zhao" })).toContainText("$120–$160");
  await productAudit(page, "match");

  // It is still there after a reload, and the brief can be reopened.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Agely matched you with Ruth Adeyemi" })).toBeVisible();
  await page.getByRole("link", { name: "Change my brief" }).click();
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
});

test("when nobody fits, the buyer is told whether the gap is price or skill", async ({ page }) => {
  await page.getByRole("link", { name: "Describe my problem" }).click();
  await describeProblem(page, "I'm about to sign with a contract manufacturer for the first time.");
  await page.getByLabel("Lowest budget per 15 minutes").fill("20");
  await page.getByLabel("Highest budget per 15 minutes").fill("30");
  await page.getByRole("button", { name: "Confirm my brief" }).click();
  await expect(page.getByRole("heading", { name: "No match yet" })).toBeVisible();
  await expect(page.getByText(/charge outside your budget of \$20–\$30/)).toBeVisible();
  await productAudit(page, "no match");

  await page.getByRole("link", { name: "Start a new brief" }).click();
  await describeProblem(page, "I'm hiring my first employee.");
  await page.getByRole("button", { name: "Confirm my brief" }).click();
  await expect(page.getByRole("heading", { name: "No match yet" })).toBeVisible();
  await expect(page.getByText("No published expert lists “Hiring” yet.")).toBeVisible();
});

test("a match whose expert has unpublished is shown as unavailable and can be run again", async ({ page }) => {
  await page.getByRole("link", { name: "Describe my problem" }).click();
  await describeProblem(page, "I'm about to sign with a contract manufacturer for the first time.");
  await page.getByRole("button", { name: "Confirm my brief" }).click();
  await expect(page.getByRole("heading", { name: "Agely matched you with Ruth Adeyemi" })).toBeVisible();

  await setProfileState(page, "seed-ruth", "draft");
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("This match is no longer available");
  await page.getByRole("button", { name: "Match again" }).click();
  await expect(page.getByRole("heading", { name: "No match yet" })).toBeVisible();
  // An unpublished expert is not named among the others.
  await expect(page.getByText("Ruth Adeyemi")).toHaveCount(0);
});

test("when multiple experts fit, the buyer sees up to three matches and can choose who to propose to", async ({ page }) => {
  await page.evaluate(() => {
    const doc = {
      account: {
        "ex-1": { id: "ex-1", email: "ex-1@example.com", name: "Ruth Adeyemi", roles: ["expert"], activeRole: "expert", createdAt: "2026-11-01T00:00:00.000Z" },
        "ex-2": { id: "ex-2", email: "ex-2@example.com", name: "Nadia Silva", roles: ["expert"], activeRole: "expert", createdAt: "2026-11-02T00:00:00.000Z" },
        "ex-3": { id: "ex-3", email: "ex-3@example.com", name: "Tariq Mansour", roles: ["expert"], activeRole: "expert", createdAt: "2026-11-03T00:00:00.000Z" },
      },
      profile: {
        "ex-1": { id: "ex-1", headline: "34 years in procurement.", location: "", yearsExperience: 34, skills: [{ id: "s1", tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "Minimum orders and agreement review.", source: { kind: "interview", turn: 1 } }], exampleProblems: ["Reviewing a contract-manufacturing agreement"], priceRange: { min: 60, max: 90 }, priceConfirmed: true, state: "published", selfDeclared: true },
        "ex-2": { id: "ex-2", headline: "22 years in manufacturing.", location: "", yearsExperience: 22, skills: [{ id: "s2", tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "Tooling and commercial agreements.", source: { kind: "interview", turn: 1 } }], exampleProblems: [], priceRange: { min: 92, max: 100 }, priceConfirmed: true, state: "published", selfDeclared: true },
        "ex-3": { id: "ex-3", headline: "40 years broad industry.", location: "", yearsExperience: 40, skills: [{ id: "s3", tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "", source: { kind: "interview", turn: 1 } }], exampleProblems: [], priceRange: { min: 1, max: 500 }, priceConfirmed: true, state: "published", selfDeclared: true },
      },
      brief: {},
      match: {},
      proposal: {},
      session: {},
      payment: {},
    };
    localStorage.setItem("agely.product.v1", JSON.stringify(doc));
    localStorage.setItem("agely.product.auth.v1", JSON.stringify({ codes: {}, accounts: {}, current: null }));
  });

  await page.goto("/#/app");
  await page.reload();
  await productSignIn(page, "buyer-choice@example.com");
  await page.getByRole("button", { name: "Continue as a buyer" }).click();
  await page.getByRole("link", { name: "Describe my problem" }).click();
  await describeProblem(page, "I'm about to sign with a contract manufacturer for the first time.");
  await page.getByRole("button", { name: "Confirm my brief" }).click();

  await expect(page.getByRole("heading", { name: "Agely found 3 matches for you" })).toBeVisible();
  await expect(page.locator(".match-candidates h3").first()).toHaveText("Ruth Adeyemi");
  await productAudit(page, "buyer multi-match shortlist");
  await page.getByRole("button", { name: "Propose a session to Nadia Silva" }).click();
  await expect(page).toHaveURL(/#\/app\/buyer\/proposal$/);
  await expect(page.getByRole("heading", { name: "Propose a session to Nadia Silva" })).toBeVisible();
  await expect(page.getByText("You and Nadia Silva share a price range of $92–$100 per 15 minutes.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Propose a session to Nadia Silva" })).toBeVisible();

  await page.getByLabel(/^Your name/).fill("Sam Ortiz");
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Send my proposal" }).click();
  await expect(page.getByRole("heading", { name: "Waiting for Nadia Silva to answer" })).toBeVisible();
});

test("a cold visitor can load sample experts and immediately inspect a shortlist", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("agely.product.v1", JSON.stringify({ account: {}, profile: {}, brief: {}, match: {}, proposal: {}, session: {}, payment: {} }));
    localStorage.setItem("agely.product.auth.v1", JSON.stringify({ codes: {}, accounts: {}, current: null }));
  });
  await page.goto("/#/app");
  await page.reload();
  await productSignIn(page, "cold-buyer@example.com");
  await page.getByRole("button", { name: "Continue as a buyer" }).click();

  await page.getByRole("button", { name: "Load sample experts (demo data)" }).click();
  await expect(page.getByText("Sample fictional experts are ready to match.")).toBeVisible();
  await productAudit(page, "buyer home after loading sample experts");

  await page.getByRole("link", { name: "Describe my problem" }).click();
  await describeProblem(page, "I'm about to sign with a contract manufacturer for the first time.");
  await page.getByRole("button", { name: "Confirm my brief" }).click();

  await expect(page.getByRole("heading", { name: "Agely found 3 matches for you" })).toBeVisible();
  await productAudit(page, "sample experts shortlist");
});
