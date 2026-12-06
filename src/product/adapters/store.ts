import type { StoreOp } from "../../../worker/src/store";
import { CONNECTED_LABELS } from "../copy";
import type { EntityMap, Kind } from "../model/types";
import type { StorePort } from "../ports";
import type { ApiClient } from "./client";

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export function makeRemoteStore(client: ApiClient): StorePort {
  const store: StorePort = {
    status: { service: "storage", connected: true, label: CONNECTED_LABELS.storage },

    async get<K extends Kind>(kind: K, id: string): Promise<EntityMap[K] | null> {
      const { status, data } = await client.request<{ entity?: EntityMap[K] | null }>(
        `/api/store/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`,
      );
      if (status >= 400 || data.entity == null) return null;
      return copy(data.entity);
    },

    async list<K extends Kind>(kind: K, where: Partial<EntityMap[K]> = {}): Promise<EntityMap[K][]> {
      const params = Object.keys(where).length > 0 ? `?where=${encodeURIComponent(JSON.stringify(where))}` : "";
      const { status, data } = await client.request<{ entities?: EntityMap[K][] }>(
        `/api/store/${encodeURIComponent(kind)}${params}`,
      );
      if (status >= 400 || !Array.isArray(data.entities)) return [];
      return data.entities.map(copy);
    },

    async put<K extends Kind>(kind: K, entity: EntityMap[K]): Promise<void> {
      const { status, data } = await client.request<{ ok?: boolean; error?: string }>(
        `/api/store/${encodeURIComponent(kind)}`,
        {
          method: "PUT",
          body: JSON.stringify({ entity }),
        },
      );
      if (status >= 400 || data.ok === false) {
        throw new Error(data.error ?? `Store put failed (${status})`);
      }
    },

    async remove(kind: Kind, id: string): Promise<void> {
      const { status, data } = await client.request<{ ok?: boolean; error?: string }>(
        `/api/store/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      if (status >= 400 || data.ok === false) {
        throw new Error(data.error ?? `Store remove failed (${status})`);
      }
    },

    async transaction<T>(work: (tx: StorePort) => Promise<T>): Promise<T> {
      const ops: StoreOp[] = [];
      const puts = new Map<string, EntityMap[Kind]>();
      const removes = new Set<string>();
      const key = (kind: Kind, id: string) => `${kind}:${id}`;

      const tx: StorePort = {
        status: store.status,
        async get<K extends Kind>(kind: K, id: string): Promise<EntityMap[K] | null> {
          const k = key(kind, id);
          if (removes.has(k)) return null;
          const local = puts.get(k);
          if (local !== undefined) return copy(local as EntityMap[K]);
          return store.get(kind, id);
        },
        async list<K extends Kind>(kind: K, where: Partial<EntityMap[K]> = {}): Promise<EntityMap[K][]> {
          const base = await store.list(kind);
          const merged = new Map<string, EntityMap[K]>();
          for (const item of base) {
            const id = (item as { id: string }).id;
            if (!removes.has(key(kind, id))) merged.set(id, item);
          }
          for (const [k, item] of puts.entries()) {
            if (k.startsWith(`${kind}:`)) merged.set((item as { id: string }).id, copy(item as EntityMap[K]));
          }
          const filters = Object.entries(where);
          return [...merged.values()].filter((entity) =>
            filters.every(([field, val]) => (entity as unknown as Record<string, unknown>)[field] === val),
          );
        },
        async put<K extends Kind>(kind: K, entity: EntityMap[K]): Promise<void> {
          const id = (entity as { id: string }).id;
          const k = key(kind, id);
          removes.delete(k);
          puts.set(k, copy(entity));
          ops.push({ op: "put", kind, entity: copy(entity) });
        },
        async remove(kind: Kind, id: string): Promise<void> {
          const k = key(kind, id);
          puts.delete(k);
          removes.add(k);
          ops.push({ op: "remove", kind, id });
        },
        async transaction<U>(nested: (inner: StorePort) => Promise<U>): Promise<U> {
          return nested(tx);
        },
      };

      const result = await work(tx);
      if (ops.length > 0) {
        const { status, data } = await client.request<{ ok?: boolean; error?: string }>("/api/store/transaction", {
          method: "POST",
          body: JSON.stringify({ ops }),
        });
        if (status >= 400 || data.ok === false) {
          throw new Error(data.error ?? `Transaction failed (${status})`);
        }
      }
      return result;
    },
  };

  return store;
}
