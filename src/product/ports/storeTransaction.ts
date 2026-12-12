import type { EntityMap, Kind } from "../model/types";
import type { StoreOp, StorePort, StoreTransaction } from "./index";

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export function matchingEntities<K extends Kind>(items: EntityMap[K][], where: Partial<EntityMap[K]>): EntityMap[K][] {
  const fields = Object.keys(where) as (keyof EntityMap[K])[];
  return items.filter((item) => fields.every((field) => item[field] === where[field]));
}

/**
 * Keep writes private until the callback succeeds. Reads see the backing store plus our
 * ordered changes. A child transaction uses its parent as the backing store and merges
 * into the parent only on success, so a caught child failure cannot leak into the batch.
 */
export async function storeTransaction<T>(
  base: StorePort,
  work: (tx: StoreTransaction) => Promise<T>,
  commit: (ops: readonly StoreOp[]) => void | Promise<void>,
): Promise<T> {
  const ops: StoreOp[] = [];
  const tx: StoreTransaction = {
    status: base.status,

    async get<K extends Kind>(kind: K, id: string) {
      for (let i = ops.length - 1; i >= 0; i--) {
        const change = ops[i];
        if (change.kind !== kind) continue;
        if (change.op === "remove") {
          if (change.id === id) return null;
        } else if (change.entity.id === id) return copy(change.entity as EntityMap[K]);
      }
      return base.get(kind, id);
    },

    async list<K extends Kind>(kind: K, where: Partial<EntityMap[K]> = {}) {
      const rows = new Map((await base.list(kind)).map((item) => [item.id, item]));
      for (const change of ops) {
        if (change.kind !== kind) continue;
        if (change.op === "remove") rows.delete(change.id);
        else rows.set(change.entity.id, change.entity as EntityMap[K]);
      }
      return matchingEntities<K>([...rows.values()], where).map(copy);
    },

    async put(kind, entity) {
      ops.push({ op: "put", kind, entity: copy(entity) });
    },

    async decideProposal(offer, state) {
      ops.push({ op: "put", kind: "proposal", entity: { ...copy(offer), state }, ifWaiting: true });
    },

    async remove(kind, id) {
      ops.push({ op: "remove", kind, id });
    },

    transaction(nested) {
      return storeTransaction(tx, nested, (changes) => {
        for (const change of changes) ops.push(change);
      });
    },
  };

  const result = await work(tx);
  if (ops.length > 0) await commit(ops);
  return result;
}
