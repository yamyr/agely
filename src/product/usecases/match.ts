import { createTranslator, type Locale } from "../../../site/i18n/core.js";
import { explainMatch, explainNoMatch, matchBrief } from "../../demo/domain/match";
import { overlap, priceRangeIssue } from "../../demo/domain/price";
import type { Competency, Expert, ExpertMatchSignals, MatchResult, MatchedCandidate, Brief as RuleBrief } from "../../demo/domain/types";
import { displaySkillLabel, skillByTag } from "../model/catalogue";
import type { Account, Brief, ExpertProfile, Proposal, Session, StoredMatch } from "../model/types";
import { type Result, ok, refuse } from "../model/types";
import { myBrief } from "./brief";
import type { AccessError, Context } from "./context";

export interface MatchView {
  readonly match: StoredMatch;
  /** True when the chosen expert can no longer be matched with this brief. */
  readonly stale: boolean;
}

/** FR-009: published, with a price the expert confirmed. */
export const isMatchable = (profile: ExpertProfile): boolean =>
  profile.state === "published" && profile.priceConfirmed && profile.priceRange !== null && priceRangeIssue(profile.priceRange) === null;

/**
 * A stored profile in the shape the walkthrough's matching rule takes. Only public fields cross
 * over: no email address, and no age, which the product does not collect (R13, R19).
 */
function toExpert(profile: ExpertProfile, account: Account): Expert {
  return {
    id: profile.id,
    name: account.name,
    headline: profile.headline,
    yearsExperience: profile.yearsExperience,
    location: profile.location,
    competencies: profile.skills.map((s) => ({ id: s.id, tag: s.tag, label: s.label, description: s.description, source: { kind: "interview", turn: s.source.kind === "interview" ? s.source.turn : 0 } })),
    exampleProblems: profile.exampleProblems,
    priceRange: profile.priceRange,
    published: true,
    credentialsSelfDeclared: true,
  };
}

function toRuleBrief(brief: Brief, locale: Locale = "en"): RuleBrief {
  const skill = skillByTag(brief.skillTag);
  return { problem: brief.problem, competencyTag: brief.skillTag, competencyLabel: skill === undefined ? brief.skillTag : createTranslator(locale)(skill.label), units: brief.units, budget: brief.budget, confirmed: true };
}

function buildSignals(profiles: readonly ExpertProfile[], proposals: readonly Proposal[], sessions: readonly Session[]): Record<string, ExpertMatchSignals> {
  const counts = new Map<string, { activeLoad: number; answeredProposals: number; acceptedProposals: number; resolvedSessions: number; heldSessions: number }>();
  const ensure = (id: string) => {
    let entry = counts.get(id);
    if (entry === undefined) {
      entry = { activeLoad: 0, answeredProposals: 0, acceptedProposals: 0, resolvedSessions: 0, heldSessions: 0 };
      counts.set(id, entry);
    }
    return entry;
  };
  for (const profile of profiles) ensure(profile.id);
  for (const proposal of proposals) {
    const entry = counts.get(proposal.expertId);
    if (entry === undefined) continue;
    if (proposal.state === "waiting") entry.activeLoad += 1;
    if (proposal.state === "accepted" || proposal.state === "declined") {
      entry.answeredProposals += 1;
      if (proposal.state === "accepted") entry.acceptedProposals += 1;
    }
  }
  for (const session of sessions) {
    const entry = counts.get(session.expertId);
    if (entry === undefined) continue;
    if (session.state === "confirmed") entry.activeLoad += 1;
    if (session.state === "held" || session.state === "cancelled") {
      entry.resolvedSessions += 1;
      if (session.state === "held") entry.heldSessions += 1;
    }
  }
  return Object.fromEntries(counts);
}

function localizeCompetencies(skills: readonly Competency[], locale: Locale): readonly Competency[] {
  return skills.map((skill): Competency => ({
    ...skill,
    // Product snapshots encode edited skills as an interview source with turn zero.
    label: displaySkillLabel({ ...skill, source: skill.source.kind === "interview" && skill.source.turn > 0 ? skill.source : { kind: "edited" } }, locale),
  }));
}

/** Resolve the buyer's selected candidate from a match (falls back to primary match for legacy records). */
export function selectedCandidate(match: StoredMatch): MatchedCandidate | null {
  if (match.result.kind !== "match") return null;
  const list = match.result.candidates;
  if (list !== undefined && list.length > 0) {
    const picked = match.selectedExpertId === undefined ? undefined : list.find((c) => c.expert.id === match.selectedExpertId);
    return picked ?? list[0] ?? null;
  }
  return {
    expert: match.result.expert,
    matchedCompetencies: match.result.matchedCompetencies,
    overlap: match.result.overlap,
    explanation: match.result.explanation,
    score: { total: 0, priceFit: 0, availability: 1000, problemFit: 0, experience: 0, reliability: 1000 },
  };
}

