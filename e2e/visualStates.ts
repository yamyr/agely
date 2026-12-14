import { expect, type Page } from "@playwright/test";
import { jumpTo, next, revealConversation } from "./helpers";

/**
 * Application states captured by the visual suite. A state is a screen plus the conditions that
 * put it there, so a change can be reviewed where it shows. Each entry says which components it
 * renders and why it is worth a screenshot; tools/regression-bench/impact.mjs reads both fields.
 *
 * Add a state only when it renders something no other state does: a component, a branch of a
 * component, or a condition (validation, empty, completed, alternate flow) a change could break.
 */
export interface VisualState {
  /** Stable snapshot file name. The first three keep the pilot's original reviewed names. */
  readonly snapshot: string;
  readonly app: "walkthrough";
  readonly screen: string;
  readonly state: string;
  /** How the state is reached, for the manifest and the HTML report. */
  readonly scenario: string;
  /** Source files whose output this state shows, relative to the repository root. */
  readonly components: readonly string[];
  readonly why: string;
  /** A validation message (role="alert") is part of this state. Any other alert is unexpected. */
  readonly expectAlert?: boolean;
  readonly setup: (page: Page) => Promise<void>;
  /** The step's region name (its title in src/demo/state/steps.ts). */
  readonly region: string;
  /** The screen's own heading in this state, where it identifies the state. */
  readonly heading?: string;
}

const S = "src/demo/screens/";
const CHROME = ["src/demo/chrome/DemoChrome.tsx", "src/demo/chrome/PersonaBanner.tsx"];
const CONVERSATION = "src/demo/chrome/Conversation.tsx";

const click = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const back = (page: Page) => click(page, "Back");

/** Book the scripted session: Dev proposes 2 × $75, Margaret accepts. Ends on the session step. */
async function book(page: Page): Promise<void> {
  await jumpTo(page, "Book & pay");
  await click(page, "Send proposal to Margaret");
  await next(page);
  await click(page, "Accept");
  await next(page);
}

/** Dev's brief with a budget only Lin Zhao fits (the alternate-match flow). */
async function briefForLin(page: Page): Promise<void> {
  await page.locator("#budget-max").fill("160");
  await page.locator("#budget-min").fill("120");
  await click(page, "Confirm my brief");
  await next(page);
}

