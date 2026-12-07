import { CONNECTED_BOARD_LABEL } from "../copy";
import type {
  BoardDeleteFailure,
  BoardListQuery,
  BoardProfile,
  BoardProfileThread,
  BoardReply,
  BoardReplyFailure,
  BoardUpdateFailure,
  BoardWriteFailure,
  CreateBoardProfileInput,
  CreateReplyInput,
  CreatedBoardProfile,
  Outcome,
  UpdateBoardProfileInput,
} from "../model/boardTypes";
import { validateProfileInput, validateReplyInput } from "../model/boardValidation";
import type { BoardPort } from "../ports";
import type { AdviceCategory } from "../../demo/domain/advicePatterns";

export interface ApiBoardOptions {
  readonly baseUrl?: string;
  readonly fetchImpl?: typeof fetch;
}

async function readJsonSafe(res: Response): Promise<Record<string, unknown> | null> {
  try {
    const data: unknown = await res.json();
    if (data !== null && typeof data === "object" && !Array.isArray(data)) {
      return data as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function mapCreateWriteError(data: Record<string, unknown> | null): BoardWriteFailure {
  const code = typeof data?.error === "string" ? data.error : "unavailable";
  switch (code) {
    case "empty-name":
    case "empty-headline":
    case "empty-skills":
    case "too-many-skills":
    case "empty-skill-label":
    case "invalid-years":
    case "unavailable":
      return { error: code };
    case "too-long":
      return { error: "too-long", field: typeof data?.field === "string" ? data.field : "text" };
    case "restricted-advice":
      return {
        error: "restricted-advice",
        category: (data?.category === "legal" || data?.category === "medical" || data?.category === "financial"
          ? data.category
          : "legal") as AdviceCategory,
      };
    default:
      return { error: "unavailable" };
  }
}

function mapServerWriteError(data: Record<string, unknown> | null): BoardUpdateFailure {
  const code = typeof data?.error === "string" ? data.error : "unavailable";
  if (code === "unauthorized" || code === "not-found") return { error: code };
  return mapCreateWriteError(data);
}

function mapServerReplyError(data: Record<string, unknown> | null): BoardReplyFailure {
  const code = typeof data?.error === "string" ? data.error : "unavailable";
  switch (code) {
    case "empty-author":
    case "empty-message":
    case "not-found":
    case "unavailable":
      return { error: code };
    case "too-long":
      return { error: "too-long", field: typeof data?.field === "string" ? data.field : "message" };
    case "restricted-advice":
      return {
        error: "restricted-advice",
        category: (data?.category === "legal" || data?.category === "medical" || data?.category === "financial"
          ? data.category
          : "legal") as AdviceCategory,
      };
    default:
      return { error: "unavailable" };
  }
}

export async function probeBoardApiStatus(
  options: ApiBoardOptions = {},
): Promise<boolean> {
  const base = options.baseUrl ?? "";
  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const res = await fetchFn(`${base}/api/board/status`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return false;
    const data = await readJsonSafe(res);
    return data?.connected === true;
  } catch {
    return false;
  }
}

/**
 * HTTP BoardPort adapter talking to Cloudflare Pages Functions + D1 under /api/board/*.
 */
export function makeApiBoard(options: ApiBoardOptions = {}): BoardPort {
  const base = options.baseUrl ?? "";
  const fetchFn = options.fetchImpl ?? fetch;

  return {
    status: { service: "board", connected: true, label: CONNECTED_BOARD_LABEL },

    async listProfiles(query?: BoardListQuery): Promise<Outcome<BoardProfile[], { readonly error: "unavailable" }>> {
      try {
        const params = new URLSearchParams();
        if (query?.tag) params.set("tag", query.tag);
        if (query?.search) params.set("search", query.search);
        const qs = params.toString();
        const res = await fetchFn(`${base}/api/board/profiles${qs ? `?${qs}` : ""}`, {
          method: "GET",
          headers: { Accept: "application/json" },
        });
        if (!res.ok) return { ok: false, error: "unavailable" };
        const data = await readJsonSafe(res);
        if (!Array.isArray(data?.profiles)) return { ok: false, error: "unavailable" };
        return { ok: true, value: data.profiles as BoardProfile[] };
      } catch {
        return { ok: false, error: "unavailable" };
      }
    },

    async getProfile(id: string): Promise<Outcome<BoardProfileThread | null, { readonly error: "unavailable" }>> {
      try {
        const res = await fetchFn(`${base}/api/board/profiles/${encodeURIComponent(id)}`, {
          method: "GET",
          headers: { Accept: "application/json" },
        });
        if (res.status === 404) return { ok: true, value: null };
        if (!res.ok) return { ok: false, error: "unavailable" };
        const data = await readJsonSafe(res);
        if (data === null || typeof data.profile !== "object" || data.profile === null || !Array.isArray(data.replies)) {
          return { ok: false, error: "unavailable" };
        }
        return {
          ok: true,
          value: {
            profile: data.profile as BoardProfile,
            replies: data.replies as BoardReply[],
          },
        };
      } catch {
        return { ok: false, error: "unavailable" };
      }
    },

    async createProfile(input: CreateBoardProfileInput): Promise<Outcome<CreatedBoardProfile, BoardWriteFailure>> {
      const valid = validateProfileInput(input);
      if (!valid.ok) return valid;
      try {
        const res = await fetchFn(`${base}/api/board/profiles`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(valid.value),
        });
        const data = await readJsonSafe(res);
        if (res.status === 201 && data && typeof data.profile === "object" && data.profile !== null && typeof data.manageToken === "string") {
          return {
            ok: true,
            value: { profile: data.profile as BoardProfile, manageToken: data.manageToken },
          };
        }
        if (res.status === 400) {
          return { ok: false, ...mapCreateWriteError(data) };
        }
        return { ok: false, error: "unavailable" };
      } catch {
        return { ok: false, error: "unavailable" };
      }
    },

    async updateProfile(id: string, input: UpdateBoardProfileInput, manageToken: string): Promise<Outcome<BoardProfile, BoardUpdateFailure>> {
      if (manageToken.trim() === "") return { ok: false, error: "unauthorized" };
      const valid = validateProfileInput(input);
      if (!valid.ok) return valid;
      try {
        const res = await fetchFn(`${base}/api/board/profiles/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "X-Manage-Token": manageToken,
          },
          body: JSON.stringify(valid.value),
        });
        const data = await readJsonSafe(res);
        if (res.ok && data && typeof data.profile === "object" && data.profile !== null) {
          return { ok: true, value: data.profile as BoardProfile };
        }
        if (res.status === 401) return { ok: false, error: "unauthorized" };
        if (res.status === 404) return { ok: false, error: "not-found" };
        if (res.status === 400) return { ok: false, ...mapServerWriteError(data) };
        return { ok: false, error: "unavailable" };
      } catch {
        return { ok: false, error: "unavailable" };
      }
    },

    async deleteProfile(id: string, manageToken: string): Promise<Outcome<null, BoardDeleteFailure>> {
      if (manageToken.trim() === "") return { ok: false, error: "unauthorized" };
      try {
        const res = await fetchFn(`${base}/api/board/profiles/${encodeURIComponent(id)}`, {
          method: "DELETE",
          headers: {
            Accept: "application/json",
            "X-Manage-Token": manageToken,
          },
        });
        if (res.ok) return { ok: true, value: null };
        if (res.status === 401) return { ok: false, error: "unauthorized" };
        if (res.status === 404) return { ok: false, error: "not-found" };
        return { ok: false, error: "unavailable" };
      } catch {
        return { ok: false, error: "unavailable" };
      }
    },

    async addReply(profileId: string, input: CreateReplyInput): Promise<Outcome<BoardReply, BoardReplyFailure>> {
      const valid = validateReplyInput(input);
      if (!valid.ok) return valid;
      try {
        const res = await fetchFn(`${base}/api/board/profiles/${encodeURIComponent(profileId)}/replies`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(valid.value),
        });
        const data = await readJsonSafe(res);
        if (res.status === 201 && data && typeof data.reply === "object" && data.reply !== null) {
          return { ok: true, value: data.reply as BoardReply };
        }
        if (res.status === 404) return { ok: false, error: "not-found" };
        if (res.status === 400) return { ok: false, ...mapServerReplyError(data) };
        return { ok: false, error: "unavailable" };
      } catch {
        return { ok: false, error: "unavailable" };
      }
    },
  };
}
