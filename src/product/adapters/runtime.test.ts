// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { browserContext } from "../runtime";

afterEach(() => {
  vi.unstubAllEnvs();
  window.history.replaceState(null, "", "/#/app");
});

describe("browserContext runtime adapter switch", () => {
  it("stays on offline stand-ins when VITE_AGELY_API_URL is unset", () => {
    vi.stubEnv("VITE_AGELY_API_URL", "");
    const ctx = browserContext();
    expect(ctx).not.toBeNull();
    expect(ctx?.ports.store.status.connected).toBe(false);
    expect(ctx?.ports.auth.status.connected).toBe(false);
    expect(ctx?.ports.payments.status.connected).toBe(false);
    expect(ctx?.ports.meetings.status.connected).toBe(false);
    expect(ctx?.ports.agent.status.connected).toBe(false);
  });

  it("connects live remote adapters when VITE_AGELY_API_URL is configured unless ?mode=standin is set", () => {
    vi.stubEnv("VITE_AGELY_API_URL", "https://api.agely.example");
    const live = browserContext();
    expect(live).not.toBeNull();
    expect(live?.ports.store.status.connected).toBe(true);
    expect(live?.ports.auth.status.connected).toBe(true);
    expect(live?.ports.payments.status.connected).toBe(true);
    expect(live?.ports.meetings.status.connected).toBe(true);
    expect(live?.ports.agent.status.connected).toBe(true);

    window.history.replaceState(null, "", "/?mode=standin#/app");
    const forcedStandIn = browserContext();
    expect(forcedStandIn?.ports.store.status.connected).toBe(false);
  });
});
