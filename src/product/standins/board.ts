import { BOARD_STAND_IN_LABEL } from "../copy";
import {
  type BoardProfile,
  type BoardReply,
  type BoardSkill,
  fail,
  ok,
} from "../model/boardTypes";
import {
  constantTimeEqual,
  hashToken,
  matchesBoardQuery,
  validateProfileInput,
  validateReplyInput,
} from "../model/boardValidation";
import type { BoardPort } from "../ports";
import { type KeyValue, readJson, writeJson } from "./kv";

export const BOARD_KEY = "agely.board.v1";

interface StoredBoardProfile {
  readonly id: string;
  readonly name: string;
  readonly headline: string;
  readonly summary: string;
  readonly yearsExperience: number;
  readonly location: string;
  readonly skills: readonly BoardSkill[];
  readonly contactNote: string;
  readonly manageTokenHash: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface BoardDocument {
  readonly profiles: Record<string, StoredBoardProfile>;
  readonly replies: Record<string, BoardReply[]>;
}

const emptyDoc = (): BoardDocument => ({ profiles: {}, replies: {} });
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export interface StandInBoardOptions {
  readonly kv: KeyValue;
  readonly now?: () => Date;
  readonly newId?: () => string;
  readonly newToken?: () => string;
}

const defaultToken = (): string => `${crypto.randomUUID()}-${crypto.randomUUID()}`;

function toPublicProfile(record: StoredBoardProfile, replyCount: number): BoardProfile {
  return copy({
    id: record.id,
    name: record.name,
    headline: record.headline,
    summary: record.summary,
    yearsExperience: record.yearsExperience,
    location: record.location,
    skills: record.skills,
    contactNote: record.contactNote,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    replyCount,
    selfDeclared: true as const,
  });
}

/**
 * Stand-in message board: persists profiles and public replies in browser KeyValue storage
 * behind BoardPort, hashing management tokens with SHA-256 identically to Cloudflare D1.
 */
export function makeStandInBoard(options: StandInBoardOptions): BoardPort {
  const { kv, now = () => new Date(), newId = () => crypto.randomUUID(), newToken = defaultToken } = options;
  const read = (): BoardDocument => ({ ...emptyDoc(), ...readJson<Partial<BoardDocument>>(kv, BOARD_KEY, {}) });
  const write = (doc: BoardDocument): void => writeJson(kv, BOARD_KEY, doc);

  return {
    status: { service: "board", connected: false, label: BOARD_STAND_IN_LABEL },

    async listProfiles(query) {
      const doc = read();
      const profiles = Object.values(doc.profiles)
        .map((record) => toPublicProfile(record, (doc.replies[record.id] ?? []).length))
        .filter((profile) => matchesBoardQuery(profile, query))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return ok(profiles);
    },

    async getProfile(id) {
      const doc = read();
      const found = doc.profiles[id];
      if (found === undefined) return ok(null);
      const replies = [...(doc.replies[id] ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      return ok({
        profile: toPublicProfile(found, replies.length),
        replies: copy(replies),
      });
    },

    async createProfile(input) {
      const valid = validateProfileInput(input);
      if (!valid.ok) return valid;
      const doc = read();
      const id = newId();
      const manageToken = newToken();
      const manageTokenHash = await hashToken(manageToken);
      const timestamp = now().toISOString();
      const record: StoredBoardProfile = {
        id,
        ...valid.value,
        manageTokenHash,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      write({
        profiles: { ...doc.profiles, [id]: copy(record) },
        replies: { ...doc.replies, [id]: [] },
      });
      return ok({ profile: toPublicProfile(record, 0), manageToken });
    },

    async updateProfile(id, input, manageToken) {
      const doc = read();
      const existing = doc.profiles[id];
      if (existing === undefined) return fail({ error: "not-found" });
      if (manageToken.trim() === "") return fail({ error: "unauthorized" });
      const providedHash = await hashToken(manageToken);
      if (!constantTimeEqual(existing.manageTokenHash, providedHash)) return fail({ error: "unauthorized" });

      const valid = validateProfileInput(input);
      if (!valid.ok) return valid;

      const updated: StoredBoardProfile = {
        ...existing,
        ...valid.value,
        updatedAt: now().toISOString(),
      };
      write({
        ...doc,
        profiles: { ...doc.profiles, [id]: copy(updated) },
      });
      return ok(toPublicProfile(updated, (doc.replies[id] ?? []).length));
    },

    async deleteProfile(id, manageToken) {
      const doc = read();
      const existing = doc.profiles[id];
      if (existing === undefined) return fail({ error: "not-found" });
      if (manageToken.trim() === "") return fail({ error: "unauthorized" });
      const providedHash = await hashToken(manageToken);
      if (!constantTimeEqual(existing.manageTokenHash, providedHash)) return fail({ error: "unauthorized" });

      const nextProfiles = { ...doc.profiles };
      delete nextProfiles[id];
      const nextReplies = { ...doc.replies };
      delete nextReplies[id];
      write({ profiles: nextProfiles, replies: nextReplies });
      return ok(null);
    },

    async addReply(profileId, input) {
      const valid = validateReplyInput(input);
      if (!valid.ok) return valid;
      const doc = read();
      if (doc.profiles[profileId] === undefined) return fail({ error: "not-found" });
      const reply: BoardReply = {
        id: newId(),
        profileId,
        authorName: valid.value.authorName,
        message: valid.value.message,
        createdAt: now().toISOString(),
      };
      const existingReplies = doc.replies[profileId] ?? [];
      write({
        ...doc,
        replies: { ...doc.replies, [profileId]: [...existingReplies, copy(reply)] },
      });
      return ok(copy(reply));
    },
  };
}
