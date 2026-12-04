import { createTranslator, formatList, formatNumber, type Locale } from "../../../site/i18n/core.js";
import { formatRange, overlap } from "./price";
import type {
  Brief,
  Competency,
  Expert,
  ExpertMatchSignals,
  MatchOptions,
  MatchResult,
  MatchScore,
  MatchedCandidate,
  NotMatched,
  PriceRange,
} from "./types";

const TOP_CANDIDATE_LIMIT = 3;
const MAX_EXPERIENCE_YEARS = 15;
const COLD_START_SAMPLE_MIN = 3;

const STOPWORDS = new Set([
  "about", "after", "and", "are", "been", "before", "but", "can", "could",
  "for", "from", "had", "has", "have", "help", "her", "here", "him", "his",
  "into", "just", "more", "need", "not", "our", "out", "over", "she", "some",
  "than", "that", "the", "their", "them", "then", "there", "these", "they",
  "this", "those", "want", "was", "were", "what", "when", "where", "which",
  "who", "will", "with", "would", "you", "your",
]);

interface Candidate {
  readonly expert: Expert;
  readonly competencies: readonly Competency[];
  readonly overlap: PriceRange;
  readonly score: MatchScore;
  readonly availabilityTracked: boolean;
  readonly tieBreaker: number;
}

function firstName(expert: Expert): string {
  return expert.name.split(" ")[0] ?? expert.name;
}

function span(range: PriceRange): number {
  return Math.max(1, range.max - range.min + 1);
}

export function priceFitScore(expertRange: PriceRange, budget: PriceRange, shared: PriceRange): number {
  const expertSpan = span(expertRange);
  const budgetSpan = span(budget);
  const overlapSpan = span(shared);
  const insideRatio = Math.round((overlapSpan * 1000) / expertSpan);
  const expertMid2 = expertRange.min + expertRange.max;
  const budgetMid2 = budget.min + budget.max;
  const maxSpan2 = 2 * Math.max(expertSpan, budgetSpan, 1);
  const midDist2 = Math.min(Math.abs(expertMid2 - budgetMid2), maxSpan2);
  const midpointScaled = Math.max(0, Math.round(1000 - (midDist2 * 1000) / maxSpan2));
  return Math.round((70 * insideRatio + 30 * midpointScaled) / 100);
}

function tokenize(text: string): Set<string> {
  const normalized = text.normalize("NFKC").toLowerCase();
  const tokens = new Set<string>();
  for (const match of normalized.matchAll(/[\p{L}\p{N}]+/gu)) {
    const token = match[0];
    if ([...token].length >= 3 && !STOPWORDS.has(token)) tokens.add(token);
  }
  return tokens;
}

export function problemFitScore(problem: string, expert: Expert, matchedCompetencies: readonly Competency[]): number {
  const briefTokens = tokenize(problem);
  if (briefTokens.size === 0) return 0;
  const expertText = [
    expert.headline,
    ...matchedCompetencies.flatMap((c) => [c.label, c.description]),
    ...expert.exampleProblems,
  ].join(" ");
  const expertTokens = tokenize(expertText);
  let matched = 0;
  for (const token of briefTokens) {
    if (expertTokens.has(token)) matched += 1;
  }
  const denom = Math.min(briefTokens.size, 4);
  return Math.round((Math.min(matched, denom) * 1000) / denom);
}

export function experienceFitScore(yearsExperience: number): number {
  const years = Math.min(Math.max(Math.trunc(yearsExperience), 0), MAX_EXPERIENCE_YEARS);
  return Math.round((years * 1000) / MAX_EXPERIENCE_YEARS);
}

export function reliabilityFitScore(signals?: ExpertMatchSignals): number {
  const answered = Math.max(0, Math.trunc(signals?.answeredProposals ?? 0));
  const accepted = Math.max(0, Math.min(answered, Math.trunc(signals?.acceptedProposals ?? 0)));
  const resolved = Math.max(0, Math.trunc(signals?.resolvedSessions ?? 0));
  const held = Math.max(0, Math.min(resolved, Math.trunc(signals?.heldSessions ?? 0)));

  const acceptance = answered < COLD_START_SAMPLE_MIN ? 1000 : Math.round(((accepted + 1) * 1000) / (answered + 1));
  const completion = resolved < COLD_START_SAMPLE_MIN ? 1000 : Math.round(((held + 1) * 1000) / (resolved + 1));
  return Math.round((acceptance + completion) / 2);
}

export function availabilityFitScore(signals?: ExpertMatchSignals): number {
  const activeLoad = Math.max(0, Math.trunc(signals?.activeLoad ?? 0));
  return Math.round(1000 / (1 + activeLoad));
}

