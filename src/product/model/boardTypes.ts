import type { AdviceCategory } from "../../demo/domain/advicePatterns";

/** An ISO 8601 instant in UTC, e.g. "2026-12-07T15:00:00.000Z". */
export type Instant = string;

export const BOARD_LIMITS = {
  maxName: 80,
  maxHeadline: 200,
  maxSummary: 1200,
  maxLocation: 100,
  maxContactNote: 160,
  maxSkillLabel: 80,
  maxSkillDescription: 240,
  minSkills: 1,
  maxSkills: 5,
  maxYears: 80,
  maxReplyAuthor: 80,
  maxReplyMessage: 1000,
} as const;

export type BoardSkillSource =
  | { readonly kind: "interview"; readonly turn: number }
  | { readonly kind: "edited" }
  | { readonly kind: "added" };

export interface BoardSkill {
  readonly id: string;
  readonly tag: string;
  readonly label: string;
  readonly description: string;
  readonly source: BoardSkillSource;
}

export interface BoardProfile {
  readonly id: string;
  readonly name: string;
  readonly headline: string;
  readonly summary: string;
  readonly yearsExperience: number;
  readonly location: string;
  readonly skills: readonly BoardSkill[];
  readonly contactNote: string;
  readonly createdAt: Instant;
  readonly updatedAt: Instant;
  readonly replyCount: number;
  readonly selfDeclared: true;
}

export interface BoardReply {
  readonly id: string;
  readonly profileId: string;
  readonly authorName: string;
  readonly message: string;
  readonly createdAt: Instant;
}

export interface BoardProfileThread {
  readonly profile: BoardProfile;
  readonly replies: readonly BoardReply[];
}

export interface CreatedBoardProfile {
  readonly profile: BoardProfile;
  readonly manageToken: string;
}

export interface CreateBoardProfileInput {
  readonly name: string;
  readonly headline: string;
  readonly summary: string;
  readonly yearsExperience: number;
  readonly location: string;
  readonly skills: readonly BoardSkill[];
  readonly contactNote: string;
}

export type UpdateBoardProfileInput = CreateBoardProfileInput;

export interface CreateReplyInput {
  readonly authorName: string;
  readonly message: string;
}

export interface BoardListQuery {
  readonly tag?: string;
  readonly search?: string;
}

export interface DraftedBoardProfile {
  readonly name: string;
  readonly headline: string;
  readonly summary: string;
  readonly yearsExperience: number;
  readonly location: string;
  readonly skills: readonly BoardSkill[];
  readonly contactNote: string;
}

export type BoardValidationError =
  | { readonly error: "empty-name" }
  | { readonly error: "empty-headline" }
  | { readonly error: "empty-skills" }
  | { readonly error: "too-many-skills" }
  | { readonly error: "empty-skill-label" }
  | { readonly error: "invalid-years" }
  | { readonly error: "too-long"; readonly field: string }
  | { readonly error: "restricted-advice"; readonly category: AdviceCategory };

export type BoardReplyValidationError =
  | { readonly error: "empty-author" }
  | { readonly error: "empty-message" }
  | { readonly error: "too-long"; readonly field: string }
  | { readonly error: "restricted-advice"; readonly category: AdviceCategory };

export type BoardWriteFailure =
  | BoardValidationError
  | { readonly error: "unavailable" };

export type BoardUpdateFailure =
  | BoardWriteFailure
  | { readonly error: "unauthorized" | "not-found" };

export type BoardDeleteFailure = { readonly error: "unauthorized" | "not-found" | "unavailable" };

export type BoardReplyFailure =
  | BoardReplyValidationError
  | { readonly error: "not-found" | "unavailable" };

export type Result<T, E extends string> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export type Outcome<T, F extends { readonly error: string }> =
  | { readonly ok: true; readonly value: T }
  | ({ readonly ok: false } & F);

export const ok = <T>(value: T): { readonly ok: true; readonly value: T } => ({ ok: true, value });
export const refuse = <E extends string>(error: E): { readonly ok: false; readonly error: E } => ({ ok: false, error });
export const fail = <const F extends { readonly error: string }>(failure: F): { readonly ok: false } & F => ({ ok: false, ...failure });
