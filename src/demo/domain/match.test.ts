import { describe, expect, it } from "vitest";
import { DEV_BRIEF } from "../script/dev";
import { OTHER_EXPERTS } from "../script/experts";
import { MARGARET_DRAFT } from "../script/margaret";
import { matchBrief, priceFitScore } from "./match";
import { overlap } from "./price";
import priceCases from "./price-fit.cases.json";
import type { Brief, Expert } from "./types";

const margaret: Expert = { ...MARGARET_DRAFT, published: true, priceRange: { min: 60, max: 90 } };
const brief: Brief = { ...DEV_BRIEF, confirmed: true };
const byName = (name: string) => (entry: { expert: Expert }) => entry.expert.name.startsWith(name);

describe("priceFitScore", () => {
  it.each(priceCases)("scores $expert against $budget as $score", ({ expert, budget, score }) => {
    const shared = overlap(expert, budget);
    if (!shared) throw new Error("expected overlapping prices");
    expect(priceFitScore(expert, budget, shared)).toBe(score);
  });

  it("rejects a corrupted large interval before converting to integer arithmetic", () => {
    const expert = { min: 1.5, max: Number.MAX_SAFE_INTEGER };
    expect(priceFitScore(expert, brief.budget, brief.budget)).toBe(0);
  });
});

