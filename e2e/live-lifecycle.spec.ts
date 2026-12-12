import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { next, revealConversation } from "./helpers";
import { READY, failure, installPreviewAgentStub, sequence } from "./previewAgentStub";

// These journeys never use the real agent, microphone, or speakers.
test.use({ launchOptions: { args: ["--mute-audio"] } });

const OPENING = { message: "Fresh interview question", options: ["My career", "My suppliers", "My factories"], done: false };
const FINISHED = { message: "Previous interview finished", options: OPENING.options, done: true };

for (const phase of ["completed", "fallback"] as const) {
  test(`redoing a ${phase} interview opens a fresh live conversation exactly once`, async ({ page }, testInfo) => {
    await installPreviewAgentStub(page, {
      agent_status: READY,
      agent_turn: sequence(phase === "completed" ? FINISHED : failure("failed", "Fixture timeout"), OPENING),
    });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Live agent: ready" })).toBeVisible();
    await page.getByRole("button", { name: "Start the walkthrough" }).click();
    if (phase === "fallback") {
      await page.getByRole("button", { name: "Use the scripted conversation" }).click();
      await revealConversation(page);
    } else {
      await expect(page.getByText("Conversation finished.")).toBeVisible();
    }
    await next(page);
    await page.getByRole("button", { name: "Start the interview again" }).click();
    await expect(page.getByText(OPENING.message)).toBeVisible();
    await expect(page.locator(".turn--agent")).toHaveCount(1);
    await expect(page.getByText(FINISHED.message)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
    const calls = await page.evaluate(() => window.__previewCalls.filter((call) => call === "agent_turn"));
    expect(calls).toHaveLength(2);
    await testInfo.attach("agent-calls", { body: JSON.stringify(calls), contentType: "application/json" });
    await page.screenshot({ path: testInfo.outputPath("fresh-interview.png") });
  });
}

async function deferredAgent(page: import("@playwright/test").Page) {
  const requests: import("@playwright/test").Route[] = [];
  await installPreviewAgentStub(page, { agent_status: READY });
  await page.route("**/__live-test-turn", (route) => { requests.push(route); });
  await page.addInitScript(() => {
    const fixture = window.__AGELY_PREVIEW__;
    if (fixture === undefined) throw new Error("Missing preview fixture");
    window.__AGELY_PREVIEW__ = { ...fixture, turn: async (request) => {
      const response = await fetch("/__live-test-turn", { method: "POST", body: JSON.stringify(request) });
      const value = await response.json();
      document.documentElement.dataset.liveResponses = String(Number(document.documentElement.dataset.liveResponses ?? 0) + 1);
      if ("error" in value) throw new Error(value.error);
      return value;
    } };
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Live agent: ready" })).toBeVisible();
  await page.getByRole("button", { name: "Start the walkthrough" }).click();
  await expect.poll(() => requests.length).toBe(1);
  return requests;
}

for (const late of ["success", "failure"] as const) {
  test(`Back cancels the opening and ignores its late ${late} after returning`, async ({ page }, testInfo) => {
    const requests = await deferredAgent(page);
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.getByRole("button", { name: "Start the walkthrough" }).click();
    await expect.poll(() => requests.length).toBe(2);
    await requests[0]!.fulfill({ json: late === "success" ? { ...FINISHED, message: "Stale opening" } : { error: "Stale failure" } });
    await expect(page.locator("html")).toHaveAttribute("data-live-responses", "1");
    await expect(page.getByText("Stale opening")).toHaveCount(0);
    await expect(page.getByText("Stale failure")).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "The agent is thinking…" })).toBeVisible();
    await requests[1]!.fulfill({ json: OPENING });
    await expect(page.getByText(OPENING.message)).toBeVisible();
    await expect(page.locator(".demo-nav__reason")).toHaveText("Waiting for Margaret to answer");
    expect(requests.map((route) => route.request().postDataJSON().transcript)).toEqual([[], []]);
    await page.screenshot({ path: testInfo.outputPath("fresh-opening.png") });
  });
}

for (const recovery of ["retry", "finish", "scripted"] as const) {
  test(`Back cancels a submitted reply and offers ${recovery} without a false failure`, async ({ page }, testInfo) => {
    const requests = await deferredAgent(page);
    await requests[0]!.fulfill({ json: OPENING });
    await page.getByRole("group", { name: "Margaret can say" }).getByRole("button").first().click();
    await expect.poll(() => requests.length).toBe(2);
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.getByRole("button", { name: "Start the walkthrough" }).click();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await expect(page.locator(".demo-nav__reason")).toHaveText("Try again");
    await expect(page.getByRole("button", { name: "Use the scripted conversation" })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.getByText("The agent could not reply.", { exact: false })).toHaveCount(0);
    await expect(page.getByLabel("Or type Margaret's reply")).toBeDisabled();
    await expect(page.locator(".turn--person")).toHaveCount(1);
    if (recovery === "retry") {
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      await testInfo.attach("interrupted-reply-accessibility", { body: JSON.stringify(violations), contentType: "application/json" });
      expect(violations).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath("interrupted-reply.png") });
      await page.getByRole("button", { name: "Try again" }).click();
      await expect.poll(() => requests.length).toBe(3);
      expect(requests[2]!.request().postDataJSON().transcript).toEqual(requests[1]!.request().postDataJSON().transcript);
      await requests[1]!.fulfill({ json: { ...FINISHED, message: "Stale reply" } });
      await expect(page.locator("html")).toHaveAttribute("data-live-responses", "2");
      await expect(page.getByText("Stale reply")).toHaveCount(0);
      await expect(page.getByRole("status").filter({ hasText: "The agent is thinking…" })).toBeVisible();
      await requests[2]!.fulfill({ json: FINISHED });
      await expect(page.getByText(FINISHED.message)).toBeVisible();
      await expect(page.getByRole("button", { name: "Next", exact: true })).toBeEnabled();
    } else {
      await page.getByRole("button", { name: recovery === "finish" ? "Finish conversation" : "Use the scripted conversation" }).click();
      await requests[1]!.fulfill({ json: { error: "Stale failure" } });
      await expect(page.locator("html")).toHaveAttribute("data-live-responses", "2");
      await expect(page.getByText("Stale failure")).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
      if (recovery === "finish") await expect(page.getByRole("button", { name: "Next", exact: true })).toBeEnabled();
      else await expect(page.getByRole("button", { name: "Start the conversation" })).toBeVisible();
    }
    await testInfo.attach("requests", { body: JSON.stringify(requests.map((route) => route.request().postDataJSON())), contentType: "application/json" });
  });
}

test("finishing after a failed reply clears the error and retry controls", async ({ page }, testInfo) => {
  await installPreviewAgentStub(page, { agent_status: READY, agent_turn: sequence(OPENING, failure("failed", "Fixture timeout")) });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Live agent: ready" })).toBeVisible();
  await page.getByRole("button", { name: "Start the walkthrough" }).click();
  await page.getByRole("group", { name: "Margaret can say" }).getByRole("button").first().click();
  await expect(page.getByRole("alert")).toContainText("Fixture timeout");
  await page.getByRole("button", { name: "Finish conversation" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeEnabled();
  await page.screenshot({ path: testInfo.outputPath("finished-after-failure.png") });
});
