import { describe, expect, it } from "vitest";
import { chooseRole } from "./account";
import { confirmBrief, draftBriefFromConversation } from "./brief";
import { runMatch } from "./match";
import { countMatchableExperts, loadSampleExperts } from "./sample";
import { testWorld } from "./testing";

describe("sample try-out experts", () => {
  it("loads fictional sample experts idempotently on stand-in storage without overwriting user profiles", async () => {
    const world = testWorld();
    const buyerId = await world.signInAs("visitor@example.com");
    await chooseRole(world.ctx, "buyer");
    expect(await countMatchableExperts(world.ctx)).toBe(0);

    await world.ctx.ports.store.put("account", { id: "real-user", email: "real@example.com", name: "Real Expert", roles: ["expert"], activeRole: "expert", createdAt: "2026-12-01T00:00:00.000Z" });
    await world.ctx.ports.store.put("profile", {
      id: "real-user",
      headline: "Real headline",
      location: "",
      yearsExperience: 25,
      skills: [{ id: "real-s1", tag: "hiring", label: "Hiring", description: "", source: { kind: "interview", turn: 1 } }],
      exampleProblems: [],
      priceRange: { min: 50, max: 80 },
      priceConfirmed: true,
      state: "published",
      selfDeclared: true,
    });

    const loaded = await loadSampleExperts(world.ctx);
    expect(loaded.ok).toBe(true);
    expect(await countMatchableExperts(world.ctx)).toBeGreaterThanOrEqual(4);
    expect(await world.ctx.ports.store.get("profile", "real-user")).toMatchObject({ headline: "Real headline" });

    // Confirming the flagship brief immediately yields a multi-candidate shortlist.
    const drafted = await draftBriefFromConversation(world.ctx, [
      { questionId: "problem", text: "I'm about to sign with a contract manufacturer for the first time." },
      { questionId: "length", text: "30 minutes" },
      { questionId: "budget", text: "$50 to $100" },
    ]);
    if (!drafted.ok) throw new Error(drafted.error);
    await confirmBrief(world.ctx, drafted.value.id);
    const matched = await runMatch(world.ctx, drafted.value.id);
    if (!matched.ok || matched.value.match.result.kind !== "match") throw new Error("expected match");
    expect(matched.value.match.result.candidates?.length).toBeGreaterThanOrEqual(2);
    expect(matched.value.match.result.others.length).toBeGreaterThanOrEqual(1);
    expect(buyerId.length).toBeGreaterThan(0);

    // Loading again is idempotent.
    const countBefore = (await world.ctx.ports.store.list("profile")).length;
    await loadSampleExperts(world.ctx);
    expect((await world.ctx.ports.store.list("profile")).length).toBe(countBefore);
  });

  it("refuses sample loading when connected to live storage", async () => {
    const world = testWorld();
    await world.signInAs("visitor@example.com");
    Object.assign(world.ctx.ports.store, {
      status: { service: "storage" as const, connected: true, label: "Connected storage" },
    });
    expect(await loadSampleExperts(world.ctx)).toEqual({ ok: false, error: "live-storage" });
  });
});
