// @vitest-environment happy-dom
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExpertProfile } from "../model/types";
import type { InterviewAnswer } from "../ports";
import { chooseRole } from "../usecases/account";
import { declineProposal, sendProposal } from "../usecases/booking";
import { confirmBrief, draftBriefFromConversation } from "../usecases/brief";
import { runMatch, selectMatchExpert } from "../usecases/match";
import { testWorld, type TestWorld } from "../usecases/testing";
import { BuyerProposalScreen } from "./BuyerProposalScreen";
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

async function seedExpert(world: TestWorld, email: string, name: string, over: Partial<ExpertProfile>): Promise<string> {
  const id = await world.signInAs(email);
  await chooseRole(world.ctx, "expert");
  await world.ctx.ports.store.put("account", { id, email, name, roles: ["expert"], activeRole: "expert", createdAt: "2026-11-01T00:00:00.000Z" });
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
  return id;
}

describe("BuyerProposalScreen", () => {
  it("does not blame a newly selected candidate when an earlier shortlisted candidate declined", async () => {
    const world = testWorld();
    const e1 = await seedExpert(world, "ruth@example.com", "Ruth Adeyemi", { priceRange: { min: 60, max: 90 } });
    const e2 = await seedExpert(world, "nadia@example.com", "Nadia Silva", { priceRange: { min: 70, max: 95 } });

    const buyerId = await world.signInAs("sam@example.com");
    await chooseRole(world.ctx, "buyer");

    const drafted = await draftBriefFromConversation(world.ctx, ANSWERS);
    if (!drafted.ok) throw new Error(drafted.error);
    await confirmBrief(world.ctx, drafted.value.id);
    await runMatch(world.ctx, drafted.value.id);
    await selectMatchExpert(world.ctx, drafted.value.id, e2);

    const sent = await sendProposal(world.ctx, drafted.value.id, {
      units: 2,
      pricePerUnit: 80,
      startsAt: new Date(world.ctx.now().getTime() + 86_400_000).toISOString(),
      buyerName: "Sam Ortiz",
    });
    if (!sent.ok) throw new Error(sent.error);

    await world.signInAs("nadia@example.com");
    const declined = await declineProposal(world.ctx, sent.value.id);
    if (!declined.ok) throw new Error(declined.error);

    await world.signInAs("sam@example.com");
    await selectMatchExpert(world.ctx, drafted.value.id, e1);
    const buyerAccount = await world.ctx.ports.store.get("account", buyerId);
    if (buyerAccount === null) throw new Error("missing buyer account");

    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    mounted.push({ root, container });
    const props: ScreenProps = {
      ctx: world.ctx,
      account: buyerAccount,
      params: {},
      route: "buyer-proposal",
      go: vi.fn(),
      refresh: async () => {},
    };
    await act(async () => {
      root.render(<BuyerProposalScreen {...props} />);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(container.querySelector("h2")?.textContent).toBe("Propose a session to Ruth Adeyemi");
    expect(container.textContent).not.toContain("declined your proposal");
  });
});
