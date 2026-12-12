import { describe, expect, it } from "vitest";
import type { Account } from "../model/types";
import { memory } from "./kv";
import { makeStandInStore } from "./store";

const key = "agely.product.v1";
const original: Account = {
  id: "a", name: "Sam", email: "sam@example.com", createdAt: "2026-12-07T12:00:00Z",
  roles: ["buyer"], activeRole: "buyer",
};

async function fixture(failFirstWrite = false) {
  const kv = memory();
  await makeStandInStore(kv).put("account", original);
  const writes: string[] = [];
  const store = makeStandInStore({
    getItem: kv.getItem,
    setItem(name, value) {
      writes.push(name);
      if (failFirstWrite && writes.length === 1) throw new Error("Storage full");
      kv.setItem(name, value);
    },
    removeItem(name) {
      writes.push(name);
      kv.removeItem(name);
    },
  });
  return { store, writes, saved: () => kv.getItem(key), reopen: () => makeStandInStore(kv) };
}

describe("Stand-in transaction persistence", () => {
  it("writes one document to the existing key after all nested work finishes", async () => {
    const { store, writes, reopen } = await fixture();
    const replacement = { ...original, id: "b" };
    await store.transaction(async (tx) => {
      await tx.remove("account", original.id);
      await tx.transaction(async (nested) => nested.put("account", replacement));
      expect(writes).toEqual([]);
    });
    expect(writes).toEqual([key]);
    expect(await reopen().list("account")).toEqual([replacement]);
  });

  it("does not write a rejected transaction or restore a snapshot over existing data", async () => {
    const { store, writes, saved } = await fixture();
    const before = saved();
    await expect(store.transaction(async (tx) => {
      await tx.remove("account", original.id);
      throw new Error("Discard");
    })).rejects.toThrow("Discard");
    expect(saved()).toBe(before);
    expect(writes).toEqual([]);
  });

  it("does not write after a read-only transaction", async () => {
    const { store, writes } = await fixture();
    expect(await store.transaction((tx) => tx.get("account", original.id))).toEqual(original);
    expect(writes).toEqual([]);
  });

  it("keeps the last complete document without a second write if storage rejects the commit", async () => {
    const { store, writes, saved, reopen } = await fixture(true);
    const before = saved();
    await expect(store.transaction(async (tx) => {
      await tx.remove("account", original.id);
      await tx.put("account", { ...original, id: "b" });
    })).rejects.toThrow("Storage full");
    expect(saved()).toBe(before);
    expect(await reopen().list("account")).toEqual([original]);
    expect(writes).toEqual([key]);
  });
});
