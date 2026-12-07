import { makeApiBoard, probeBoardApiStatus } from "./adapters/apiBoard";
import type { DraftedBoardProfile } from "./model/boardTypes";
import type { BoardPorts } from "./ports";
import { makeStandInAgent } from "./standins/agent";
import { makeStandInBoard } from "./standins/board";
import { type KeyValue, memory } from "./standins/kv";
import { makeBrowserVoice } from "./standins/voice";
import type { BoardContext, DraftStore } from "./usecases/boardContext";

export const DRAFT_KEY = "agely.board.draft.v1";

function probeStorage(kind: "localStorage" | "sessionStorage"): Storage | null {
  try {
    const store = window[kind];
    const probe = `agely.board.storage-test.${crypto.randomUUID()}`;
    store.setItem(probe, "");
    try {
      if (store.getItem(probe) !== "") return null;
    } finally {
      store.removeItem(probe);
    }
    return store;
  } catch {
    return null;
  }
}

function makeDraftStore(kv: KeyValue): DraftStore {
  return {
    read() {
      try {
        const raw = kv.getItem(DRAFT_KEY);
        return raw === null ? null : (JSON.parse(raw) as DraftedBoardProfile);
      } catch {
        return null;
      }
    },
    write(draft) {
      try {
        if (draft === null) kv.removeItem(DRAFT_KEY);
        else kv.setItem(DRAFT_KEY, JSON.stringify(draft));
      } catch {
        // Ignore storage write quota errors; draft remains active in state/navigation when possible.
      }
    },
  };
}

export function boardApiEnabled(): boolean {
  if (typeof window !== "undefined" && (window as { __AGELY_BOARD_API__?: boolean }).__AGELY_BOARD_API__ === true) {
    return true;
  }
  return typeof __ENABLE_BOARD_API__ !== "undefined" && __ENABLE_BOARD_API__ === true;
}

export function buildStandInContext(kv: KeyValue, draftKv?: KeyValue): BoardContext {
  const ports: BoardPorts = {
    board: makeStandInBoard({ kv }),
    agent: makeStandInAgent(),
    voice: makeBrowserVoice(),
  };
  return {
    ports,
    tokens: kv,
    draftStore: makeDraftStore(draftKv ?? kv),
    now: () => new Date(),
    newId: () => crypto.randomUUID(),
  };
}

/**
 * Builds the board context immediately when using the browser stand-in, or waits for the
 * Cloudflare Pages Functions status probe when API mode is enabled.
 */
export function synchronousBrowserContext(): BoardContext | null | undefined {
  if (boardApiEnabled()) return undefined;
  const local = probeStorage("localStorage");
  if (local === null) return null;
  const session = probeStorage("sessionStorage") ?? memory();
  return buildStandInContext(local, session);
}

export async function resolveBrowserContext(): Promise<BoardContext | null> {
  const local = probeStorage("localStorage");
  const session = probeStorage("sessionStorage") ?? memory();
  const connected = boardApiEnabled() ? await probeBoardApiStatus() : false;
  if (connected) {
    const ports: BoardPorts = {
      board: makeApiBoard(),
      agent: makeStandInAgent(),
      voice: makeBrowserVoice(),
    };
    return {
      ports,
      tokens: local ?? memory(),
      draftStore: makeDraftStore(session),
      now: () => new Date(),
      newId: () => crypto.randomUUID(),
    };
  }
  if (local === null) return null;
  return buildStandInContext(local, session);
}
