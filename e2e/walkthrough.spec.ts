import { expect, test } from "@playwright/test";
import { jumpTo, next, revealConversation, start } from "./helpers";

test.describe("US1 — Margaret onboards and prices", () => {
  test("talks, changes her profile by replying, publishes, and names her price", async ({ page }) => {
    await start(page);
    await expect(page.getByText("Now: Margaret, the expert")).toBeVisible();
    await expect(page.getByText("This conversation stands in for a voice interview.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
    await revealConversation(page);
    await next(page);

    await expect(page.getByText("Draft — not published")).toBeVisible();
    await expect(page.getByText("From the interview (line 6)")).toBeVisible();
    await expect(page.getByText("From: Supplier audit checklist.pdf")).toBeVisible();
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();

    await page.getByRole("button", { name: /Call the first one/ }).click();
    await expect(page.locator(".competency__label").first()).toHaveText("Contract manufacturing negotiation");
    await expect(page.getByText("Done — I've renamed it.")).toBeVisible();

    await page.getByRole("button", { name: "Publish my profile" }).click();
    await expect(page.getByText("Published", { exact: true })).toBeVisible();
    await expect(page.getByText(/Credentials are self-declared/)).toBeVisible();
    await next(page);

    await expect(page.getByRole("heading", { name: "What should Margaret charge?" })).toBeVisible();
    await expect(page.getByText("$60–$90 per 15 minutes").first()).toBeVisible();
    await page.getByRole("button", { name: /I'd rather charge \$65–\$95/ }).click();
    await expect(page.getByText("$65–$95 per 15 minutes", { exact: true })).toBeVisible();
    await expect(page.getByText("Not confirmed yet")).toBeVisible();
    await page.getByRole("button", { name: "Confirm my price" }).click();
    await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeEnabled();
  });

  test("can also type a change as the alternative to talking", async ({ page }) => {
    await start(page);
    await revealConversation(page);
    await next(page);
    await page.getByText("Or type the change yourself").click();
    const field = page.getByLabel("Rename “Supplier negotiation”");
    await field.fill("Negotiating with suppliers");
    await page.locator(".field-row").filter({ has: field }).getByRole("button", { name: "Save name" }).click();
    await expect(page.locator(".competency__label").nth(1)).toHaveText("Negotiating with suppliers");
  });
});

test.describe("US2 — Dev's brief and match", () => {
  test("an oversized budget stays unconfirmed and reopens without numeric error text", async ({ page }) => {
    await jumpTo(page, "Dev's brief");
    await revealConversation(page);
    await next(page);
    const lowest = page.getByLabel(/Budget from/);
    const highest = page.getByLabel(/Budget up to/);
    await highest.fill("9007199254740993");
    await page.getByRole("button", { name: "Confirm my brief" }).click();
    await expect(page.getByRole("alert")).toContainText("whole dollar amounts");
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await next(page);
    await expect(lowest).toHaveValue("50");
    await expect(highest).toHaveValue("");
    await highest.fill("１００");
    await page.getByRole("button", { name: "Confirm my brief" }).click();
    await expect(page.getByText("Budget: $50–$100 per 15 minutes")).toBeVisible();
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeEnabled();
  });

  test("confirms a brief and sees why Margaret is the match", async ({ page }) => {
    await jumpTo(page, "Dev's brief");
    await expect(page.getByText("Now: Dev, the buyer")).toBeVisible();
    await revealConversation(page);
    await next(page);

    await expect(page.getByText("Draft — check and confirm")).toBeVisible();
    await expect(page.getByLabel("The problem, in one sentence")).toHaveValue(/commercial terms/);
    await expect(page.getByText("30 minutes (2 × 15 min)")).toBeVisible();
    await expect(page.getByText("Budget: $50–$100 per 15 minutes")).toBeVisible();
    await page.getByRole("button", { name: "Confirm my brief" }).click();
    await next(page);

    await expect(page.getByRole("heading", { name: "Agely matched Dev with Margaret Okafor" })).toBeVisible();
    await expect(page.getByText("Price overlap: $60–$90 per 15 minutes")).toBeVisible();
    await expect(page.getByText(/covers what you need: “Contract manufacturing terms”/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Why not the others" })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Harold Brooks" })).toContainText("Doesn't list");
    await expect(page.getByRole("listitem").filter({ hasText: "Lin Zhao" })).toContainText("$120–$160");
  });

  test("keeps an alternate match honest and recovers Margaret's booking path", async ({ page }) => {
    await jumpTo(page, "Match");
    await page.getByRole("button", { name: "Back", exact: true }).press("Enter");
    await page.locator("#budget-max").fill("160");
    await page.locator("#budget-min").fill("120");
    await page.getByRole("button", { name: "Confirm my brief" }).press("Enter");
    await next(page);

    await expect(page.getByRole("heading", { name: "Agely matched Dev with Lin Zhao" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
    await expect(page.getByText("Only Margaret takes bookings in this demo.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Next", exact: true })).toHaveAccessibleDescription("Only Margaret takes bookings in this demo.");
    await expect(page.getByText("Go back to edit the brief, or choose “Book & pay” to restart with the sample data.")).toBeVisible();

    await page.getByRole("button", { name: "Back", exact: true }).press("Enter");
    await page.locator("#budget-min").fill("50");
    await page.locator("#budget-max").fill("100");
    await page.getByRole("button", { name: "Confirm my brief" }).press("Enter");
    await next(page);
    await expect(page.getByRole("heading", { name: "Agely matched Dev with Margaret Okafor" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeEnabled();
    await next(page);
    await expect(page.getByRole("heading", { name: "Dev proposes a session to Margaret" })).toBeVisible();
    await expect(page.getByLabel(/Price per 15 minutes/)).toHaveValue("75");
  });
});

test.describe("US3 — book, pay, debrief, engine", () => {
  test("keeps an accepted proposal immutable and shows the same receipt when going Back", async ({ page }) => {
    await jumpTo(page, "Book & pay");
    const back = page.getByRole("button", { name: "Back", exact: true });
    const receipt = page.getByText("Dev Patel asks for 30 minutes at $75 per 15 minutes: $150 in total.");
    const problem = page.getByText(/Review the commercial terms of my first contract/);
    await page.getByRole("button", { name: "Send proposal to Margaret" }).press("Enter");
    await next(page);
    await page.getByRole("button", { name: "Accept", exact: true }).press("Enter");
    await next(page);

    await back.press("Enter");
    await expect(receipt).toBeVisible();
    await expect(page.getByText("Margaret accepted.")).toBeVisible();
    await back.press("Enter");

    await expect(receipt).toBeVisible();
    await expect(page.getByText("Margaret accepted.")).toBeVisible();
    await expect(page.getByText("Sent to Margaret. Waiting for her answer.")).toHaveCount(0);
    await expect(page.getByRole("group", { name: "Length" })).toHaveCount(0);
    await expect(page.getByLabel(/Price per 15 minutes/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Send proposal to Margaret" })).toHaveCount(0);

    await back.press("Enter");
    await back.press("Enter");
    await page.getByLabel("The problem, in one sentence").fill("A new contract question");
    await page.getByRole("button", { name: "Confirm my brief" }).press("Enter");
    await next(page);
    await next(page);
    await expect(problem).toBeVisible();
    await next(page);
    await expect(problem).toBeVisible();
    await expect(receipt).toBeVisible();
    await expect(page.getByText("Margaret accepted.")).toBeVisible();

    await back.press("Enter");
    await back.press("Enter");
    await back.press("Enter");
    await page.locator("#budget-max").fill("160");
    await page.locator("#budget-min").fill("120");
    await page.getByRole("button", { name: "Confirm my brief" }).press("Enter");
    await next(page);
    await expect(page.getByRole("heading", { name: "Agely matched Dev with Lin Zhao" })).toBeVisible();
    await expect(page.getByText("Your booking with Margaret is unchanged.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeEnabled();
    await next(page);
    await expect(receipt).toBeVisible();
    await expect(page.getByText("Margaret accepted.")).toBeVisible();
    await expect(page.getByLabel(/Price per 15 minutes/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Send proposal to Margaret" })).toHaveCount(0);
  });

  test("requires a new explicit proposal after Margaret changes her confirmed price", async ({ page }) => {
    await jumpTo(page, "Book & pay");
    await page.getByLabel(/Price per 15 minutes/).fill("75");
    await page.getByRole("button", { name: "Send proposal to Margaret" }).click();
    await next(page);
    await page.getByRole("button", { name: "Back", exact: true }).click();
    for (let i = 0; i < 4; i += 1) await page.getByRole("button", { name: "Back", exact: true }).click();

    await page.getByText("Or type your own range").click();
    await page.getByLabel("Lowest price per 15 minutes ($)").fill("80");
    await page.getByLabel("Highest price per 15 minutes ($)").fill("90");
    await page.getByRole("button", { name: "Use this range" }).click();
    await page.getByRole("button", { name: "Confirm my price" }).press("Enter");
    for (let i = 0; i < 4; i += 1) await next(page);

    await expect(page.getByRole("button", { name: "Send proposal to Margaret" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
    await expect(page.getByRole("alert")).toContainText("$75 is outside the range you and Margaret share ($80–$90)");
    await page.getByLabel(/Price per 15 minutes/).fill("80");
    await page.getByRole("button", { name: "Send proposal to Margaret" }).press("Enter");
    await next(page);
    await expect(page.getByText("Dev Patel asks for 30 minutes at $80 per 15 minutes: $160 in total.")).toBeVisible();
    await page.getByRole("button", { name: "Accept", exact: true }).press("Enter");
    await next(page);
    await expect(page.getByRole("heading", { name: "Session confirmed" })).toBeVisible();
  });

  test("an oversized proposal stays unsent and can be corrected after going back", async ({ page }) => {
    await jumpTo(page, "Book & pay");
    const price = page.getByLabel(/Price per 15 minutes/);
    const send = page.getByRole("button", { name: "Send proposal to Margaret" });
    await price.fill("9".repeat(308));
    await send.press("Enter");
    await expect(page.getByRole("alert")).toContainText("whole-dollar price");
    await expect(page.getByText("Total: — for 30 minutes")).toBeVisible();
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();

    await page.getByRole("button", { name: "Back", exact: true }).click();
    await next(page);
    await expect(price).toHaveValue("");
    await price.fill("७५");
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.getByText("Total: $150 for 30 minutes")).toBeVisible();
    await send.press("Enter");
    await next(page);
    await expect(page.getByRole("button", { name: "Accept", exact: true })).toBeVisible();
  });

  test("books inside the overlap, releases payment, and grows the engine", async ({ page }) => {
    await jumpTo(page, "Book & pay");
    await expect(page.getByText("Now: Dev, the buyer")).toBeVisible();

    const price = page.getByLabel(/Price per 15 minutes/);
    await price.fill("95");
    await expect(page.getByRole("alert")).toContainText("$95 is outside the range you and Margaret share ($60–$90)");
    await price.fill("75");
    await expect(page.getByText("Total: $150 for 30 minutes")).toBeVisible();
    await page.getByRole("button", { name: "Send proposal to Margaret" }).click();
    await expect(page.getByText("Sent to Margaret. Waiting for her answer.")).toBeVisible();
    await next(page);

    await expect(page.getByText("Now: Margaret, the expert")).toBeVisible();
    await expect(page.getByText("Nothing is booked or charged until Margaret accepts.")).toBeVisible();
    await page.getByRole("button", { name: "Accept", exact: true }).click();
    await next(page);

    await expect(page.getByText("Now: Margaret and Dev")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Session confirmed" })).toBeVisible();
    await expect(page.getByText("Demo link — not a real meeting")).toBeVisible();
    await expect(page.getByText("https://meet.example.com/agely-demo-s1")).toBeVisible();
    await expect(page.getByText("Payment held until the session takes place")).toBeVisible();
    await page.getByRole("button", { name: "Mark the session as held" }).click();
    await expect(page.getByText("Released to Margaret")).toBeVisible();
    await next(page);

    await revealConversation(page);
    await next(page);
    await expect(page.getByText("Proposed", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
    await page.getByRole("button", { name: "Approve for my engine" }).click();
    await expect(page.getByText("Approved", { exact: true })).toBeVisible();
    await next(page);

    await expect(page.getByRole("heading", { name: "Margaret's engine" })).toBeVisible();
    const stats = page.locator(".stat-row");
    await expect(stats).toContainText("1workflow");
    await expect(stats).toContainText("1session completed");
    await expect(stats).toContainText("$150earned");
    await expect(page.getByText("First read of a contract-manufacturing agreement")).toBeVisible();
  });
});
