import { makeRemoteAgent } from "./adapters/agent";
import { makeRemoteAuth } from "./adapters/auth";
import { createApiClient } from "./adapters/client";
import { makeRemoteMeetings } from "./adapters/meetings";
import { makeRemotePayments } from "./adapters/payments";
import { makeRemoteStore } from "./adapters/store";
import type { Ports } from "./ports";
import { makeStandInAgent } from "./standins/agent";
import { makeStandInAuth, randomCode } from "./standins/auth";
import { tryOutClock } from "./standins/clock";
import { makeStandInMeetings } from "./standins/meetings";
import { makeStandInPayments } from "./standins/payments";
import { makeStandInStore } from "./standins/store";
import { makeBrowserVoice } from "./standins/voice";
import type { Context } from "./usecases/context";

function configuredApiUrl(): string | null {
  const forcedStandIn = new URLSearchParams(window.location.search).get("mode") === "standin";
  if (forcedStandIn) return null;
  const raw = import.meta.env.VITE_AGELY_API_URL;
  return typeof raw === "string" && raw.trim() !== "" ? raw.trim() : null;
}

/**
 * The context the product runs with in a browser. Uses stand-ins over browser storage by default
 * (zero network requests); switches to live Cloudflare Worker adapters when VITE_AGELY_API_URL is set.
 */
export function browserContext(): Context | null {
  let kv: Storage;
  try {
    kv = window.localStorage;
    // Access may succeed even when a browser blocks writes.
    const probe = `agely.product.storage-test.${crypto.randomUUID()}`;
    kv.setItem(probe, "");
    try {
      if (kv.getItem(probe) !== "") return null;
    } finally {
      kv.removeItem(probe);
    }
  } catch {
    return null;
  }
  const clock = tryOutClock(kv, () => Date.now());
  const now = (): Date => clock.now();
  const newId = (): string => crypto.randomUUID();
  const apiUrl = configuredApiUrl();
  const voice = makeBrowserVoice();

  if (apiUrl !== null) {
    const client = createApiClient({ baseUrl: apiUrl, kv });
    const ports: Ports = {
      auth: makeRemoteAuth(client),
      store: makeRemoteStore(client),
      agent: makeRemoteAgent(client),
      payments: makeRemotePayments(client),
      meetings: makeRemoteMeetings(client),
      voice,
    };
    return { ports, now, newId, clock };
  }

  const ports: Ports = {
    auth: makeStandInAuth({ kv, now, newCode: randomCode, newId }),
    store: makeStandInStore(kv, now),
    agent: makeStandInAgent(),
    payments: makeStandInPayments(kv),
    meetings: makeStandInMeetings(),
    voice,
  };
  return { ports, now, newId, clock };
}
