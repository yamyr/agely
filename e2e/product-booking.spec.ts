import { readFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import type { Payment, Session } from "../src/product/model/types";
import type { PaymentRecord } from "../src/product/ports";
import { buyerMatchedWithRuth, paymentCount, productAudit, productSignIn, productSignOut, seedExperts } from "./productHelpers";

// Spec 004, story 3: a session is booked and the payment is held.

// Times are shown in the viewer's own time zone; pin it so the test reads the same everywhere.
test.use({ timezoneId: "America/New_York" });

async function propose(page: Page): Promise<void> {
  await page.getByRole("link", { name: "Propose a session" }).click();
  await expect(page).toHaveURL(/#\/app\/buyer\/proposal$/);
  await page.getByLabel(/^Your name/).fill("Sam Ortiz");
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Send my proposal" }).click();
  await expect(page.getByText("Waiting for Ruth Adeyemi to answer")).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await seedExperts(page);
  await page.goto("/#/app");
  await buyerMatchedWithRuth(page, "sam@example.com");
});

// Keep the real booking/store path, but hold its next write at the adapter boundary.
// This makes fast-click and retry regressions deterministic without shipping a test hook.
async function holdFirstWrite(page: Page, kind: "proposal" | "session", stillOffline = () => false): Promise<() => void> {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  let first = true;
  await interceptWrites(page, kind, async () => {
    if (!first && !stillOffline()) return;
    first = false;
    await held;
    throw new Error("The test interrupted a write");
  });
  return release;
}

async function interceptWrites(page: Page, kind: "proposal" | "session", beforeWrite: () => Promise<void>, operation: "put" | "remove" = "put"): Promise<void> {
  await page.exposeFunction("beforeWrite", beforeWrite);
  await page.route("**/src/product/standins/store.ts", async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    // Single writes and transactions now use the same durable commit boundary.
    const commit = "async function commit(ops) {";
    expect(source).toContain(commit);
    const pause = `if (ops.some(change => change.op === "${operation}" && change.kind === "${kind}")) await window.beforeWrite();`;
    await route.fulfill({ response, body: source.replace(commit, `${commit}\n${pause}`) });
  });
  await page.reload();
}

async function savedCount(page: Page, kind: "proposal" | "session"): Promise<number> {
  return page.evaluate((kind) => {
    const saved: unknown = JSON.parse(localStorage.getItem("agely.product.v1") ?? "{}");
    if (typeof saved !== "object" || saved === null) throw new Error("Missing saved product data");
    const entries: unknown = kind === "proposal"
      ? "proposal" in saved ? saved.proposal : null
      : "session" in saved ? saved.session : null;
    if (typeof entries !== "object" || entries === null) return 0;
    return Object.keys(entries).length;
  }, kind);
}

test("account deletion keeps a new proposal decision and offers a keyboard exit after a failed save", async ({ page }) => {
  await propose(page);
  await page.getByRole("navigation", { name: "Your Agely" }).getByRole("link", { name: "Account" }).click();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let resume = () => {};
  const paused = new Promise<void>((resolve) => { resume = resolve; });
  let attempts = 0;
  await interceptWrites(page, "proposal", async () => {
    attempts++;
    await paused;
  }, "remove");
  const start = page.getByRole("button", { name: "Delete my account" });
  await start.press("Enter");
  const confirm = page.getByRole("button", { name: "Yes, delete everything" });
  const keep = page.getByRole("button", { name: "Keep my account" });
  await confirm.focus();
  await confirm.evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  let savedAfterDecision: string;
  try {
    await expect.poll(() => attempts).toBeGreaterThan(0);
    // A second device declines after the deletion has queued the waiting offer for removal.
    savedAfterDecision = await page.evaluate(() => {
      const key = "agely.product.v1";
      const saved = JSON.parse(localStorage.getItem(key)!) as { proposal: Record<string, { state: string }> };
      const [offer] = Object.values(saved.proposal);
      if (offer?.state !== "waiting") throw new Error("Expected a waiting proposal");
      offer.state = "declined";
      const updated = JSON.stringify(saved);
      localStorage.setItem(key, updated);
      return updated;
    });
    expect.soft(await confirm.getAttribute("aria-busy")).toBe("true");
    expect.soft(await keep.getAttribute("aria-disabled")).toBe("true");
    await expect(confirm).toBeFocused();
  } finally {
    resume();
  }
  await expect.poll(async () => errors.length ? errors : page.getByRole("alert").allTextContents())
    .toEqual(["Your changes could not be saved. Please try again."]);
  await expect(confirm).toHaveAttribute("aria-disabled", "false");
  await expect(confirm).toBeFocused();
  await productAudit(page, "account deletion after another device decided");
  await keep.press("Enter");
  await expect(start).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
  await expect(page.getByText("sam@example.com")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("agely.product.v1"))).toBe(savedAfterDecision);
  expect(attempts).toBe(1);
  expect(errors).toEqual([]);
});