function fnv1a32(input: string): number {
  const bytes = new TextEncoder().encode(input);
  let hash = 0x811c9dc5;
  for (const b of bytes) {
    hash ^= b;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

function scoreCandidate(
  brief: Brief,
  expert: Expert,
  competencies: readonly Competency[],
  shared: PriceRange,
  signals?: ExpertMatchSignals,
): MatchScore {
  const priceFit = priceFitScore(expert.priceRange ?? shared, brief.budget, shared);
  const availability = availabilityFitScore(signals);
  const problemFit = problemFitScore(brief.problem, expert, competencies);
  const experience = experienceFitScore(expert.yearsExperience);
  const reliability = reliabilityFitScore(signals);
  const total = 35 * priceFit + 25 * availability + 20 * problemFit + 10 * experience + 10 * reliability;
  return { total, priceFit, availability, problemFit, experience, reliability };
}

export function explainNoMatch(brief: Brief, reason: "price" | "competency", locale: Locale): string {
  const t = createTranslator(locale);
  return reason === "price"
    ? t("Experts with “{0}” charge outside your budget of {1} per 15 minutes. Widening the budget would let Agely match you.", brief.competencyLabel, formatRange(brief.budget, locale))
    : t("No published expert lists “{0}” yet.", brief.competencyLabel);
}

export function explainMatch(
  brief: Brief,
  candidate: Pick<Candidate, "expert" | "competencies" | "overlap"> & { readonly score?: MatchScore; readonly availabilityTracked?: boolean },
  locale: Locale,
): readonly string[] {
  const t = createTranslator(locale);
  const { expert, competencies, overlap: shared, score, availabilityTracked } = candidate;
  const price = expert.priceRange ?? shared;
  const lines = [
    t("{0} lists {1}, which covers what you need: “{2}”.", firstName(expert), formatList(competencies.map((c) => t("“{0}”", c.label)), locale), brief.competencyLabel),
    t("Your budget is {0} per 15 minutes and {1} charges {2}. You overlap at {3}.", formatRange(brief.budget, locale), firstName(expert), formatRange(price, locale), formatRange(shared, locale)),
    t("{0} years of experience.", formatNumber(expert.yearsExperience, locale)),
  ];
  if (score !== undefined) {
    if (score.priceFit >= 900) lines.push(t("Price fits cleanly inside your budget."));
    if (score.problemFit >= 250) lines.push(t("Profile mentions details from your problem."));
    if (availabilityTracked && score.availability === 1000) lines.push(t("Open now with no waiting proposals or active sessions."));
  }
  return lines;
}

/**
 * FR-001–FR-004: an expert qualifies when published with a confirmed price, holding the brief's
 * competency, with a price range that overlaps the budget. Ranked objectively by calibrated price
 * fit, active availability, brief problem relevance, capped experience, and cold-start-neutral
 * reliability, with deterministic per-brief tie-breaking. Returns up to 3 top candidates.
 */
export function matchBrief(brief: Brief, experts: readonly Expert[], locale: Locale = "en", options: MatchOptions = {}): MatchResult {
  const rejected: NotMatched[] = [];
  const candidates: Candidate[] = [];
  const seed = options.tieBreakerSeed ?? `${brief.competencyTag}:${brief.problem}`;

  for (const expert of experts) {
    if (!expert.published || expert.priceRange === null) {
      rejected.push({ expert, reason: "unpublished" });
      continue;
    }
    const competencies = expert.competencies.filter((c) => c.tag === brief.competencyTag);
    if (competencies.length === 0) {
      rejected.push({ expert, reason: "competency" });
      continue;
    }
    const shared = overlap(expert.priceRange, brief.budget);
    if (shared === null) {
      rejected.push({ expert, reason: "price" });
      continue;
    }
    const signals = options.signals?.[expert.id];
    const score = scoreCandidate(brief, expert, competencies, shared, signals);
    candidates.push({
      expert,
      competencies,
      overlap: shared,
      score,
      availabilityTracked: signals !== undefined,
      tieBreaker: fnv1a32(`${seed}:${expert.id}`),
    });
  }

  candidates.sort(
    (a, b) =>
      b.score.total - a.score.total ||
      a.tieBreaker - b.tieBreaker ||
      a.expert.id.localeCompare(b.expert.id),
  );

  const shortlist = candidates.slice(0, TOP_CANDIDATE_LIMIT);
  const overflow = candidates.slice(TOP_CANDIDATE_LIMIT);
  const best = shortlist[0];
  if (best === undefined) {
    const reason = rejected.some((r) => r.reason === "price") ? "price" : "competency";
    return {
      kind: "none",
      reason,
      explanation: explainNoMatch(brief, reason, locale),
      others: rejected,
    };
  }

  const matchedCandidates: readonly MatchedCandidate[] = shortlist.map((candidate) => ({
    expert: candidate.expert,
    matchedCompetencies: candidate.competencies,
    overlap: candidate.overlap,
    explanation: explainMatch(brief, candidate, locale),
    score: candidate.score,
  }));

  const primary = matchedCandidates[0]!;
  return {
    kind: "match",
    expert: primary.expert,
    matchedCompetencies: primary.matchedCompetencies,
    overlap: primary.overlap,
    explanation: primary.explanation,
    candidates: matchedCandidates,
    others: [...overflow.map((c): NotMatched => ({ expert: c.expert, reason: "ranked" })), ...rejected],
  };
}