/** Render the snapshot in the current language without repeating the match or changing storage. */
export function localizeStoredMatch(result: MatchResult, brief: Brief, locale: Locale): MatchResult {
  const ruleBrief = toRuleBrief(brief, locale);
  // Older snapshots could include rejected experts with no usable price to display.
  const others = result.others.filter(({ expert, reason }) => reason !== "price" || (expert.priceRange !== null && priceRangeIssue(expert.priceRange) === null));
  if (result.kind === "none") return { ...result, others, explanation: explainNoMatch(ruleBrief, result.reason, locale) };

  const primaryCompetencies = localizeCompetencies(result.matchedCompetencies, locale);
  const primaryScore = result.candidates?.[0]?.score;
  const availabilityTracked = primaryScore !== undefined;
  const primaryExplanation = explainMatch(ruleBrief, { expert: result.expert, competencies: primaryCompetencies, overlap: result.overlap, score: primaryScore, availabilityTracked }, locale);
  const candidates = result.candidates?.map((candidate) => {
    const competencies = localizeCompetencies(candidate.matchedCompetencies, locale);
    return {
      ...candidate,
      matchedCompetencies: competencies,
      explanation: explainMatch(ruleBrief, { expert: candidate.expert, competencies, overlap: candidate.overlap, score: candidate.score, availabilityTracked: true }, locale),
    };
  });

  return {
    ...result,
    others,
    explanation: primaryExplanation,
    ...(candidates === undefined ? {} : { candidates }),
  };
}

async function isStale(ctx: Context, brief: Brief, match: StoredMatch): Promise<boolean> {
  const selected = selectedCandidate(match);
  if (selected === null) return false;
  const profile = await ctx.ports.store.get("profile", selected.expert.id);
  return profile === null || !isMatchable(profile) || profile.priceRange === null || overlap(profile.priceRange, brief.budget) === null || !profile.skills.some((s) => s.tag === brief.skillTag);
}

/**
 * Compares a confirmed brief with every expert who is matchable right now, using objective
 * signals from store records, and stores up to 3 shortlisted candidates (FR-001–FR-004).
 * Experts who are not matchable are left out entirely, so a buyer never learns of an unpublished
 * profile, and only aggregate counts cross into scoring.
 */
export async function runMatch(ctx: Context, briefId: string): Promise<Result<MatchView, AccessError | "not-confirmed">> {
  const found = await myBrief(ctx, briefId);
  if (!found.ok) return found;
  const brief = found.value;
  if (brief.state !== "confirmed") return refuse("not-confirmed");

  const [profiles, proposals, sessions] = await Promise.all([
    ctx.ports.store.list("profile"),
    ctx.ports.store.list("proposal"),
    ctx.ports.store.list("session"),
  ]);

  const experts: Expert[] = [];
  const matchableProfiles: ExpertProfile[] = [];
  for (const profile of profiles) {
    if (!isMatchable(profile) || profile.id === brief.buyerId) continue;
    const account = await ctx.ports.store.get("account", profile.id);
    if (account !== null) {
      experts.push(toExpert(profile, account));
      matchableProfiles.push(profile);
    }
  }

  const signals = buildSignals(matchableProfiles, proposals, sessions);
  const result = matchBrief(toRuleBrief(brief), experts, "en", { signals, tieBreakerSeed: brief.id });
  const match: StoredMatch = {
    id: brief.id,
    computedAt: ctx.now().toISOString(),
    result,
    ...(result.kind === "match" ? { selectedExpertId: result.expert.id } : {}),
  };
  await ctx.ports.store.put("match", match);
  return ok({ match, stale: false });
}

/** Explicit: buyer chooses one of the shortlisted candidates to propose to (FR-006, FR-007). */
export async function selectMatchExpert(ctx: Context, briefId: string, expertId: string): Promise<Result<MatchView, AccessError | "no-match" | "expert-not-in-match" | "already-proposed">> {
  const found = await myBrief(ctx, briefId);
  if (!found.ok) return found;
  const match = await ctx.ports.store.get("match", briefId);
  if (match === null || match.result.kind !== "match") return refuse("no-match");

  const open = await ctx.ports.store.list("proposal", { briefId });
  if (open.some((p) => p.state === "waiting" || p.state === "accepted")) return refuse("already-proposed");

  const candidates = match.result.candidates;
  const inShortlist = candidates !== undefined && candidates.length > 0
    ? candidates.some((c) => c.expert.id === expertId)
    : match.result.expert.id === expertId;
  if (!inShortlist) return refuse("expert-not-in-match");

  const updated: StoredMatch = { ...match, selectedExpertId: expertId };
  await ctx.ports.store.put("match", updated);
  return ok({ match: updated, stale: await isStale(ctx, found.value, updated) });
}

/** The stored match for one of the buyer's briefs, with whether the selected expert still holds. */
export async function myMatch(ctx: Context, briefId: string): Promise<Result<MatchView | null, AccessError>> {
  const found = await myBrief(ctx, briefId);
  if (!found.ok) return found;
  const match = await ctx.ports.store.get("match", briefId);
  return ok(match === null ? null : { match, stale: await isStale(ctx, found.value, match) });
}