export const VISUAL_STATES: readonly VisualState[] = [
  {
    snapshot: "welcome", app: "walkthrough", screen: "start", state: "default", scenario: "open the app",
    components: [`${S}StartScreen.tsx`, ...CHROME], why: "First screen; agent status and story introduction.",
    region: "Meet Margaret and Dev",
    setup: async (page) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { name: "Live agent: off in the browser preview" })).toBeVisible();
    },
  },
  {
    snapshot: "interview--completed", app: "walkthrough", screen: "interview", state: "completed",
    scenario: "chapter Margaret onboards, reveal every line",
    components: [`${S}InterviewScreen.tsx`, CONVERSATION, ...CHROME], why: "Conversation turns, speaker labels and the finished control.",
    region: "Margaret talks to the onboarding agent",
    setup: async (page) => {
      await jumpTo(page, "Margaret onboards");
      await revealConversation(page);
    },
  },
  {
    snapshot: "profile--draft", app: "walkthrough", screen: "profile", state: "draft",
    scenario: "finish the interview, Next",
    components: [`${S}ProfileScreen.tsx`, CONVERSATION, ...CHROME], why: "Unpublished profile: draft badge, skills and their sources, publish action.",
    region: "Margaret reviews her draft profile",
    heading: "Margaret's draft profile",
    setup: async (page) => {
      await jumpTo(page, "Margaret onboards");
      await revealConversation(page);
      await next(page);
    },
  },
  {
    snapshot: "pricing", app: "walkthrough", screen: "price", state: "suggested-unconfirmed", scenario: "chapter Price",
    components: [`${S}PriceScreen.tsx`, CONVERSATION, ...CHROME], why: "Agent price suggestion with reasons, unconfirmed draft.",
    region: "Margaret sets her price",
    heading: "What should Margaret charge?",
    setup: (page) => jumpTo(page, "Price"),
  },
  {
    snapshot: "brief-chat--completed", app: "walkthrough", screen: "briefChat", state: "completed",
    scenario: "chapter Dev's brief, reveal every line",
    components: [`${S}InterviewScreen.tsx`, CONVERSATION, ...CHROME], why: "Buyer conversation as Dev, a different persona banner.",
    region: "Dev describes his problem",
    setup: async (page) => {
      await jumpTo(page, "Dev's brief");
      await revealConversation(page);
    },
  },
  {
    snapshot: "brief--invalid-budget-revisited", app: "walkthrough", screen: "brief", state: "invalid-budget-revisited",
    scenario: "chapter Match, Back, type a non-number budget, Back, Next",
    components: [`${S}BriefScreen.tsx`, "src/i18n/digits.ts", ...CHROME],
    why: "An invalid stored budget shown after the screen remounts (v0.2.1 changed the input's initial value).",
    region: "Dev checks his brief",
    heading: "Dev's brief",
    setup: async (page) => {
      await jumpTo(page, "Match");
      await back(page);
      await page.locator("#budget-min").fill("abc");
      await back(page);
      await next(page);
    },
  },
  {
    snapshot: "expert-matching", app: "walkthrough", screen: "match", state: "margaret-matched", scenario: "chapter Match",
    components: [`${S}MatchScreen.tsx`, "src/demo/domain/match.ts", "site/matching/price-fit.js", ...CHROME],
    why: "Scripted match with price overlap and the other experts' reasons.",
    region: "Agely finds a match",
    heading: "Agely matched Dev with Margaret Okafor",
    setup: (page) => jumpTo(page, "Match"),
  },
  {
    snapshot: "match--other-expert", app: "walkthrough", screen: "match", state: "other-expert",
    scenario: "chapter Match, Back, budget $120–$160, confirm, Next",
    components: [`${S}MatchScreen.tsx`, "src/demo/domain/match.ts", ...CHROME],
    why: "Alternate match: notice, blocked Next and its reason (changed in v0.2.1).",
    region: "Agely finds a match",
    heading: "Agely matched Dev with Lin Zhao",
    setup: async (page) => {
      await jumpTo(page, "Match");
      await back(page);
      await briefForLin(page);
    },
  },
  {
    snapshot: "match--other-expert-after-booking", app: "walkthrough", screen: "match", state: "other-expert-after-booking",
    scenario: "book the session, Back ×4 to the brief, budget $120–$160, confirm, Next",
    components: [`${S}MatchScreen.tsx`, ...CHROME],
    why: "Alternate match once Margaret's booking exists: the booking-unchanged notice (added in v0.2.1).",
    region: "Agely finds a match",
    heading: "Agely matched Dev with Lin Zhao",
    setup: async (page) => {
      await book(page);
      for (let i = 0; i < 4; i += 1) await back(page);
      await briefForLin(page);
    },
  },
  {
    snapshot: "proposal--default", app: "walkthrough", screen: "proposal", state: "default", scenario: "chapter Book & pay",
    components: [`${S}ProposalScreen.tsx`, "src/demo/domain/proposal.ts", ...CHROME],
    why: "Length choice, price field and total before sending.",
    region: "Dev proposes a session",
    heading: "Dev proposes a session to Margaret",
    setup: (page) => jumpTo(page, "Book & pay"),
  },
  {
    snapshot: "proposal--out-of-range-sent", app: "walkthrough", screen: "proposal", state: "out-of-range-after-send",
    scenario: "chapter Book & pay, price $95, Send",
    components: [`${S}ProposalScreen.tsx`, `${S}shared.tsx`, "src/demo/domain/proposal.ts", ...CHROME],
    why: "Validation error after trying to send (v0.2.1 stopped showing it twice).", expectAlert: true,
    region: "Dev proposes a session",
    heading: "Dev proposes a session to Margaret",
    setup: async (page) => {
      await jumpTo(page, "Book & pay");
      await page.getByLabel(/Price per 15 minutes/).fill("95");
      await click(page, "Send proposal to Margaret");
    },
  },
  {
    snapshot: "proposal--declined", app: "walkthrough", screen: "proposal", state: "declined",
    scenario: "chapter Book & pay, Send, Next, Decline",
    components: [`${S}ProposalScreen.tsx`, `${S}AcceptScreen.tsx`, `${S}shared.tsx`, ...CHROME],
    why: "Back at the proposal after Margaret declines, with the declined notice.",
    region: "Dev proposes a session",
    heading: "Dev proposes a session to Margaret",
    setup: async (page) => {
      await jumpTo(page, "Book & pay");
      await click(page, "Send proposal to Margaret");
      await next(page);
      await click(page, "Decline");
    },
  },
  {
    snapshot: "proposal--accepted-readonly", app: "walkthrough", screen: "proposal", state: "accepted-readonly",
    scenario: "book the session, Back ×2",
    components: [`${S}ProposalScreen.tsx`, `${S}AcceptScreen.tsx`, ...CHROME],
    why: "Accepted terms shown read-only on revisit (added in v0.2.1).",
    region: "Dev proposes a session",
    heading: "Dev proposes a session to Margaret",
    setup: async (page) => {
      await book(page);
      await back(page);
      await back(page);
    },
  },
  {
    snapshot: "accept--pending", app: "walkthrough", screen: "accept", state: "pending",
    scenario: "chapter Book & pay, Send, Next",
    components: [`${S}AcceptScreen.tsx`, ...CHROME], why: "Margaret's decision: terms, Accept and Decline.",
    region: "Margaret answers Dev's proposal",
    heading: "Dev would like a session with Margaret",
    setup: async (page) => {
      await jumpTo(page, "Book & pay");
      await click(page, "Send proposal to Margaret");
      await next(page);
    },
  },
  {
    snapshot: "session--booked", app: "walkthrough", screen: "session", state: "booked-payment-held",
    scenario: "book the session (clock pinned)",
    components: [`${S}SessionScreen.tsx`, "src/demo/state/dates.ts", ...CHROME],
    why: "Confirmed booking: date, price breakdown, demo call link, payment held.",
    region: "The session is booked",
    heading: "Session confirmed",
    setup: book,
  },
  {
    snapshot: "session--released", app: "walkthrough", screen: "session", state: "held-payment-released",
    scenario: "book the session, Mark the session as held",
    components: [`${S}SessionScreen.tsx`, "src/demo/state/reducer.ts", ...CHROME],
    why: "Completed session: payment released, action gone.",
    region: "The session is booked",
    heading: "Session confirmed",
    setup: async (page) => {
      await book(page);
      await click(page, "Mark the session as held");
      await expect(page.getByText("Released to Margaret")).toBeVisible();
    },
  },
  {
    snapshot: "debrief--completed", app: "walkthrough", screen: "debrief", state: "completed",
    scenario: "chapter Debrief, reveal every line",
    components: [`${S}InterviewScreen.tsx`, CONVERSATION, ...CHROME], why: "Debrief conversation after the session.",
    region: "The agent debriefs Margaret",
    setup: async (page) => {
      await jumpTo(page, "Debrief");
      await revealConversation(page);
    },
  },
  {
    snapshot: "workflow--proposed", app: "walkthrough", screen: "workflow", state: "proposed",
    scenario: "chapter Debrief, reveal every line, Next",
    components: [`${S}WorkflowScreen.tsx`, ...CHROME], why: "Proposed workflow awaiting approval.",
    region: "Margaret reviews a new workflow",
    setup: async (page) => {
      await jumpTo(page, "Debrief");
      await revealConversation(page);
      await next(page);
      await expect(page.getByRole("button", { name: "Approve for my engine" })).toBeVisible();
    },
  },
  {
    snapshot: "engine--completed", app: "walkthrough", screen: "engine", state: "completed", scenario: "chapter Engine",
    components: [`${S}EngineScreen.tsx`, "src/demo/state/reducer.ts", ...CHROME],
    why: "Earnings, completed sessions and approved workflow after the full story.",
    region: "Margaret's engine",
    setup: (page) => jumpTo(page, "Engine"),
  },
];
