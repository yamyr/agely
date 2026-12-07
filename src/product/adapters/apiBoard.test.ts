import { describe, expect, it } from "vitest";
import { makeMemoryD1 } from "../../../functions/api/board/board.test";
import type { BoardEnv } from "../../../functions/api/board/_shared";
import { onRequestGet as listProfilesHandler, onRequestPost as createProfileHandler } from "../../../functions/api/board/profiles";
import {
  onRequestDelete as deleteProfileHandler,
  onRequestGet as getProfileHandler,
  onRequestPatch as patchProfileHandler,
} from "../../../functions/api/board/profiles/[id]";
import { onRequestPost as createReplyHandler } from "../../../functions/api/board/profiles/[id]/replies";
import { boardContract } from "../ports/contract/board";
import { makeApiBoard } from "./apiBoard";

function makeHandlerFetch(env: BoardEnv): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(raw, "https://agely.dev");
    const request = new Request(url.toString(), init);
    const method = request.method.toUpperCase();

    if (url.pathname === "/api/board/profiles") {
      if (method === "GET") return listProfilesHandler({ request, env, params: {} });
      if (method === "POST") return createProfileHandler({ request, env, params: {} });
    }
    const repliesMatch = /^\/api\/board\/profiles\/([^/]+)\/replies$/.exec(url.pathname);
    if (repliesMatch && method === "POST") {
      return createReplyHandler({ request, env, params: { id: decodeURIComponent(repliesMatch[1]!) } });
    }
    const idMatch = /^\/api\/board\/profiles\/([^/]+)$/.exec(url.pathname);
    if (idMatch) {
      const id = decodeURIComponent(idMatch[1]!);
      if (method === "GET") return getProfileHandler({ request, env, params: { id } });
      if (method === "PATCH") return patchProfileHandler({ request, env, params: { id } });
      if (method === "DELETE") return deleteProfileHandler({ request, env, params: { id } });
    }
    return new Response("Not found", { status: 404 });
  }) as typeof fetch;
}

let currentFetch: typeof fetch = makeHandlerFetch({ DB: makeMemoryD1() });

boardContract("api-board + functions/D1", () => {
  const db = makeMemoryD1();
  let time = new Date("2026-12-07T12:00:00.000Z").getTime();
  currentFetch = makeHandlerFetch({ DB: db, now: () => new Date(time) });
  const make = () => makeApiBoard({ fetchImpl: (...args) => currentFetch(...args) });
  return {
    board: make(),
    reopen: make,
    advance: (ms) => {
      time += ms;
    },
  };
});

describe("ApiBoard resilience", () => {
  it("returns unavailable when the backend cannot be reached or responds with 503", async () => {
    const down = makeApiBoard({
      fetchImpl: (async () => {
        throw new Error("Network down");
      }) as typeof fetch,
    });
    expect(await down.listProfiles()).toEqual({ ok: false, error: "unavailable" });
    expect(await down.getProfile("x")).toEqual({ ok: false, error: "unavailable" });

    const noDb = makeApiBoard({ fetchImpl: makeHandlerFetch({}) });
    expect(await noDb.listProfiles()).toEqual({ ok: false, error: "unavailable" });
    expect(await noDb.deleteProfile("x", "tok")).toEqual({ ok: false, error: "unavailable" });
  });
});
