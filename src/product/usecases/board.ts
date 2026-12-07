import { createTranslator, type Locale } from "../../../site/i18n/core.js";
import {
  type BoardDeleteFailure,
  type BoardListQuery,
  type BoardProfile,
  type BoardProfileThread,
  type BoardReply,
  type BoardReplyFailure,
  type BoardSkill,
  type BoardUpdateFailure,
  type BoardWriteFailure,
  type CreateBoardProfileInput,
  type CreateReplyInput,
  type DraftedBoardProfile,
  type Outcome,
  type UpdateBoardProfileInput,
  fail,
  ok,
} from "../model/boardTypes";
import { validateProfileInput } from "../model/boardValidation";
import { GENERAL_EXPERIENCE_TAG, GENERAL_EXPERIENCE_TOPIC } from "../model/catalogue";
import type { InterviewAnswer } from "../ports";
import { readJson, writeJson } from "../standins/kv";
import type { BoardContext } from "./boardContext";

export const TOKENS_KEY = "agely.board.tokens.v1";

type TokenMap = Record<string, string>;

export function readManageToken(ctx: BoardContext, profileId: string): string | null {
  try {
    const map = readJson<TokenMap>(ctx.tokens, TOKENS_KEY, {});
    const token = map[profileId];
    return typeof token === "string" && token !== "" ? token : null;
  } catch {
    return null;
  }
}

export function saveManageToken(ctx: BoardContext, profileId: string, token: string): boolean {
  try {
    const map = readJson<TokenMap>(ctx.tokens, TOKENS_KEY, {});
    writeJson(ctx.tokens, TOKENS_KEY, { ...map, [profileId]: token });
    return true;
  } catch {
    return false;
  }
}

export function forgetManageToken(ctx: BoardContext, profileId: string): void {
  try {
    const map = readJson<TokenMap>(ctx.tokens, TOKENS_KEY, {});
    if (!Object.hasOwn(map, profileId)) return;
    const next = { ...map };
    delete next[profileId];
    writeJson(ctx.tokens, TOKENS_KEY, next);
  } catch {
    // Ignore storage errors on cleanup.
  }
}

export function hasManageToken(ctx: BoardContext, profileId: string): boolean {
  return readManageToken(ctx, profileId) !== null;
}

export function listBoardProfiles(
  ctx: BoardContext,
  query?: BoardListQuery,
): Promise<Outcome<BoardProfile[], { readonly error: "unavailable" }>> {
  return ctx.ports.board.listProfiles(query);
}

export function openBoardProfile(
  ctx: BoardContext,
  id: string,
): Promise<Outcome<BoardProfileThread | null, { readonly error: "unavailable" }>> {
  return ctx.ports.board.getProfile(id);
}

function answerDisplayText(answer: InterviewAnswer, questions: readonly { id: string; suggestedReplies: readonly string[] }[], locale: Locale): string {
  if (!answer.suggested) return answer.text.trim();
  const q = questions.find((item) => item.id === answer.questionId);
  if (q && q.suggestedReplies.includes(answer.text)) {
    return createTranslator(locale)(answer.text);
  }
  return answer.text.trim();
}

/**
 * Turns guided interview answers into an editable draft stored in draftStore.
 * Never publishes to the board; if answers fall outside the 13-tag catalogue,
 * preserves the person's own answers under the "Other experience" topic.
 */
export async function draftBoardProfileFromInterview(
  ctx: BoardContext,
  name: string,
  answers: readonly InterviewAnswer[],
  locale: Locale = "en",
): Promise<Outcome<DraftedBoardProfile, { readonly error: "empty-name" }>> {
  const trimmedName = name.trim();
  if (trimmedName === "") return fail({ error: "empty-name" });

  const [questions, drafted] = await Promise.all([
    ctx.ports.agent.interviewQuestions(),
    ctx.ports.agent.draftProfile(answers, locale),
  ]);
  const t = createTranslator(locale);

  const summaryParts = answers
    .slice(1, 3)
    .map((a) => answerDisplayText(a, questions, locale))
    .filter((line) => line !== "");
  const fallbackHeadline = answers[0] ? answerDisplayText(answers[0], questions, locale) : trimmedName;
  const headline = (drafted.headline.trim() || fallbackHeadline).slice(0, 200);
  const summary = summaryParts.join("\n").slice(0, 1200);

  const skills: BoardSkill[] = drafted.skills.length > 0
    ? drafted.skills.map((s) => ({
        id: ctx.newId(),
        tag: s.tag,
        label: s.label,
        description: s.description,
        source: { kind: "interview", turn: s.sourceTurn },
      }))
    : [
        {
          id: ctx.newId(),
          tag: GENERAL_EXPERIENCE_TAG,
          label: t(GENERAL_EXPERIENCE_TOPIC.label),
          description: t(GENERAL_EXPERIENCE_TOPIC.description),
          source: { kind: "interview", turn: 1 },
        },
      ];

  const whereAnswer = answers.find((a) => a.questionId === "where");
  const location = whereAnswer?.suggested && /rather not/i.test(whereAnswer.text)
    ? ""
    : drafted.location;

  const draft: DraftedBoardProfile = {
    name: trimmedName,
    headline,
    summary,
    yearsExperience: drafted.yearsExperience,
    location,
    skills,
    contactNote: "",
  };
  ctx.draftStore.write(draft);
  return ok(draft);
}

/** Explicit human action: validates and publishes the reviewed draft to the board. */
export async function publishBoardProfile(
  ctx: BoardContext,
  input: CreateBoardProfileInput,
): Promise<Outcome<BoardProfile, BoardWriteFailure>> {
  const valid = validateProfileInput(input);
  if (!valid.ok) return valid;
  const created = await ctx.ports.board.createProfile(valid.value);
  if (!created.ok) return created;
  saveManageToken(ctx, created.value.profile.id, created.value.manageToken);
  ctx.draftStore.write(null);
  return ok(created.value.profile);
}

export function postReplyToProfile(
  ctx: BoardContext,
  profileId: string,
  input: CreateReplyInput,
): Promise<Outcome<BoardReply, BoardReplyFailure>> {
  return ctx.ports.board.addReply(profileId, input);
}

export async function editBoardProfile(
  ctx: BoardContext,
  profileId: string,
  input: UpdateBoardProfileInput,
): Promise<Outcome<BoardProfile, BoardUpdateFailure>> {
  const token = readManageToken(ctx, profileId);
  if (token === null) return fail({ error: "unauthorized" });
  return ctx.ports.board.updateProfile(profileId, input, token);
}

export async function removeBoardProfile(
  ctx: BoardContext,
  profileId: string,
): Promise<Outcome<null, BoardDeleteFailure>> {
  const token = readManageToken(ctx, profileId);
  if (token === null) return fail({ error: "unauthorized" });
  const deleted = await ctx.ports.board.deleteProfile(profileId, token);
  if (deleted.ok) forgetManageToken(ctx, profileId);
  return deleted;
}
