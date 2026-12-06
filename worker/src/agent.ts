import type { Locale } from "../../site/i18n/core.js";
import { CATALOGUE, skillByTag } from "../../src/product/model/catalogue";
import type { BriefDraft, DraftSkill, InterviewAnswer, PriceSuggestion, ProfileDraft } from "../../src/product/ports";
import { makeStandInAgent } from "../../src/product/standins/agent";
import type { WorkerEnv } from "./env";

async function callStructuredLlm<T>(env: WorkerEnv, systemPrompt: string, userPrompt: string): Promise<T | null> {
  const apiKey = env.LLM_API_KEY?.trim();
  if (!apiKey) return null;
  const baseUrl = (env.LLM_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = env.LLM_MODEL?.trim() || "gpt-4o-mini";
  const doFetch = env.fetchImpl ?? fetch;

  try {
    const res = await doFetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content;
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function draftProfileLive(
  env: WorkerEnv,
  answers: readonly InterviewAnswer[],
  locale: Locale = "en",
): Promise<ProfileDraft> {
  const fallback = makeStandInAgent();
  const allowedTags = CATALOGUE.map((c) => `${c.tag}: ${c.label}`).join("\n");
  const raw = await callStructuredLlm<{
    headline?: unknown;
    location?: unknown;
    yearsExperience?: unknown;
    skills?: { tag?: unknown; label?: unknown; description?: unknown; sourceTurn?: unknown }[];
    exampleProblems?: unknown;
  }>(
    env,
    `Extract an expert profile JSON from the interview answers. Strictly pick skills from these tags only (never invent tags):\n${allowedTags}\nReturn JSON {headline, location, yearsExperience, skills: [{tag, label, description, sourceTurn}], exampleProblems: string[]}.`,
    JSON.stringify(answers),
  );

  if (raw === null) return fallback.draftProfile(answers, locale);

  const seen = new Set<string>();
  const skills: DraftSkill[] = [];
  for (const item of Array.isArray(raw.skills) ? raw.skills : []) {
    if (typeof item?.tag !== "string" || seen.has(item.tag)) continue;
    const found = skillByTag(item.tag);
    if (!found) continue;
    seen.add(found.tag);
    const turn = typeof item.sourceTurn === "number" && Number.isInteger(item.sourceTurn)
      ? Math.min(Math.max(item.sourceTurn, 1), Math.max(answers.length, 1))
      : 1;
    skills.push({
      tag: found.tag,
      label: typeof item.label === "string" && item.label.trim() ? item.label.trim() : found.label,
      description: typeof item.description === "string" && item.description.trim() ? item.description.trim() : found.description,
      sourceTurn: turn,
    });
    if (skills.length >= 5) break;
  }

  if (skills.length === 0) {
    return fallback.draftProfile(answers, locale);
  }

  const base = await fallback.draftProfile(answers, locale);
  const exampleProblems = Array.isArray(raw.exampleProblems)
    ? raw.exampleProblems.filter((p): p is string => typeof p === "string" && p.trim() !== "").map((p) => p.trim())
    : base.exampleProblems;

  return {
    headline: typeof raw.headline === "string" && raw.headline.trim() ? raw.headline.trim() : base.headline,
    location: typeof raw.location === "string" ? raw.location.trim() : base.location,
    yearsExperience:
      typeof raw.yearsExperience === "number" && Number.isFinite(raw.yearsExperience) && raw.yearsExperience >= 0
        ? Math.trunc(raw.yearsExperience)
        : base.yearsExperience,
    skills,
    exampleProblems,
    unmatched: false,
  };
}

export async function suggestPriceLive(
  _env: WorkerEnv,
  profile: ProfileDraft,
  locale: Locale = "en",
): Promise<PriceSuggestion> {
  return makeStandInAgent().suggestPrice(profile, locale);
}

export async function draftBriefLive(
  env: WorkerEnv,
  answers: readonly InterviewAnswer[],
  locale: Locale = "en",
): Promise<BriefDraft> {
  const fallback = makeStandInAgent();
  const base = await fallback.draftBrief(answers, locale);
  if (!base.unmatched) return base;

  const allowedTags = CATALOGUE.map((c) => `${c.tag}: ${c.label}`).join("\n");
  const raw = await callStructuredLlm<{ skillTag?: unknown; problem?: unknown }>(
    env,
    `Classify the buyer's brief into one of these tags only, or null if none matches:\n${allowedTags}\nReturn JSON {skillTag: string | null, problem: string}.`,
    JSON.stringify(answers),
  );
  if (raw === null || typeof raw.skillTag !== "string") return base;
  const matched = skillByTag(raw.skillTag);
  if (!matched) return base;
  return {
    ...base,
    skillTag: matched.tag,
    problem: typeof raw.problem === "string" && raw.problem.trim() ? raw.problem.trim() : base.problem,
    unmatched: false,
  };
}
