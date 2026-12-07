import type { DraftedBoardProfile } from "../model/boardTypes";
import type { BoardPorts } from "../ports";
import type { KeyValue } from "../standins/kv";

/** Everything a free message board use case needs: ports, edit-token storage, draft store, and clock/id helpers. */
export interface BoardContext {
  readonly ports: BoardPorts;
  readonly tokens: KeyValue;
  readonly draftStore: DraftStore;
  readonly now: () => Date;
  readonly newId: () => string;
}

export interface DraftStore {
  read(): DraftedBoardProfile | null;
  write(draft: DraftedBoardProfile | null): void;
}