describe("matchBrief", () => {
  it("resolves the same half-point tie as the Mac walkthrough", () => {
    const revised = { ...brief, problem: "Contract manufacturing", budget: { min: 95, max: 150 } };
    const priced = { ...margaret, priceRange: { min: 74, max: 144 } };
    for (const experts of [[priced, ...OTHER_EXPERTS], [...OTHER_EXPERTS, priced]]) {
      const result = matchBrief(revised, experts);
      expect(result).toMatchObject({
        kind: "match",
        expert: { id: "lin" },
        candidates: [
          { expert: { id: "lin" }, score: { total: 90760, priceFit: 736 } },
          { expert: { id: "margaret" }, score: { total: 90760, priceFit: 736 } },
        ],
      });
    }
  });

  it("excludes a restored range with an invalid endpoint even if the overlap looks valid", () => {
    const invalid = { ...margaret, priceRange: { min: 0, max: 90 } };
    expect(matchBrief(brief, [invalid])).toMatchObject({ kind: "none", reason: "price" });
    const corruptedBudget = { ...brief, budget: { min: 50, max: Number.MAX_SAFE_INTEGER + 1 } };
    expect(matchBrief(corruptedBudget, [margaret])).toMatchObject({ kind: "none", reason: "price" });
  });

  it("explains an invalid stored budget without formatting it as money", () => {
    const budget = { min: 50, max: Number.NaN };
    const result = matchBrief({ ...brief, budget }, [margaret]);
    expect(result).toMatchObject({
      kind: "none", reason: "price", explanation: "Please use whole dollar amounts, like 60 or 90.",
    });
  });

  it("matches Margaret on competency and price overlap, and explains why", () => {
    const result = matchBrief(brief, [margaret, ...OTHER_EXPERTS]);
    expect(result.kind).toBe("match");
    if (result.kind !== "match") return;
    expect(result.expert.id).toBe("margaret");
    expect(result.overlap).toEqual({ min: 60, max: 90 });
    expect(result.matchedCompetencies.map((c) => c.tag)).toEqual(["contract-manufacturing"]);
    expect(result.explanation.join(" ")).toContain("Contract manufacturing terms");
    expect(result.explanation.join(" ")).toContain("$60–$90");
  });

  it("says why the others were not matched", () => {
    const result = matchBrief(brief, [margaret, ...OTHER_EXPERTS]);
    expect(result.others.find(byName("Harold"))?.reason).toBe("competency");
    expect(result.others.find(byName("Lin"))?.reason).toBe("price");
  });

  it("skips unpublished experts and experts without a confirmed price", () => {
    const draft = { ...margaret, published: false };
    const unpriced = { ...margaret, priceRange: null };
    expect(matchBrief(brief, [draft]).others[0]?.reason).toBe("unpublished");
    expect(matchBrief(brief, [unpriced]).others[0]?.reason).toBe("unpublished");
  });

  it("returns up to 3 shortlisted candidates and places overflow qualifying experts in others as ranked", () => {
    const tightA: Expert = { ...margaret, id: "tight-a", name: "Tight A", yearsExperience: 18, priceRange: { min: 60, max: 90 } };
    const tightB: Expert = { ...margaret, id: "tight-b", name: "Tight B", yearsExperience: 25, priceRange: { min: 60, max: 90 } };
    const narrow: Expert = { ...margaret, id: "narrow", name: "Narrow", yearsExperience: 30, priceRange: { min: 95, max: 100 } };
    const bloated: Expert = { ...margaret, id: "bloated", name: "Bloated", yearsExperience: 45, priceRange: { min: 1, max: 500 } };
    const result = matchBrief(brief, [bloated, narrow, tightA, tightB]);
    if (result.kind !== "match") throw new Error("expected a match");
    expect(result.candidates?.map((c) => c.expert.id)).toHaveLength(3);
    expect(result.candidates?.slice(0, 2).map((c) => c.expert.id).sort()).toEqual(["tight-a", "tight-b"]);
    expect(result.candidates?.[2]?.expert.id).toBe("narrow");
    expect(result.expert.id).toBe(result.candidates?.[0]?.expert.id);
    expect(result.others.map((o) => [o.expert.id, o.reason])).toEqual([["bloated", "ranked"]]);
  });

  it("ranks a tightly priced specialist ahead of a range-bloating expert (SC-001) and handles single-dollar ranges", () => {
    const bloated: Expert = { ...margaret, id: "bloated", yearsExperience: 40, priceRange: { min: 1, max: 500 } };
    const specialist: Expert = { ...margaret, id: "specialist", yearsExperience: 20, priceRange: { min: 60, max: 90 } };
    const exactPoint: Expert = { ...margaret, id: "point", yearsExperience: 20, priceRange: { min: 75, max: 75 } };
    const vsBloated = matchBrief(brief, [bloated, specialist]);
    if (vsBloated.kind !== "match") throw new Error("expected a match");
    expect(vsBloated.expert.id).toBe("specialist");

    const pointResult = matchBrief(brief, [bloated, exactPoint]);
    if (pointResult.kind !== "match") throw new Error("expected a match");
    expect(pointResult.expert.id).toBe("point");
    expect(pointResult.candidates?.[0]?.score.priceFit).toBe(1000);
  });

  it("prefers open availability, problem-text relevance, and caps experience at 15 years without penalizing cold-start experts", () => {
    const unexperienced: Expert = { ...margaret, id: "junior", yearsExperience: 4 };
    const seasoned: Expert = { ...margaret, id: "seasoned", yearsExperience: 16 };
    const elder: Expert = { ...margaret, id: "elder", yearsExperience: 40 };
    expect(matchBrief(brief, [unexperienced, seasoned]).kind === "match" && matchBrief(brief, [unexperienced, seasoned])).toMatchObject({ expert: { id: "seasoned" } });

    // Above 15 years, experience scores tie equally so active load and problem fit decide.
    const problemSpecific: Expert = {
      ...elder,
      id: "specific",
      yearsExperience: 16,
      headline: "Commercial terms and agreement review advisor",
      exampleProblems: ["Reviewing a contract-manufacturing agreement before signing"],
    };
    const genericVeteran: Expert = {
      ...elder,
      id: "generic",
      yearsExperience: 40,
      headline: "General operations advisor",
      competencies: [{ ...margaret.competencies[0]!, description: "General advisory." }],
      exampleProblems: ["Strategy sessions"],
    };
    const byProblem = matchBrief(brief, [genericVeteran, problemSpecific]);
    if (byProblem.kind !== "match") throw new Error("expected a match");
    expect(byProblem.expert.id).toBe("specific");

    // Active load spreads work away from busy experts; new experts (0 answered/resolved) suffer zero penalty vs established reliable ones.
    const byLoad = matchBrief(brief, [seasoned, elder], "en", {
      signals: {
        seasoned: { activeLoad: 0, answeredProposals: 0, acceptedProposals: 0, resolvedSessions: 0, heldSessions: 0 },
        elder: { activeLoad: 2, answeredProposals: 10, acceptedProposals: 10, resolvedSessions: 10, heldSessions: 10 },
      },
    });
    if (byLoad.kind !== "match") throw new Error("expected a match");
    expect(byLoad.expert.id).toBe("seasoned");
    expect(byLoad.candidates?.[0]?.score.reliability).toBe(byLoad.candidates?.[1]?.score.reliability);

    // Repeated declines (>= 3 answered) demote an unreliable expert below a neutral cold-start peer.
    const byReliability = matchBrief(brief, [elder, seasoned], "en", {
      signals: {
        elder: { activeLoad: 0, answeredProposals: 4, acceptedProposals: 0, resolvedSessions: 0, heldSessions: 0 },
        seasoned: { activeLoad: 0, answeredProposals: 0, acceptedProposals: 0, resolvedSessions: 0, heldSessions: 0 },
      },
    });
    if (byReliability.kind !== "match") throw new Error("expected a match");
    expect(byReliability.expert.id).toBe("seasoned");
  });

  it("handles non-Latin problem text gracefully and breaks ties deterministically per brief without insertion-order bias", () => {
    const a: Expert = { ...margaret, id: "expert-alpha", yearsExperience: 20 };
    const b: Expert = { ...margaret, id: "expert-beta", yearsExperience: 20 };
    const c: Expert = { ...margaret, id: "expert-gamma", yearsExperience: 20 };
    const jaBrief: Brief = { ...brief, problem: "契約製造について相談したいです。" };
    const first = matchBrief(jaBrief, [a, b, c], "ja", { tieBreakerSeed: "brief-1" });
    const reversed = matchBrief(jaBrief, [c, b, a], "ja", { tieBreakerSeed: "brief-1" });
    if (first.kind !== "match" || reversed.kind !== "match") throw new Error("expected match");
    expect(first.candidates?.map((x) => x.expert.id)).toEqual(reversed.candidates?.map((x) => x.expert.id));

    const winners = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      const r = matchBrief(brief, [a, b, c], "en", { tieBreakerSeed: `brief-${i}` });
      if (r.kind === "match") winners.add(r.expert.id);
    }
    expect(winners.size).toBeGreaterThan(1);
  });

  it("reports a competency gap when nobody has the competency", () => {
    const result = matchBrief(brief, [OTHER_EXPERTS[0] as Expert]);
    expect(result).toMatchObject({ kind: "none", reason: "competency" });
    if (result.kind === "none") expect(result.explanation).toContain("Contract manufacturing terms");
  });

  it("reports a price gap when the competency exists but the prices do not overlap", () => {
    const result = matchBrief(brief, OTHER_EXPERTS);
    expect(result).toMatchObject({ kind: "none", reason: "price" });
    if (result.kind === "none") expect(result.explanation).toContain("$50–$100");
  });
});
