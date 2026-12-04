// @vitest-environment happy-dom
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExpertProfile } from "../model/types";
import type { InterviewAnswer } from "../ports";
import { chooseRole } from "../usecases/account";
import { confirmBrief, draftBriefFromConversation } from "../usecases/brief";
import { myMatch, runMatch } from "../usecases/match";
import { testWorld, type TestWorld } from "../usecases/testing";
import { BuyerMatchScreen } from "./BuyerMatchScreen";
import type { ScreenProps } from "./shared";

const ANSWERS: readonly InterviewAnswer[] = [
  { questionId: "problem", text: "I'm about to sign with a contract manufacturer for the first time." },
  { questionId: "length", text: "30 minutes" },
  { questionId: "budget", text: "$50 to $100" },
];

const mounted: { readonly root: Root; readonly container: HTMLDivElement }[] = [];

afterEach(() => {
  for (const { root, container } of mounted.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
});

async function seedExpert(world: TestWorld, id: string, name: string, over: Partial<ExpertProfile>): Promise<void> {
  await world.ctx.ports.store.put("account", { id, email: `${id}@example.com`, name, roles: ["expert"], activeRole: "expert", createdAt: "2026-11-01T00:00:00.000Z" });
  await world.ctx.ports.store.put("profile", {
    id,
    headline: `${name}'s headline`,
    location: "",
    yearsExperience: 20,
    skills: [{ id: `${id}-s1`, tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "Minimum orders and agreement review.", source: { kind: "interview", turn: 1 } }],
    exampleProblems: [],
    priceRange: { min: 60, max: 90 },
    priceConfirmed: true,
    state: "published",
    selfDeclared: true,
    ...over,
  });
}

async function renderBuyerMatch(world: TestWorld, buyerId: string, go = vi.fn()) {
  const account = await world.ctx.ports.store.get("account", buyerId);
  if (account === null) throw new Error("no buyer account");
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  const props: ScreenProps = {
    ctx: world.ctx,
    account,
    params: {},
    route: "buyer-match",
    go,
    refresh: async () => {},
  };
  await act(async () => {
    root.render(<BuyerMatchScreen {...props} />);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return { container, go };
}

describe("BuyerMatchScreen", () => {
  it("shows up to 3 top candidates with plain-language reasons, puts overflow in others, and lets the buyer choose any candidate", async () => {
    const world = testWorld();
    const buyerId = await world.signInAs("sam@example.com");
    await chooseRole(world.ctx, "buyer");
    await seedExpert(world, "e1", "Ruth Adeyemi", { yearsExperience: 34, priceRange: { min: 60, max: 90 } });
    await seedExpert(world, "e2", "Nadia Silva", { yearsExperience: 20, priceRange: { min: 70, max: 95 } });
    await seedExpert(world, "e3", "Tariq Mansour", { yearsExperience: 18, priceRange: { min: 85, max: 100 } });
    await seedExpert(world, "e4", "Bloated Range", { yearsExperience: 45, priceRange: { min: 1, max: 500 } });
    await seedExpert(world, "harold", "Harold Brooks", {
      skills: [{ id: "h1", tag: "hospital-operations", label: "Hospital operations", description: "", source: { kind: "interview", turn: 1 } }],
    });

    const drafted = await draftBriefFromConversation(world.ctx, ANSWERS);
    if (!drafted.ok) throw new Error(drafted.error);
    await confirmBrief(world.ctx, drafted.value.id);
    await runMatch(world.ctx, drafted.value.id);

    const go = vi.fn();
    const { container } = await renderBuyerMatch(world, buyerId, go);

    expect(container.querySelector("h2")?.textContent).toBe("Agely found 3 matches for you");
    const cards = [...container.querySelectorAll(".card")];
    expect(cards).toHaveLength(3);
    expect(container.textContent).toContain("Bloated Range");
    expect(container.textContent).toContain("Harold Brooks");

    const proposeTariq = [...container.querySelectorAll("button")].find((btn) => btn.textContent === "Propose a session to Tariq Mansour");
    expect(proposeTariq).toBeDefined();
    await act(async () => {
      proposeTariq?.click();
    });

    const stored = await myMatch(world.ctx, drafted.value.id);
    if (!stored.ok || stored.value === null) throw new Error("no stored match");
    expect(stored.value.match.selectedExpertId).toBe("e3");
    expect(go).toHaveBeenCalledWith("buyer-proposal");
  });
});
