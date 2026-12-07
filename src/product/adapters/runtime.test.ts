// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveBrowserContext, synchronousBrowserContext } from "../runtime";

afterEach(() => {
  delete (window as { __AGELY_BOARD_API__?: boolean }).__AGELY_BOARD_API__;
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});

describe("board runtime adapter switch", () => {
  it("stays on browser stand-in immediately when board API mode is disabled", () => {
    const ctx = synchronousBrowserContext();
    expect(ctx).not.toBeNull();
    expect(ctx).not.toBeUndefined();
    expect(ctx?.ports.board.status.connected).toBe(false);
    expect(ctx?.ports.agent.status.connected).toBe(false);
  });

  it("defers to resolveBrowserContext when enabled and switches to ApiBoard only when /api/board/status reports connected", async () => {
    (window as { __AGELY_BOARD_API__?: boolean }).__AGELY_BOARD_API__ = true;
    expect(synchronousBrowserContext()).toBeUndefined();

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ connected: true }), { status: 200 })),
    );
    const live = await resolveBrowserContext();
    expect(live).not.toBeNull();
    expect(live?.ports.board.status.connected).toBe(true);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ connected: false, reason: "no-database" }), { status: 200 })),
    );
    const fallback = await resolveBrowserContext();
    expect(fallback).not.toBeNull();
    expect(fallback?.ports.board.status.connected).toBe(false);
  });
});