for (const action of ["send", "withdraw"] as const) {
  test(`buyer ${action} ignores rapid activation while pending and allows keyboard retry after a failed write`, async ({ page }) => {
    if (action === "withdraw") await propose(page);
    const release = await holdFirstWrite(page, "proposal");
    if (action === "send") {
      await page.getByRole("link", { name: "Propose a session" }).click();
      await page.getByLabel(/^Your name/).fill("Sam Ortiz");
      await page.getByRole("radio").first().check();
    }
    const button = page.getByRole("button", { name: action === "send" ? "Send my proposal" : "Withdraw my proposal" });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await button.focus();
    await button.evaluate((element) => {
      if (!(element instanceof HTMLButtonElement)) throw new Error("Expected a booking button");
      element.click();
      element.click();
    });
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await expect(button).toHaveAttribute("aria-busy", "true");
    await expect(button).toBeFocused();
    release();
    await expect(page.getByRole("alert")).toContainText("Please try again");
    await expect(button).toHaveAttribute("aria-disabled", "false");
    await expect(button).toBeFocused();
    await button.press("Enter");
    await expect(page.getByRole("heading", { name: action === "send" ? "Waiting for Ruth Adeyemi to answer" : "Propose a session to Ruth Adeyemi" })).toBeFocused();
    expect(await savedCount(page, "proposal")).toBe(1);
    expect(await savedCount(page, "session")).toBe(0);
    expect(await paymentCount(page)).toBe(0);
    expect(errors).toEqual([]);
  });
}

for (const action of ["Accept", "Decline"] as const) {
  test(`expert ${action.toLowerCase()} prevents competing actions while pending and permits retry after a failed write`, async ({ page }) => {
    await propose(page);
    await productSignOut(page);
    await productSignIn(page, "seed-ruth@example.com");
    await page.getByRole("link", { name: "Open my inbox" }).click();
    const release = await holdFirstWrite(page, "proposal");
    const button = page.getByRole("button", { name: action, exact: true });
    const other = page.getByRole("button", { name: action === "Accept" ? "Decline" : "Accept", exact: true });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await button.focus();
    await button.evaluate((element) => {
      if (!(element instanceof HTMLButtonElement)) throw new Error("Expected a booking button");
      element.click();
      element.click();
      const other = element.parentElement?.querySelector<HTMLButtonElement>("button:not(:focus)");
      if (other === null || other === undefined) throw new Error("Expected the competing booking action");
      other.click();
    });
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await expect(button).toHaveAttribute("aria-busy", "true");
    await expect(other).toHaveAttribute("aria-disabled", "true");
    await expect(button).toBeFocused();
    release();
    await expect(page.getByRole("alert")).toContainText(action === "Accept" ? "could not be accepted" : "could not be declined");
    await expect(button).toHaveAttribute("aria-disabled", "false");
    await expect(other).toHaveAttribute("aria-disabled", "false");
    await expect(button).toBeFocused();
    await button.press("Enter");
    if (action === "Accept") await expect(page).toHaveURL(/#\/app\/session\//);
    else await expect(page.getByText("You have no proposals waiting.")).toBeVisible();
    expect(await savedCount(page, "proposal")).toBe(1);
    expect(await savedCount(page, "session")).toBe(action === "Accept" ? 1 : 0);
    expect(await paymentCount(page)).toBe(action === "Accept" ? 1 : 0);
    expect(errors).toEqual([]);
  });
}

test("a pasted price must have an exact total before the buyer can send it", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.getByRole("link", { name: "Propose a session" }).click();
  await page.getByLabel(/^Your name/).fill("Sam Ortiz");
  const time = page.getByRole("radio").first();
  await time.check();
  const price = page.getByLabel("Price per 15 minutes");
  const send = page.getByRole("button", { name: "Send my proposal" });
  // The first rate is a safe integer, but multiplying by two units and 100 cents overflows.
  for (const text of ["45035996273705", "9007199254740993", "9".repeat(308)]) {
    await price.fill(text);
    await expect(page.getByText(/comes to/)).toHaveCount(0);
    await send.press("Enter");
    await expect(price).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("alert")).toHaveText("That amount is too large. Enter a smaller amount.");
    await expect(price).toHaveValue(text);
    await expect(time).toBeChecked();
    expect(await savedCount(page, "proposal")).toBe(0);
    expect(await paymentCount(page)).toBe(0);
  }
  await page.locator("#language").selectOption("fr");
  await expect(page.getByRole("alert")).toContainText("montant");
  await page.locator("#language").selectOption("en");
  await price.fill("७५");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByText("30 minutes at $75 per 15 minutes comes to $150.")).toBeVisible();
  await send.press("Enter");
  await expect(page.getByText("Waiting for Ruth Adeyemi to answer")).toBeVisible();
  expect(await savedCount(page, "proposal")).toBe(1);
  expect(errors).toEqual([]);
});

// Simulate a proposal saved by an older build without changing the current user's account.
async function changeSavedTerms(page: Page, change: { pricePerUnit: number } | { startsAt: string }): Promise<void> {
  await page.evaluate((change) => {
    const key = "agely.product.v1";
    const saved = JSON.parse(localStorage.getItem(key)!) as { proposal: Record<string, object> };
    for (const proposal of Object.values(saved.proposal)) Object.assign(proposal, change);
    localStorage.setItem(key, JSON.stringify(saved));
  }, change);
}

