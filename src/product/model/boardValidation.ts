import { detectRestrictedAdvice } from "../../demo/domain/advicePatterns";
import {
  BOARD_LIMITS,
  type BoardListQuery,
  type BoardProfile,
  type BoardReplyValidationError,
  type BoardSkill,
  type BoardValidationError,
  type CreateBoardProfileInput,
  type CreateReplyInput,
  type Outcome,
  fail,
  ok,
} from "./boardTypes";

const charLength = (text: string): number => [...text].length;

export function validateProfileInput(input: CreateBoardProfileInput): Outcome<CreateBoardProfileInput, BoardValidationError> {
  const name = input.name.trim();
  if (name === "") return fail({ error: "empty-name" });
  if (charLength(name) > BOARD_LIMITS.maxName) return fail({ error: "too-long", field: "name" });

  const headline = input.headline.trim();
  if (headline === "") return fail({ error: "empty-headline" });
  if (charLength(headline) > BOARD_LIMITS.maxHeadline) return fail({ error: "too-long", field: "headline" });

  const summary = input.summary.trim();
  if (charLength(summary) > BOARD_LIMITS.maxSummary) return fail({ error: "too-long", field: "summary" });

  const location = input.location.trim();
  if (charLength(location) > BOARD_LIMITS.maxLocation) return fail({ error: "too-long", field: "location" });

  const contactNote = input.contactNote.trim();
  if (charLength(contactNote) > BOARD_LIMITS.maxContactNote) return fail({ error: "too-long", field: "contactNote" });

  if (!Number.isInteger(input.yearsExperience) || input.yearsExperience < 0 || input.yearsExperience > BOARD_LIMITS.maxYears) {
    return fail({ error: "invalid-years" });
  }

  if (input.skills.length < BOARD_LIMITS.minSkills) return fail({ error: "empty-skills" });
  if (input.skills.length > BOARD_LIMITS.maxSkills) return fail({ error: "too-many-skills" });

  const skills: BoardSkill[] = [];
  for (const skill of input.skills) {
    const label = skill.label.trim();
    if (label === "") return fail({ error: "empty-skill-label" });
    if (charLength(label) > BOARD_LIMITS.maxSkillLabel) return fail({ error: "too-long", field: "skill.label" });
    const description = skill.description.trim();
    if (charLength(description) > BOARD_LIMITS.maxSkillDescription) return fail({ error: "too-long", field: "skill.description" });
    skills.push({
      id: skill.id.trim() || "skill",
      tag: skill.tag.trim() || "custom",
      label,
      description,
      source: skill.source,
    });
  }

  const adviceSource = [
    headline,
    summary,
    contactNote,
    ...skills.flatMap((s) => [s.label, s.description]),
  ].join("\n");
  const category = detectRestrictedAdvice(adviceSource);
  if (category !== null) return fail({ error: "restricted-advice", category });

  return ok({
    name,
    headline,
    summary,
    yearsExperience: input.yearsExperience,
    location,
    skills,
    contactNote,
  });
}

export function validateReplyInput(input: CreateReplyInput): Outcome<CreateReplyInput, BoardReplyValidationError> {
  const authorName = input.authorName.trim();
  if (authorName === "") return fail({ error: "empty-author" });
  if (charLength(authorName) > BOARD_LIMITS.maxReplyAuthor) return fail({ error: "too-long", field: "authorName" });

  const message = input.message.trim();
  if (message === "") return fail({ error: "empty-message" });
  if (charLength(message) > BOARD_LIMITS.maxReplyMessage) return fail({ error: "too-long", field: "message" });

  const category = detectRestrictedAdvice(message);
  if (category !== null) return fail({ error: "restricted-advice", category });

  return ok({ authorName, message });
}

export function matchesBoardQuery(profile: BoardProfile, query?: BoardListQuery): boolean {
  if (query === undefined) return true;
  const tag = query.tag?.trim();
  if (tag !== undefined && tag !== "" && !profile.skills.some((s) => s.tag === tag)) return false;

  const search = query.search?.trim().toLocaleLowerCase();
  if (search === undefined || search === "") return true;

  const haystack = [
    profile.name,
    profile.headline,
    profile.summary,
    profile.location,
    ...profile.skills.flatMap((s) => [s.label, s.description]),
  ]
    .join("\n")
    .toLocaleLowerCase();
  return haystack.includes(search);
}

export async function hashToken(token: string): Promise<string> {
  const encoded = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
