import { describe, expect, it } from "vitest";
import type { Account } from "../model/types";
import { memory } from "../standins/kv";
import { createApiClient } from "./client";
import { makeRemoteStore } from "./store";

const account: Account = {
  id: "sam", name: "Sam", email: "sam@example.com", activeRole: "buyer", roles: ["buyer"], createdAt: "2026-11-14T12:00:00Z",
};

function fixture(status: number, body: unknown) {
  const requests: { method: string; path: string; body: unknown }[] = [];
  const client = createApiClient({
    baseUrl: "https://api.example", kv: memory(),
    fetchImpl: async (input, init) => {
      requests.push({
        method: init?.method ?? "GET", path: new URL(String(input)).pathname,
        body: typeof init?.body === "string" ? JSON.parse(init.body) : null,
      });
      return Response.json(body, { status });
    },
  });
  return { store: makeRemoteStore(client), requests };
}

describe("Remote store commits", () => {
  it("sends one ordered batch after all work completes, including repeated operations on a key", async () => {
    const { store, requests } = fixture(200, { ok: true });
    const rename = { ...account, name: "Sam Ortiz" };
    await store.transaction(async (tx) => {
      await tx.put("account", account);
      await tx.transaction(async (inner) => {
        await inner.remove("account", account.id);
        await inner.put("account", rename);
      });
      expect(await tx.get("account", account.id)).toEqual(rename);
      expect(requests).toEqual([]);
    });
    expect(requests).toEqual([{ method: "POST", path: "/api/store/transaction", body: { ops: [
      { op: "put", kind: "account", entity: account },
      { op: "remove", kind: "account", id: account.id },
      { op: "put", kind: "account", entity: rename },
    ] } }]);
  });

  it.each([
    { status: 200, body: {} },
    { status: 200, body: { ok: "true" } },
    { status: 200, body: { ok: false } },
    { status: 302, body: { ok: true } },
    { status: 503, body: { ok: true } },
  ])("requires a successful acknowledgement for every write ($status, $body)", async ({ status, body }) => {
    const { store } = fixture(status, body);
    await expect(store.put("account", account)).rejects.toThrow();
    await expect(store.remove("account", account.id)).rejects.toThrow();
    await expect(store.transaction((tx) => tx.put("account", account))).rejects.toThrow();
  });

  it.each([
    { status: 503, body: { error: "unavailable" } },
    { status: 200, body: {} },
    { status: 200, body: { entities: "missing", entity: "missing" } },
    { status: 200, body: { entities: [null], entity: { id: "wrong-record" } } },
  ])("aborts before submitting a batch if an earlier read fails ($status, $body)", async ({ status, body }) => {
    const { store, requests } = fixture(status, body);
    await expect(store.transaction(async (tx) => {
      await tx.put("account", account);
      await tx.list("brief");
    })).rejects.toThrow();
    await expect(store.transaction(async (tx) => {
      await tx.remove("account", account.id);
      await tx.get("brief", "b1");
    })).rejects.toThrow();
    expect(requests.map((entry) => entry.method)).toEqual(["GET", "GET"]);
  });

  it("keeps an absent or private record distinct from a failed read", async () => {
    expect(await fixture(200, { entity: null }).store.get("brief", "b1")).toBeNull();
    expect(await fixture(403, { error: "forbidden" }).store.get("brief", "b1")).toBeNull();
    expect(await fixture(200, { entities: [] }).store.list("brief")).toEqual([]);
  });

  it("returns the Worker conflict when saving a batch fails", async () => {
    const { store, requests } = fixture(409, { ok: false, error: "time-taken" });
    await expect(store.transaction((tx) => tx.put("account", account))).rejects.toThrow("time-taken");
    expect(requests).toHaveLength(1);
  });
});
