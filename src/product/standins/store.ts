import { STAND_IN_LABELS } from "../copy";
import { KINDS, type EntityMap, type Kind } from "../model/types";
import type { StoreOp, StorePort } from "../ports";
import { matchingEntities, storeTransaction } from "../ports/storeTransaction";
import { type KeyValue, readJson, writeJson } from "./kv";

/** The version is part of the key so a later change of shape discards old data on purpose. */
export const STORE_KEY = "agely.product.v1";

type Document = { [K in Kind]: Record<string, EntityMap[K]> };

const empty = (): Document => Object.fromEntries(KINDS.map((k) => [k, {}])) as Document;

/**
 * Stand-in storage: one JSON document in the browser's key-value storage (research R3). It
 * keeps data on one device and checks no permissions; the use cases do that.
 */
export function makeStandInStore(kv: KeyValue): StorePort {
  const read = (): Document => ({ ...empty(), ...readJson<Partial<Document>>(kv, STORE_KEY, {}) });

  async function commit(ops: readonly StoreOp[]): Promise<void> {
    // Read the latest document at commit so independent edits survive an awaited callback.
    // Apply every change in memory before the single synchronous storage write.
    const doc = read();
    for (const change of ops) {
      const rows: Record<string, EntityMap[Kind]> = doc[change.kind];
      if (change.op === "remove") delete rows[change.id];
      else rows[change.entity.id] = change.entity;
    }
    writeJson(kv, STORE_KEY, doc);
  }

  const store: StorePort = {
    status: { service: "storage", connected: false, label: STAND_IN_LABELS.storage },

    async get(kind, id) {
      const rows = read()[kind];
      return Object.hasOwn(rows, id) ? rows[id] : null;
    },

    async list<K extends Kind>(kind: K, where: Partial<EntityMap[K]> = {}) {
      return matchingEntities<K>(Object.values(read()[kind]), where);
    },

    put(kind, entity) {
      return commit([{ op: "put", kind, entity }]);
    },

    remove(kind, id) {
      return commit([{ op: "remove", kind, id }]);
    },

    transaction(work) {
      return storeTransaction(store, work, commit);
    },
  };
  return store;
}