test("an unrepresentable saved total can be withdrawn or declined but never accepted", async ({ page }) => {
  await propose(page);
  await changeSavedTerms(page, { pricePerUnit: Number.MAX_SAFE_INTEGER });
  await page.reload();
  await expect(page.getByText("This proposal could not be accepted.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Withdraw my proposal" })).toBeEnabled();
  await productSignOut(page);
  await productSignIn(page, "seed-ruth@example.com");
  await page.getByRole("link", { name: "Open my inbox" }).click();
  await expect(page.getByText("This proposal could not be accepted.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Accept", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Decline" }).press("Enter");
  await expect(page.getByText("You have no proposals waiting.")).toBeVisible();
  expect(await savedCount(page, "session")).toBe(0);
  expect(await paymentCount(page)).toBe(0);
});

for (const side of ["buyer", "expert"] as const) {
  test(`a saved proposal with an invalid time still lets the ${side} ${side === "buyer" ? "withdraw" : "decline"} it`, async ({ page }) => {
    await propose(page);
    await changeSavedTerms(page, { startsAt: "not-a-date" });
    if (side === "expert") {
      await productSignOut(page);
      await productSignIn(page, "seed-ruth@example.com");
      await page.getByRole("link", { name: "Open my inbox" }).click();
    } else {
      await page.reload();
    }

    await expect(page.getByText("This proposal could not be accepted.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Accept", exact: true })).toHaveCount(0);
    await productAudit(page, `invalid proposal time for ${side}`);
    if (side === "expert") {
      await page.getByRole("button", { name: "Decline" }).press("Enter");
      await expect(page.getByText("You have no proposals waiting.")).toBeVisible();
    } else {
      await page.getByRole("button", { name: "Withdraw my proposal" }).press("Enter");
      await expect(page.getByRole("button", { name: "Send my proposal" })).toBeVisible();
    }
    expect(await savedCount(page, "session")).toBe(0);
    expect(await paymentCount(page)).toBe(0);
  });
}

test("a buyer can replace a custom time with a suggested time", async ({ page }) => {
  await page.getByRole("link", { name: "Propose a session" }).click();
  await page.getByLabel(/^Your name/).fill("Sam Ortiz");
  const custom = page.getByLabel("Or choose another date and time");
  await custom.fill("2099-01-15T13:25");
  await page.getByRole("radio").first().check();
  await expect(custom).toBeEmpty();
  await page.getByRole("button", { name: "Send my proposal" }).click();

  await expect(page.getByRole("heading", { name: "Waiting for Ruth Adeyemi to answer" })).toBeVisible();
  await expect(page.getByText(/You proposed .* at 10:00 AM E[SD]T/)).toBeVisible();
});

test("a custom time replaces a suggestion and survives a price correction and language change", async ({ page }) => {
  await page.getByRole("link", { name: "Propose a session" }).click();
  await page.getByLabel(/^Your name/).fill("Sam Ortiz");
  const suggested = page.getByRole("radio").first();
  await suggested.check();
  const custom = page.locator("#proposal-other");
  await custom.fill("2099-01-15T13:25");
  await expect(suggested).not.toBeChecked();
  await page.getByLabel("Price per 15 minutes").fill("95");
  await page.getByRole("button", { name: "Send my proposal" }).click();
  await expect(page.getByRole("alert")).toContainText("outside the range");
  await page.locator("#language").selectOption("fr");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(custom).toHaveValue("2099-01-15T13:25");
  await expect(suggested).not.toBeChecked();

  await page.locator("#language").selectOption("en");
  await page.getByLabel("Price per 15 minutes").fill("75");
  await page.getByRole("button", { name: "Send my proposal" }).click();
  await expect(page.getByRole("heading", { name: "Waiting for Ruth Adeyemi to answer" })).toBeVisible();
  await expect(page.getByText(/You proposed .* at 1:25 PM EST/)).toBeVisible();
});

test("a buyer can correct a local time skipped when the clocks go forward", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-03-13T12:00:00Z"));
  await page.getByRole("link", { name: "Propose a session" }).click();
  await page.getByLabel(/^Your name/).fill("Sam Ortiz");
  const custom = page.getByLabel("Or choose another date and time");
  await custom.fill("2027-03-14T02:30");
  await page.getByRole("button", { name: "Send my proposal" }).click();

  await expect(page.getByRole("alert")).toContainText("That time doesn't exist in your time zone");
  await expect(custom).toHaveValue("2027-03-14T02:30");
  await custom.fill("2027-03-14T03:30");
  await page.getByRole("button", { name: "Send my proposal" }).click();
  await expect(page.getByRole("heading", { name: "Waiting for Ruth Adeyemi to answer" })).toBeVisible();
  await expect(page.getByText(/You proposed .* at 3:30 AM EDT/)).toBeVisible();
});

