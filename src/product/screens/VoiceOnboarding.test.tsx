// @vitest-environment happy-dom
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { VoicePort } from "../ports";
import { chooseRole } from "../usecases/account";
import { myProfile } from "../usecases/profile";
import { testWorld, type TestWorld } from "../usecases/testing";
import { BuyerBriefScreen } from "./BuyerBriefScreen";
import { ExpertInterviewScreen } from "./ExpertInterviewScreen";
import { ExpertPriceScreen } from "./ExpertPriceScreen";
import { ExpertProfileScreen } from "./ExpertProfileScreen";
import type { ScreenProps } from "./shared";

const mounted: { readonly root: Root; readonly container: HTMLDivElement }[] = [];

afterEach(() => {
  for (const { root, container } of mounted.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
});

function withVoice(world: TestWorld, transcripts: string[]): { readonly spoken: string[] } {
  const spoken: string[] = [];
  const voice: VoicePort = {
    status: { service: "voice", connected: true, label: "Voice ready" },
    capabilities: () => ({ canListen: true, canSpeak: true }),
    async listen() {
      const next = transcripts.shift();
      return next === undefined ? { ok: false, error: "no-speech" } : { ok: true, transcript: next };
    },
    cancelListen() {},
    async speak(text) {
      spoken.push(text);
      return true;
    },
    stopSpeaking() {},
  };
  Object.assign(world.ctx.ports, { voice });
  return { spoken };
}

async function mountScreen(
  world: TestWorld,
  accountId: string,
  render: (props: ScreenProps) => React.ReactNode,
  route: ScreenProps["route"],
  go = vi.fn(),
) {
  const account = await world.ctx.ports.store.get("account", accountId);
  if (account === null) throw new Error("missing account");
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  const props: ScreenProps = { ctx: world.ctx, account, params: {}, route, go, refresh: async () => {} };
  await act(async () => {
    root.render(render(props));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return { container, go };
}

async function clickButton(container: HTMLElement, text: string) {
  const button = [...container.querySelectorAll("button")].find((btn) => btn.textContent?.trim() === text);
  if (button === undefined) throw new Error(`Missing button: ${text}`);
  await act(async () => {
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe("voice-first onboarding and non-destructive retries", () => {
  it("completes expert name, interview, read-aloud, and price draft by voice without auto-confirming", async () => {
    const world = testWorld();
    const id = await world.signInAs("voice-expert@example.com");
    await chooseRole(world.ctx, "expert");
    const { spoken } = withVoice(world, [
      "Ruth Adeyemi",
      "I ran procurement for a manufacturer for 34 years.",
      "Choosing suppliers and negotiating contracts.",
      "I renegotiated tooling ownership before signing.",
      "Leeds, England",
      "60 to 90 per 15 minutes",
    ]);

    const go = vi.fn();
    const interview = await mountScreen(world, id, (p) => <ExpertInterviewScreen {...p} />, "expert-interview", go);
    await clickButton(interview.container, "Speak your name");
    await clickButton(interview.container, "Read question aloud");
    expect(spoken.length).toBe(1);
    for (let i = 0; i < 4; i += 1) {
      await clickButton(interview.container, "Speak your answer");
    }

    expect(go).toHaveBeenCalledWith("expert-profile");
    const saved = await myProfile(world.ctx);
    expect(saved).toMatchObject({
      ok: true,
      value: {
        state: "draft",
        priceConfirmed: false,
        yearsExperience: 34,
        exampleProblems: ["I renegotiated tooling ownership before signing."],
      },
    });

    // Spoken price populates inputs without confirming price automatically.
    const price = await mountScreen(world, id, (p) => <ExpertPriceScreen {...p} />, "expert-price");
    await clickButton(price.container, "Speak your price");
    expect((price.container.querySelector("#price-min") as HTMLInputElement).value).toBe("60");
    expect((price.container.querySelector("#price-max") as HTMLInputElement).value).toBe("90");
    expect((await myProfile(world.ctx))).toMatchObject({ ok: true, value: { priceConfirmed: false } });
  });

  it("keeps all prior answers intact when an interview or buyer brief is unmatched", async () => {
    const world = testWorld();
    const expertId = await world.signInAs("pat@example.com");
    await chooseRole(world.ctx, "expert");
    withVoice(world, ["Pat", "I worked in community gardens.", "Mentoring neighbors.", "Helping organize tools.", "York"]);
    const interview = await mountScreen(world, expertId, (p) => <ExpertInterviewScreen {...p} />, "expert-interview");
    await clickButton(interview.container, "Speak your name");
    for (let i = 0; i < 4; i += 1) {
      await clickButton(interview.container, "Speak your answer");
    }
    expect(interview.container.querySelector('[role="alert"]')?.textContent).toContain("couldn't find a skill");
    expect(interview.container.textContent).toContain("I worked in community gardens.");
    expect(interview.container.textContent).toContain("Mentoring neighbors.");
    expect(interview.container.textContent).toContain("Helping organize tools.");

    // Buyer brief also retains earlier answers when unmatched.
    const buyerId = await world.signInAs("buyer-unmatched@example.com");
    await chooseRole(world.ctx, "buyer");
    withVoice(world, ["I want help with gardening.", "30 minutes", "$50 to $100"]);
    const brief = await mountScreen(world, buyerId, (p) => <BuyerBriefScreen {...p} />, "buyer-brief");
    for (let i = 0; i < 3; i += 1) {
      await clickButton(brief.container, "Speak your answer");
    }
    expect(brief.container.querySelector('[role="alert"]')?.textContent).toContain("couldn't tell");
    expect(brief.container.textContent).toContain("I want help with gardening.");
    expect(brief.container.textContent).toContain("30 minutes");
    expect(brief.container.textContent).toContain("$50 to $100");
  });

  it("displays and edits example problems on ExpertProfileScreen without auto-publishing", async () => {
    const world = testWorld();
    const id = await world.signInAs("edit-example@example.com");
    await chooseRole(world.ctx, "expert");
    withVoice(world, ["Pat", "34 years procurement.", "Choosing suppliers.", "Cut unit costs by 18%.", "Ohio", "Renegotiated tooling ownership."]);
    const interview = await mountScreen(world, id, (p) => <ExpertInterviewScreen {...p} />, "expert-interview");
    await clickButton(interview.container, "Speak your name");
    for (let i = 0; i < 4; i += 1) await clickButton(interview.container, "Speak your answer");

    const profile = await mountScreen(world, id, (p) => <ExpertProfileScreen {...p} />, "expert-profile");
    expect(profile.container.textContent).toContain("Cut unit costs by 18%.");
    await clickButton(profile.container, "Speak an example problem");
    expect((await myProfile(world.ctx))).toMatchObject({
      ok: true,
      value: { state: "draft", exampleProblems: ["Renegotiated tooling ownership."] },
    });
  });
});
