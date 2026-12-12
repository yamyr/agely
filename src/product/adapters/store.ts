import { CONNECTED_LABELS } from "../copy";
import type { EntityMap, Kind } from "../model/types";
import type { StorePort } from "../ports";
import { storeTransaction } from "../ports/storeTransaction";
import type { ApiClient } from "./client";

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export function makeRemoteStore(client: ApiClient): StorePort {
  async function write(path: string, init: RequestInit, action: string): Promise<void> {
    const { status, data } = await client.request<{ ok?: boolean; error?: string }>(path, init);
    if (status < 200 || status >= 300 || data?.ok !== true) {
      throw new Error(data?.error ?? `${action} failed (${status})`);
    }
  }

  const store: StorePort = {
    status: { service: "storage", connected: true, label: CONNECTED_LABELS.storage },

    async get<K extends Kind>(kind: K, id: string): Promise<EntityMap[K] | null> {
      const { status, data } = await client.request<{ entity?: EntityMap[K] | null }>(
        `/api/store/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`,
      );
      // Missing and private entities are expected. A failed read must abort dependent writes.
      if (status === 403) return null;
      const entity = data?.entity;
      if (status < 200 || status >= 300 || (entity !== null && entity?.id !== id)) {
        throw new Error(`Store get failed (${status})`);
      }
      return entity === null ? null : copy(entity);
    },

    async list<K extends Kind>(kind: K, where: Partial<EntityMap[K]> = {}): Promise<EntityMap[K][]> {
      const params = Object.keys(where).length > 0 ? `?where=${encodeURIComponent(JSON.stringify(where))}` : "";
      const { status, data } = await client.request<{ entities?: EntityMap[K][] }>(
        `/api/store/${encodeURIComponent(kind)}${params}`,
      );
      if (status < 200 || status >= 300 || !Array.isArray(data?.entities)
        || data.entities.some((item) => typeof item?.id !== "string" || !item.id.trim())) {
        throw new Error(`Store list failed (${status})`);
      }
      return data.entities.map(copy);
    },

    put(kind, entity) {
      return write(`/api/store/${encodeURIComponent(kind)}`, {
        method: "PUT", body: JSON.stringify({ entity }),
      }, "Store put");
    },

    remove(kind, id) {
      return write(`/api/store/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`, { method: "DELETE" }, "Store remove");
    },

    transaction(work) {
      return storeTransaction(store, work, (ops) => write("/api/store/transaction", {
        method: "POST", body: JSON.stringify({ ops }),
      }, "Transaction"));
    },
  };
  return store;
}
