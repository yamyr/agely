import AxeBuilder from "@axe-core/playwright";
import { type Page, expect } from "@playwright/test";

/** Constitution principle I on one board page: axe WCAG 2.1 AA, the 16px floor, no overflow. */
export async function productAudit(page: Page, where: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), `accessibility on ${where}`).toEqual([]);
  const tooSmall = await page.evaluate(() =>
    Array.from(document.body.querySelectorAll<HTMLElement>("*"))
      .filter((el) => (Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "") || el.matches("input:not([type=radio]):not([type=checkbox]), select, textarea")) && el.offsetParent !== null)
      .filter((el) => Number.parseFloat(getComputedStyle(el).fontSize) < 16)
      .map((el) => `${el.tagName}.${el.className}`),
  );
  expect(tooSmall, `text below 16px on ${where}`).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `overflow on ${where}`).toBeLessThanOrEqual(0);
}

const BOARD_KEY = "agely.board.v1";

/** Seeds two public profiles and one reply in the browser stand-in store before page load. */
export async function seedBoardProfiles(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    if (localStorage.getItem(key) !== null) return;
    const doc = {
      profiles: {
        "seed-margaret": {
          id: "seed-margaret",
          name: "Margaret Okafor",
          headline: "Retired procurement director from Columbus, Ohio.",
          summary: "34 years choosing suppliers and negotiating manufacturing contracts.",
          yearsExperience: 34,
          location: "Columbus, Ohio",
          skills: [
            {
              id: "m-s1",
              tag: "contract-manufacturing",
              label: "Contract manufacturing terms",
              description: "Minimum orders, tooling ownership, payment and acceptance terms with contract manufacturers.",
              source: { kind: "interview", turn: 1 },
            },
          ],
          contactNote: "Leave a question on this thread",
          manageTokenHash: "0000000000000000000000000000000000000000000000000000000000000000",
          createdAt: "2026-12-06T12:00:00.000Z",
          updatedAt: "2026-12-06T12:00:00.000Z",
        },
        "seed-harold": {
          id: "seed-harold",
          name: "Harold Brooks",
          headline: "Hospital operations and staff scheduling.",
          summary: "30 years running hospital wards and vendor contracts.",
          yearsExperience: 30,
          location: "Leeds, England",
          skills: [
            {
              id: "h-s1",
              tag: "hospital-operations",
              label: "Hospital and clinic operations",
              description: "Running wards and clinics day to day.",
              source: { kind: "interview", turn: 1 },
            },
          ],
          contactNote: "",
          manageTokenHash: "1111111111111111111111111111111111111111111111111111111111111111",
          createdAt: "2026-12-05T12:00:00.000Z",
          updatedAt: "2026-12-05T12:00:00.000Z",
        },
      },
      replies: {
        "seed-margaret": [
          {
            id: "seed-reply-1",
            profileId: "seed-margaret",
            authorName: "Dev Patel",
            message: "What do you check first on tooling clauses?",
            createdAt: "2026-12-06T15:00:00.000Z",
          },
        ],
        "seed-harold": [],
      },
    };
    localStorage.setItem(key, JSON.stringify(doc));
  }, BOARD_KEY);
}
