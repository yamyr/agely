import { expect, test } from "@playwright/test";
import { productAudit, seedBoardProfiles } from "./productHelpers";

test("walkthrough links to the free board with no sign-in wall and stores nothing in the walkthrough", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Demo — scripted data")).toBeVisible();
  await page.getByRole("link", { name: "Free message board" }).click();
  await expect(page.getByRole("heading", { name: "Free message board" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Share your experience" }).first()).toBeVisible();

  await page.getByRole("link", { name: "Back to the walkthrough" }).click();
  await expect(page.getByText("Demo — scripted data")).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("agely.board")))).toEqual([]);
});

test("an older adult shares a custom non-catalogue profile through guided chat, reviews it, and explicitly posts", async ({ page }) => {
  await page.goto("/#/app");
  await page.getByRole("link", { name: "Share your experience" }).first().click();
  await expect(page).toHaveURL(/#\/app\/post$/);

  await page.getByLabel("Your name").fill("Alan Rivera");
  await page.getByRole("button", { name: "That's my name" }).click();

  const customAnswers = [
    "I taught high school physics for 35 years.",
    "Designing lab experiments and coaching new teachers.",
    "Helped students build a solar telescope.",
    "Portland, Oregon",
  ];
  for (const answer of customAnswers) {
    await page.locator("summary").filter({ hasText: "Or type your answer" }).click();
    await page.getByLabel("Your answer").fill(answer);
    await page.getByRole("button", { name: "Send my answer" }).click();
  }

  await expect(page).toHaveURL(/#\/app\/review$/);
  await expect(page.getByRole("heading", { name: "Review your profile" })).toBeVisible();
  // Principle II: nothing is stored on the board before clicking Post.
  expect(await page.evaluate(() => localStorage.getItem("agely.board.v1"))).toBeNull();

  // Restricted advice guard refuses legal advice before posting.
  const headline = page.getByLabel("Short headline");
  const originalHeadline = await headline.inputValue();
  await headline.fill("Giving legal advice on lawsuits");
  await page.getByRole("button", { name: "Post my profile to the board" }).click();
  await expect(page.getByRole("alert")).toContainText("legal advice");

  await headline.fill(originalHeadline);
  await page.getByLabel("Add another topic or skill (optional)").fill("Curriculum design");
  await page.getByRole("button", { name: "Add topic" }).click();
  await page.getByLabel("How people can reach you (optional)").fill("Leave a public note below");
  await page.getByRole("button", { name: "Post my profile to the board" }).click();

  await expect(page).toHaveURL(/#\/app\/profile\/.+/);
  await expect(page.getByRole("heading", { name: "Alan Rivera", exact: true })).toBeVisible();
  await expect(page.getByText("Curriculum design")).toBeVisible();
  await expect(page.getByText("Leave a public note below")).toBeVisible();
  await productAudit(page, "custom posted profile");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Alan Rivera", exact: true })).toBeVisible();
});

test("visitors browse, filter, reply publicly, and posters edit or remove their own post", async ({ page }) => {
  await seedBoardProfiles(page);
  await page.goto("/#/app");
  await expect(page.getByText("Margaret Okafor")).toBeVisible();
  await expect(page.getByText("Harold Brooks")).toBeVisible();

  // Filter by topic and keyword.
  await page.getByLabel("Topic", { exact: true }).selectOption("contract-manufacturing");
  await expect(page.getByText("Margaret Okafor")).toBeVisible();
  await expect(page.getByText("Harold Brooks")).toHaveCount(0);
  await page.getByRole("button", { name: "Show all profiles" }).click();
  await expect(page.getByText("Harold Brooks")).toBeVisible();

  // Another person's seeded profile shows no Edit/Remove controls, but accepts public replies.
  await page.locator("article").filter({ hasText: "Harold Brooks" }).getByRole("link", { name: "Read & reply" }).click();
  await expect(page.getByRole("heading", { name: "Harold Brooks" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit my profile" })).toHaveCount(0);

  await page.getByLabel("Your name").fill("Sam Ortiz");
  await page.getByLabel("Your question or message").fill("How did you plan night shifts?");
  await page.getByRole("button", { name: "Post reply" }).click();
  await expect(page.getByText("How did you plan night shifts?")).toBeVisible();

  // Post a new profile with suggested replies, then edit and remove it from the same browser.
  await page.getByRole("navigation", { name: "Message board" }).getByRole("link", { name: "Share your experience" }).click();
  await expect(page).toHaveURL(/#\/app\/post$/);
  await expect(page.getByRole("heading", { name: "Tell us about your work" })).toBeVisible();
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
  await page.getByRole("button", { name: "Post my profile to the board" }).click();
  await expect(page.getByRole("heading", { name: "Ruth Adeyemi" })).toBeVisible();

  await page.getByRole("link", { name: "Edit my profile" }).click();
  await page.getByLabel("Short headline").fill("Retired chief hospital pharmacist");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Retired chief hospital pharmacist")).toBeVisible();

  await page.getByRole("button", { name: "Remove my profile" }).click();
  await page.getByRole("button", { name: "Yes, remove this profile" }).click();
  await expect(page).toHaveURL(/#\/app$/);
  await expect(page.getByText("Ruth Adeyemi")).toHaveCount(0);
});

test("connects to the Cloudflare /api/board endpoint when enabled, even with blocked localStorage", async ({ page }) => {
  await page.addInitScript(() => {
    (window as { __AGELY_BOARD_API__?: boolean }).__AGELY_BOARD_API__ = true;
    const block = () => {
      throw new DOMException("Storage disabled", "SecurityError");
    };
    Object.defineProperty(window, "localStorage", { get: block });
  });

  const profiles: Array<Record<string, unknown>> = [];
  const replies: Record<string, Array<Record<string, unknown>>> = {};

  await page.route("**/api/board/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === "/api/board/status") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ connected: true }) });
    }
    if (url.pathname === "/api/board/profiles" && req.method() === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ profiles }) });
    }
    if (url.pathname === "/api/board/profiles" && req.method() === "POST") {
      const body = req.postDataJSON() as Record<string, unknown>;
      const created = {
        id: "api-profile-1",
        ...body,
        createdAt: "2026-12-07T12:00:00.000Z",
        updatedAt: "2026-12-07T12:00:00.000Z",
        replyCount: 0,
        selfDeclared: true,
      };
      profiles.unshift(created);
      replies["api-profile-1"] = [];
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ profile: created, manageToken: "api-secret-token" }),
      });
    }
    if (url.pathname === "/api/board/profiles/api-profile-1" && req.method() === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ profile: profiles[0], replies: replies["api-profile-1"] ?? [] }),
      });
    }
    if (url.pathname === "/api/board/profiles/api-profile-1/replies" && req.method() === "POST") {
      const body = req.postDataJSON() as { authorName: string; message: string };
      const reply = {
        id: "api-reply-1",
        profileId: "api-profile-1",
        authorName: body.authorName,
        message: body.message,
        createdAt: "2026-12-07T12:05:00.000Z",
      };
      replies["api-profile-1"]!.push(reply);
      return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ reply }) });
    }
    return route.fulfill({ status: 404, body: "{}" });
  });

  await page.goto("/#/app");
  await expect(page.getByText("Public board connected: profiles and replies are shared with all visitors.")).toBeVisible();
  await expect(page.locator('.stand-in[data-stand-in="board"]')).toHaveCount(0);

  await page.getByRole("link", { name: "Share your experience" }).first().click();
  await page.getByLabel("Your name").fill("Lin Zhao");
  await page.getByRole("button", { name: "That's my name" }).click();
  for (const reply of [
    "I ran procurement for a manufacturer for 34 years.",
    "Choosing suppliers and negotiating the contracts.",
    "I renegotiated a contract so we owned our tooling.",
    "I'd rather not say",
  ]) {
    await page.getByRole("button", { name: reply, exact: true }).click();
  }
  await page.getByRole("button", { name: "Post my profile to the board" }).click();
  await expect(page.getByRole("heading", { name: "Lin Zhao" })).toBeVisible();

  await page.getByLabel("Your name").fill("Dev Patel");
  await page.getByLabel("Your question or message").fill("Glad to connect here!");
  await page.getByRole("button", { name: "Post reply" }).click();
  await expect(page.getByText("Glad to connect here!")).toBeVisible();
});