test("a buyer proposes, the expert accepts, and both see a confirmed session with a held payment and a link", async ({ page }) => {
  test.slow();
  await page.getByRole("link", { name: "Propose a session" }).click();
  await expect(page.getByText("You and Ruth Adeyemi share a price range of $60–$90 per 15 minutes.")).toBeVisible();
  await expect(page.getByText("Nothing is booked or charged until Ruth Adeyemi accepts.")).toBeVisible();
  await productAudit(page, "proposal form");

  // A price outside the shared range is refused with the reason.
  await page.getByLabel(/^Your name/).fill("Sam Ortiz");
  await page.getByRole("radio").first().check();
  await page.getByLabel("Price per 15 minutes").fill("95");
  await page.getByRole("button", { name: "Send my proposal" }).click();
  await expect(page.getByRole("alert")).toContainText("$95 is outside the range you and Ruth Adeyemi share ($60–$90)");
  await page.getByLabel("Price per 15 minutes").fill("75");
  await expect(page.getByText("30 minutes at $75 per 15 minutes comes to $150.")).toBeVisible();
  await page.getByRole("button", { name: "Send my proposal" }).click();

  await expect(page.getByText("Waiting for Ruth Adeyemi to answer")).toBeVisible();
  await expect(page.getByText(/at 10:00 AM E[SD]T/)).toBeVisible();
  await productAudit(page, "proposal waiting");
  expect(await paymentCount(page)).toBe(0);

  // The expert answers from her own account.
  await productSignOut(page);
  await productSignIn(page, "seed-ruth@example.com");
  await expect(page.getByText("You have 1 proposal waiting for your answer.")).toBeVisible();
  await page.getByRole("link", { name: "Open my inbox" }).click();
  await expect(page).toHaveURL(/#\/app\/expert\/inbox$/);
  const card = page.locator(".card").filter({ hasText: "Sam Ortiz" });
  await expect(card).toContainText("30 minutes at $75 per 15 minutes, $150 in total");
  await expect(card).toContainText("contract manufacturer");
  await expect(page.getByText("Nothing is booked or charged until you accept.")).toBeVisible();
  await productAudit(page, "inbox");
  await card.getByRole("button", { name: "Accept" }).click();

  // The confirmed session, as the expert sees it.
  await expect(page).toHaveURL(/#\/app\/session\/.+/);
  const sessionUrl = page.url();
  await expect(page.getByRole("heading", { name: "Session confirmed" })).toBeVisible();
  await expect(page.getByText("With Sam Ortiz")).toBeVisible();
  await expect(page.getByText(/at 10:00 AM E[SD]T/)).toBeVisible();
  await expect(page.getByText("$150 is held until the session has taken place.")).toBeVisible();
  await expect(page.locator('.demo-stage [data-stand-in="payments"]')).toContainText("no money has moved");
  await expect(page.locator('.demo-stage [data-stand-in="meetings"]')).toContainText("not a real meeting");
  const meeting = page.getByRole("link", { name: "Open the meeting link" });
  await expect(meeting).toHaveAttribute("href", /^https:\/\/meet\.agely\.example\//);
  await productAudit(page, "session");
  expect(await paymentCount(page)).toBe(1);

  // The calendar file is real even though the meeting link is a stand-in.
  const downloading = page.waitForEvent("download");
  await page.getByRole("link", { name: "Add to my calendar" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("agely-session.ics");
  const ics = readFileSync(await download.path(), "utf8");
  // The stable room key can make the URL span multiple calendar lines.
  const meetingUrl = await meeting.getAttribute("href");
  expect(ics.replaceAll("\r\n ", "").split("\r\n")).toContain(`URL:${meetingUrl}`);
  expect(ics).toContain("BEGIN:VEVENT");
  expect(ics).toContain("SUMMARY:Agely session: Sam Ortiz and Ruth Adeyemi");
  expect(ics).toMatch(/DTSTART:\d{8}T1[45]0000Z/); // 10:00 in New York is 14:00 or 15:00 UTC

  // The buyer sees the same session.
  await productSignOut(page);
  await productSignIn(page, "sam@example.com");
  await page.getByRole("link", { name: /^Session with Ruth Adeyemi/ }).click();
  await expect(page.getByRole("heading", { name: "Session confirmed" })).toBeVisible();
  await expect(page.getByText("With Ruth Adeyemi")).toBeVisible();
  await expect(page.getByText("$150 is held until the session has taken place.")).toBeVisible();

  expect(await meeting.getAttribute("href")).toBe(meetingUrl);

  // Someone else cannot open it by its address.
  await productSignOut(page);
  await productSignIn(page, "walter@example.com");
  await page.goto(sessionUrl);
  await expect(page.getByText("This session isn't yours, or it doesn't exist.")).toBeVisible();
  await expect(page.getByText("Sam Ortiz")).toHaveCount(0);
});

test("when the expert declines, nothing is held and the buyer can propose again", async ({ page }) => {
  await propose(page);
  await productSignOut(page);
  await productSignIn(page, "seed-ruth@example.com");
  await page.getByRole("link", { name: "Open my inbox" }).click();
  await page.locator(".card").filter({ hasText: "Sam Ortiz" }).getByRole("button", { name: "Decline" }).click();
  await expect(page.getByText("You have no proposals waiting.")).toBeVisible();
  expect(await paymentCount(page)).toBe(0);

  await productSignOut(page);
  await productSignIn(page, "sam@example.com");
  await page.getByRole("link", { name: "See my proposal" }).click();
  await expect(page.getByRole("alert")).toContainText("Ruth Adeyemi declined your proposal");
  await expect(page.getByRole("button", { name: "Send my proposal" })).toBeVisible();
});

test("a buyer can withdraw a proposal that has not been answered", async ({ page }) => {
  await propose(page);
  await page.getByRole("button", { name: "Withdraw my proposal" }).click();
  await expect(page.getByRole("button", { name: "Send my proposal" })).toBeVisible();
  await productSignOut(page);
  await productSignIn(page, "seed-ruth@example.com");
  await expect(page.getByText(/proposals? waiting for your answer/)).toHaveCount(0);
});

test("a buyer sees the new proposal state after sending or withdrawing on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await propose(page);
  const waiting = page.getByRole("heading", { name: "Waiting for Ruth Adeyemi to answer" });
  await expect(waiting).toBeFocused();
  await expect(waiting).toBeInViewport();

  const language = page.locator("#language");
  await language.focus();
  await language.selectOption("fr");
  await expect(language).toBeFocused();
  await language.selectOption("en");

  await page.getByRole("button", { name: "Withdraw my proposal" }).press("Enter");
  const form = page.getByRole("heading", { name: "Propose a session to Ruth Adeyemi" });
  await expect(form).toBeFocused();
  await expect(form).toBeInViewport();
});

// Story 4: the session ends and the expert is paid.

async function booked(page: Page): Promise<string> {
  await propose(page);
  await productSignOut(page);
  await productSignIn(page, "seed-ruth@example.com");
  await page.getByRole("link", { name: "Open my inbox" }).click();
  await page.locator(".card").filter({ hasText: "Sam Ortiz" }).getByRole("button", { name: "Accept" }).click();
  await expect(page.getByRole("heading", { name: "Session confirmed" })).toBeVisible();
  return page.url();
}

test("a lost acceptance reply still opens the saved confirmation on the first try", async ({ page }) => {
  await propose(page);
  await productSignOut(page);
  await productSignIn(page, "seed-ruth@example.com");
  await page.getByRole("link", { name: "Open my inbox" }).press("Enter");
  // Lose only the acknowledgement. The complete document is already durable.
  await page.evaluate(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      save.call(this, key, value);
      if (this !== localStorage || key !== "agely.product.v1") return;
      const saved = JSON.parse(value) as { session: Record<string, Session> };
      if (!Object.values(saved.session).some((session) => session.state === "confirmed")) return;
      Storage.prototype.setItem = save;
      sessionStorage.setItem("lostReply", "yes");
      throw new Error("Lost acceptance reply");
    };
  });
  await page.getByRole("button", { name: "Accept", exact: true }).press("Enter");
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("lostReply"))).toBe("yes");
  await expect(page.getByRole("heading", { name: "Session confirmed" })).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(0);
  const { session, payments, receipts } = await savedSettlement(page);
  expect(await savedCount(page, "session")).toBe(1);
  expect(page.url()).toContain(session.id);
  expect(payments).toMatchObject([{ id: session.proposalId, sessionId: session.id, amountCents: 15_000, state: "held" }]);
  expect(receipts).toEqual({ [session.proposalId]: { key: session.proposalId, amountCents: 15_000, state: "held", standIn: true } });
  await productAudit(page, "session after a lost acceptance reply");
});

async function pausedAcceptance(page: Page) {
  await page.clock.setFixedTime(new Date("2026-11-16T13:00:00Z"));
  await propose(page);
  await productSignOut(page);
  await productSignIn(page, "seed-ruth@example.com");
  await page.getByRole("link", { name: "Open my inbox" }).press("Enter");
  await expect(page).toHaveURL(/#\/app\/expert\/inbox$/);

  const firstCalls = await observeSettlements(page);
  let resume = () => {};
  const held = new Promise<void>((resolve) => { resume = resolve; });
  let paused = false;
  await interceptWrites(page, "session", async () => {
    paused = true;
    await held;
  });
  const other = await page.context().newPage();
  const otherCalls = await observeSettlements(other);
  await other.goto(page.url());
  const accept = page.getByRole("button", { name: "Accept", exact: true });
  await accept.press("Enter");
  await expect.poll(() => paused).toBe(true);
  await expect(accept).toHaveAttribute("aria-busy", "true");
  expect(await savedCount(page, "session")).toBe(0);
  const before = await savedSettlement(page);
  expect(before.payments).toEqual([]);
  expect(Object.values(before.receipts)).toMatchObject([{ state: "held", amountCents: 15_000, standIn: true }]);
  return { other, firstCalls, otherCalls, before, resume };
}

test("a delayed acceptance respects a decline in another tab and focuses the explanation", async ({ page }) => {
  const { other, firstCalls, otherCalls, before, resume } = await pausedAcceptance(page);
  await other.getByRole("button", { name: "Decline", exact: true }).press("Enter");
  await expect(other.getByText("You have no proposals waiting.")).toBeVisible();
  resume();
  const alert = page.getByRole("alert");
  await expect(alert).toHaveText("This proposal could not be accepted.");
  await expect(alert).toBeFocused();
  await expect(page.getByText("You have no proposals waiting.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Accept|Decline)$/ })).toHaveCount(0);
  expect(await savedCount(page, "session")).toBe(0);
  expect(await savedSettlement(page)).toEqual(before);
  expect(firstCalls).toEqual([]);
  expect(otherCalls).toEqual([]);
  await other.close();
});

test("a delayed acceptance keeps the session another tab already cancelled", async ({ page }) => {
  const { other, firstCalls, otherCalls, resume } = await pausedAcceptance(page);
  await other.getByRole("button", { name: "Accept", exact: true }).press("Enter");
  await expect(other.getByRole("heading", { name: "Session confirmed" })).toBeVisible();
  await other.getByRole("button", { name: "Cancel this session" }).press("Enter");
  await other.getByRole("button", { name: "Yes, cancel it" }).press("Enter");
  await expect(other.getByRole("heading", { name: "Session cancelled" })).toBeVisible();
  const winner = await savedSettlement(other);
  const { session } = winner;
  expect(session.state).toBe("cancelled");
  expect(winner.payments).toMatchObject([{ id: session.proposalId, sessionId: session.id, amountCents: 15_000, state: "lifted" }]);
  expect(winner.receipts).toEqual({ [session.proposalId]: { key: session.proposalId, amountCents: 15_000, state: "lifted", standIn: true } });

  // Resume the actual commit with its stale batch rather than simulating a save failure.
  resume();
  await expect(page).toHaveURL(/#\/app\/session\//);
  expect(await savedCount(page, "session")).toBe(1);
  expect(page.url()).toBe(other.url());
  await expect(page.getByRole("heading", { name: "Session cancelled" })).toBeFocused();
  await expect(page.getByText("The hold on $150 was lifted. Nothing was charged.")).toBeVisible();
  expect(await savedSettlement(page)).toEqual(winner);
  expect(firstCalls).toEqual([]);
  expect(otherCalls).toEqual(["lift"]);
  await other.close();
});

test("another tab sees only complete booking and cancellation records", async ({ page, context }) => {
  await propose(page);
  await productSignOut(page);
  await productSignIn(page, "seed-ruth@example.com");
  await page.getByRole("link", { name: "Open my inbox" }).click();

  // A passive page on the same origin sees every durable change, including intermediate ones.
  const observer = await context.newPage();
  await observer.route("**/store-observer", (route) => route.fulfill({ contentType: "text/html", body: "<title>Observer</title>" }));
  await observer.goto("/store-observer");
  const changes = await observer.evaluateHandle(() => {
    const states: string[][] = [];
    window.addEventListener("storage", (event) => {
      if (event.key !== "agely.product.v1" || !event.newValue) return;
      const doc = JSON.parse(event.newValue) as Record<string, Record<string, { state: string }>>;
      states.push(["proposal", "session", "payment"].map((kind) => Object.values(doc[kind])[0]?.state ?? "missing"));
    });
    return states;
  });

  await page.getByRole("button", { name: "Accept", exact: true }).press("Enter");
  await expect(page.getByRole("heading", { name: "Session confirmed" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel this session" }).press("Enter");
  await page.getByRole("button", { name: "Yes, cancel it" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Session cancelled" })).toBeVisible();
  await expect.poll(() => changes.jsonValue()).toEqual([
    ["accepted", "confirmed", "held"],
    ["accepted", "cancelled", "lifted"],
  ]);
  await observer.close();
});

for (const damage of ["missing", "null", "blank URL", "stand-in mismatch"] as const) {
  test(`a saved meeting with ${damage} data keeps the receipt and cancellation available`, async ({ page }) => {
    await booked(page);
    await page.evaluate((damage) => {
      const key = "agely.product.v1";
      const saved = JSON.parse(localStorage.getItem(key)!) as {
        session: Record<string, { meeting?: { url: string; standIn: boolean } | null }>;
      };
      const session = Object.values(saved.session)[0];
      if (!session.meeting?.standIn) throw new Error("Expected a booked stand-in meeting");
      if (damage === "missing") delete session.meeting;
      else if (damage === "null") session.meeting = null;
      else if (damage === "blank URL") session.meeting.url = "";
      else session.meeting.standIn = false;
      localStorage.setItem(key, JSON.stringify(saved));
    }, damage);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Session confirmed" })).toBeVisible();
    await expect(page.getByText("$150 is held until the session has taken place.")).toBeVisible();
    await expect(page.getByText("Meeting link unavailable", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /Add to my calendar|Open the meeting link/ })).toHaveCount(0);
    if (damage === "missing") await productAudit(page, "missing meeting link");
    await page.getByRole("button", { name: "Cancel this session" }).press("Enter");
    await page.getByRole("button", { name: "Yes, cancel it" }).press("Enter");
    await expect(page.getByRole("heading", { name: "Session cancelled" })).toBeVisible();
    await expect(page.getByText("The hold on $150 was lifted. Nothing was charged.")).toBeVisible();
    expect(await paymentCount(page)).toBe(1);
  });
}

async function damageSessionTime(page: Page, field: "startsAt" | "endsAt"): Promise<void> {
  await page.evaluate((field) => {
    const key = "agely.product.v1";
    const saved = JSON.parse(localStorage.getItem(key)!) as { session: Record<string, { startsAt: string; endsAt: string }> };
    Object.values(saved.session)[0][field] = "not-a-date";
    localStorage.setItem(key, JSON.stringify(saved));
  }, field);
}

for (const field of ["startsAt", "endsAt"] as const) {
  test(`an unreadable session ${field} keeps the booking visible without time-dependent actions`, async ({ page }) => {
    const url = await booked(page);
    await damageSessionTime(page, field);
    if (field === "startsAt") {
      // An expired session must not offer completion either.
      await page.clock.setFixedTime(new Date(Date.now() + 5 * 86_400_000));
      await page.getByRole("link", { name: "Home", exact: true }).press("Enter");
      const link = page.getByRole("link", { name: /Session time unavailable/ });
      await expect(link).toContainText("Sam Ortiz");
      await productAudit(page, "unreadable session time on home");
      await link.press("Enter");
      await expect(page).toHaveURL(url);
    } else {
      await page.reload();
    }
    await expect(page.getByText("Session time unavailable", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Session", exact: true })).toBeFocused();
    await expect(page.getByText("With Sam Ortiz")).toBeVisible();
    await expect(page.getByText("$150 is held until the session has taken place.")).toBeVisible();
    await expect(page.getByRole("link", { name: /Add to my calendar|Open the meeting link/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Cancel this session|The session took place/ })).toHaveCount(0);
    await productAudit(page, `unreadable session ${field}`);
    if (field === "endsAt") {
      await productSignOut(page);
      await productSignIn(page, "sam@example.com");
      await page.getByRole("link", { name: /Ruth Adeyemi.*Session time unavailable/ }).press("Enter");
      await expect(page.getByText("With Ruth Adeyemi")).toBeVisible();
      await expect(page.getByText("Session time unavailable", { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Cancel this session" })).toHaveCount(0);
    }
    expect(await paymentCount(page)).toBe(1);
  });
}

test("an unreadable session date preserves released earnings and the completed booking", async ({ page }) => {
  const url = await booked(page);
  await page.clock.setFixedTime(new Date(Date.now() + 5 * 86_400_000));
  await page.reload();
  await page.getByRole("button", { name: "The session took place" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Session held" })).toBeVisible();
  await damageSessionTime(page, "startsAt");
  await page.getByRole("link", { name: "Earnings", exact: true }).press("Enter");
  const row = page.getByRole("row").filter({ hasText: "Sam Ortiz" });
  await expect(row).toContainText("Session time unavailable");
  await expect(row).toContainText("$135");
  await expect(page.getByText("You are owed $135.")).toBeVisible();
  await productAudit(page, "earnings with an unreadable session time");
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "Session held" })).toBeVisible();
  await expect(page.getByText("Session time unavailable", { exact: true })).toBeVisible();
  await expect(page.getByText(/Ruth Adeyemi is owed .*135/)).toBeVisible();
});

// Record both directions across reloads. An idempotent stand-in would hide duplicate requests.
async function observeSettlements(page: Page): Promise<string[]> {
  const calls: string[] = [];
  await page.exposeFunction("recordSettlement", (name: string) => { calls.push(name); });
  await page.route("**/src/product/standins/payments.ts", async (route) => {
    const response = await route.fetch();
    let source = await response.text();
    for (const action of ["lift", "release"]) {
      const method = `async ${action}(key) {`;
      expect(source).toContain(method);
      source = source.replace(method, `${method}\nawait window.recordSettlement("${action}");`);
    }
    await route.fulfill({ response, body: source });
  });
  return calls;
}

async function savedSettlement(page: Page) {
  return page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("agely.product.v1")!) as { session: Record<string, Session>; payment: Record<string, Payment> };
    const receipts = JSON.parse(localStorage.getItem("agely.product.payments.v1")!) as Record<string, PaymentRecord>;
    return { session: Object.values(saved.session)[0], payments: Object.values(saved.payment), receipts };
  });
}

async function interruptedCancellation(page: Page, stillOffline?: () => boolean) {
  await page.clock.setFixedTime(new Date("2026-11-16T13:00:00Z"));
  await booked(page);
  const calls = await observeSettlements(page);
  const interrupt = await holdFirstWrite(page, "session", stillOffline);
  interrupt();
  await page.getByRole("button", { name: "Cancel this session" }).press("Enter");
  const confirm = page.getByRole("button", { name: "Yes, cancel it" });
  await confirm.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("Your changes could not be saved. Please try again.");
  const { session, payments, receipts } = await savedSettlement(page);
  expect(session.state).toBe("confirmed");
  expect(payments).toMatchObject([{ id: session.proposalId, sessionId: session.id, amountCents: 15_000, state: "held" }]);
  expect(receipts).toEqual({ [session.proposalId]: { key: session.proposalId, amountCents: 15_000, state: "lifted", standIn: true } });
  expect(calls).toEqual(["lift"]);
  return { session, payments, receipts, calls, confirm };
}

test("a failed session repair can be retried from the keyboard without lifting twice", async ({ page }) => {
  // Keep storage unavailable throughout opening the detail, including any repeated React effects.
  let offline = true;
  const { session, payments, receipts, calls } = await interruptedCancellation(page, () => offline);
  await page.clock.setFixedTime(new Date(session.endsAt));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Session", exact: true })).toBeFocused();
  await expect(page.getByRole("alert")).toHaveText("Your changes could not be saved. Please try again.");
  await expect(page.getByRole("button", { name: /Cancel this session|The session took place/ })).toHaveCount(0);
  expect(await savedSettlement(page)).toEqual({ session, payments, receipts });
  await productAudit(page, "retry interrupted session repair");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeFocused();
  offline = false;
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Session cancelled" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByText("The hold on $150 was lifted. Nothing was charged.")).toBeVisible();
  expect(await savedSettlement(page)).toEqual({
    session: { ...session, state: "cancelled" },
    payments: [{ ...payments[0], state: "lifted" }],
    receipts,
  });
  expect(calls).toEqual(["lift"]);
});

for (const recovery of ["keyboard retry at the start", "reload after the end"] as const) {
  test(`a completed lift survives a failed save and ${recovery}`, async ({ page }) => {
    const { session, payments, receipts, calls, confirm } = await interruptedCancellation(page);
    if (recovery === "keyboard retry at the start") {
      await page.clock.setFixedTime(new Date(session.startsAt));
      await confirm.press("Enter");
    } else {
      await page.clock.setFixedTime(new Date(Date.parse(session.endsAt) + 1));
      await page.reload();
    }
    await expect(page.getByRole("heading", { name: "Session cancelled" })).toBeVisible();
    await expect(page.getByText("The hold on $150 was lifted. Nothing was charged.")).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Cancel this session|The session took place/ })).toHaveCount(0);
    expect(await savedSettlement(page)).toEqual({
      session: { ...session, state: "cancelled" },
      payments: [{ ...payments[0], state: "lifted" }],
      receipts,
    });
    await page.getByRole("link", { name: "Earnings", exact: true }).press("Enter");
    await expect(page.getByText("Nothing has been released to you yet.")).toBeVisible();
    await expect(page.getByText(/is held for sessions/)).toHaveCount(0);
    expect(calls).toEqual(["lift"]);
  });
}

for (const action of ["cancel", "mark held"] as const) {
  test(`session ${action} settles once while pending and allows keyboard retry after a failed save`, async ({ page }) => {
    await booked(page);
    const cancelling = action === "cancel";
    if (!cancelling) await page.clock.setFixedTime(new Date(Date.now() + 5 * 86_400_000));
    const calls = await observeSettlements(page);
    const release = await holdFirstWrite(page, "session");
    if (cancelling) await page.getByRole("button", { name: "Cancel this session" }).click();
    const button = page.getByRole("button", { name: cancelling ? "Yes, cancel it" : "The session took place" });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await button.focus();
    await button.evaluate((element) => {
      if (!(element instanceof HTMLButtonElement)) throw new Error("Expected a session button");
      element.click();
      element.click();
      element.parentElement?.querySelector<HTMLButtonElement>("button.secondary")?.click();
    });
    try {
      await expect.poll(() => calls).toEqual([cancelling ? "lift" : "release"]);
      await expect(button).toHaveAttribute("aria-disabled", "true");
      await expect(button).toHaveAttribute("aria-busy", "true");
      if (cancelling) await expect(page.getByRole("button", { name: "Keep the session" })).toHaveAttribute("aria-disabled", "true");
      await expect(button).toBeFocused();
    } finally {
      release();
    }
    await expect(page.getByRole("alert")).toHaveText(cancelling ? "Your changes could not be saved. Please try again." : "This session could not be marked as held.");
    await expect(button).toBeEnabled();
    await expect(button).toBeFocused();
    await expect(button).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("alert")).toBeInViewport({ ratio: 1 });
    expect(calls).toHaveLength(1);
    await productAudit(page, `session ${action} retry`);
    await button.press("Enter");
    await expect(page.getByRole("heading", { name: cancelling ? "Session cancelled" : "Session held" })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    // The first request succeeded. Only its local commit needs retrying.
    expect(calls).toEqual([cancelling ? "lift" : "release"]);
    expect(await paymentCount(page)).toBe(1);
    expect(errors).toEqual([]);
  });
}

test("session cancellation distinguishes a refused payment from a session that has started", async ({ page }) => {
  await booked(page);
  await page.getByRole("button", { name: "Cancel this session" }).click();
  await page.evaluate(() => localStorage.removeItem("agely.product.payments.v1"));
  const confirm = page.getByRole("button", { name: "Yes, cancel it" });
  await confirm.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("Your changes could not be saved. Please try again.");
  await page.clock.setFixedTime(new Date(Date.now() + 5 * 86_400_000));
  await confirm.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("This session can no longer be cancelled because it has started.");
});

test("either person can cancel before the session starts, and the hold is lifted", async ({ page }) => {
  const sessionUrl = await booked(page);
  await productSignOut(page);
  await productSignIn(page, "sam@example.com");
  await page.goto(sessionUrl);
  await page.getByRole("button", { name: "Cancel this session" }).click();
  await expect(page.getByText(/Cancelling lifts the hold/)).toBeVisible();
  await productAudit(page, "cancel confirmation");
  await page.getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(page.getByRole("heading", { name: "Session cancelled" })).toBeVisible();
  await expect(page.getByText("The hold on $150 was lifted. Nothing was charged.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel this session" })).toHaveCount(0);

  await productSignOut(page);
  await productSignIn(page, "seed-ruth@example.com");
  await page.goto(sessionUrl);
  await expect(page.getByRole("heading", { name: "Session cancelled" })).toBeVisible();
});

test("after the session, the expert marks it as held and sees what she is owed", async ({ page }) => {
  test.slow();
  const sessionUrl = await booked(page);
  // Before the end, it cannot be marked as held.
  await expect(page.getByRole("button", { name: "The session took place" })).toHaveCount(0);
  await page.getByRole("navigation", { name: "Your Agely" }).getByRole("link", { name: "Earnings" }).click();
  await expect(page.getByText("Nothing has been released to you yet.")).toBeVisible();
  await expect(page.getByText("$150 is held for sessions that have not been marked as held.")).toBeVisible();

  // The try-out clock stands in for waiting: the first suggested time is at most four days away.
  await page.getByRole("navigation", { name: "Your Agely" }).getByRole("link", { name: "Account" }).click();
  await expect(page.locator(".demo-stage .stand-in").filter({ hasText: "Try-out clock" })).toBeVisible();
  for (let day = 0; day < 5; day += 1) await page.getByRole("button", { name: "Move the clock forward one day" }).click();
  await expect(page.getByText("The clock is 5 days ahead of the real time.")).toBeVisible();
  await productAudit(page, "account with try-out clock");

  await page.goto(sessionUrl);
  await expect(page.getByRole("heading", { name: "Waiting to be marked as held" })).toBeVisible();
  await expect(page.getByText("$150 is held until the session has taken place.")).toBeVisible();
  await page.getByRole("button", { name: "The session took place" }).click();
  await expect(page.getByRole("heading", { name: "Session held" })).toBeVisible();
  await expect(page.getByText("$150 was released. Ruth Adeyemi is owed $135 after Agely's fee of $15.")).toBeVisible();
  await productAudit(page, "session held");

  await page.getByRole("navigation", { name: "Your Agely" }).getByRole("link", { name: "Earnings" }).click();
  await expect(page).toHaveURL(/#\/app\/expert\/earnings$/);
  const row = page.getByRole("row").filter({ hasText: "Sam Ortiz" });
  await expect(row).toContainText("$150");
  await expect(row).toContainText("$15");
  await expect(row).toContainText("$135");
  await expect(page.getByText("You are owed $135.")).toBeVisible();
  await expect(page.getByText("Payouts are made by hand in this version. Nothing has been sent to you.")).toBeVisible();
  await expect(page.locator('.demo-stage [data-stand-in="payments"]')).toContainText("no money has moved");
  await productAudit(page, "earnings");

  // The buyer sees the session as held too; it is the expert's step, not theirs.
  await productSignOut(page);
  await productSignIn(page, "sam@example.com");
  await page.goto(sessionUrl);
  await expect(page.getByRole("heading", { name: "Session held" })).toBeVisible();
});

test("a buyer waiting on a finished session cannot mark it as held", async ({ page }) => {
  const sessionUrl = await booked(page);
  await productSignOut(page);
  await productSignIn(page, "sam@example.com");
  await page.getByRole("navigation", { name: "Your Agely" }).getByRole("link", { name: "Account" }).click();
  for (let day = 0; day < 5; day += 1) await page.getByRole("button", { name: "Move the clock forward one day" }).click();
  await page.goto(sessionUrl);
  await expect(page.getByRole("heading", { name: "Waiting to be marked as held" })).toBeVisible();
  await expect(page.getByText("Ruth Adeyemi confirms that the session took place.")).toBeVisible();
  await expect(page.getByRole("button", { name: "The session took place" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Cancel this session" })).toHaveCount(0);
});
