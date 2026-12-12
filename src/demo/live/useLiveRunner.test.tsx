// @vitest-environment happy-dom
import { act, StrictMode, type Dispatch } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { scriptedServices } from "../services/scripted";
import { createReducer, initialState, type DemoAction, type DemoState } from "../state/reducer";
import type { AgentTurn } from "./types";
import { useLiveRunner } from "./useLiveRunner";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const roots: Root[] = [];
const reduce = createReducer(scriptedServices);
const TURN: AgentTurn = { message: "Opening", options: ["One", "Two", "Three"], done: false };

function Runner({ state, dispatch }: { state: DemoState; dispatch: Dispatch<DemoAction> }) {
  useLiveRunner(state, dispatch);
  return null;
}

function pendingState() {
  let state = reduce(initialState(new Date(2026, 10, 11)), { type: "setLiveEnabled", enabled: true });
  state = reduce(state, { type: "next" });
  return reduce(state, { type: "liveRequest", conversation: "interview" });
}

function mount() {
  const root = createRoot(document.createElement("div"));
  roots.push(root);
  return async (state: DemoState, dispatch: Dispatch<DemoAction>) => {
    await act(async () => root.render(<StrictMode><Runner state={state} dispatch={dispatch} /></StrictMode>));
  };
}

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  delete window.__AGELY_PREVIEW__;
});

describe("live runner request ownership", () => {
  it("runs each pending request once under StrictMode, even after resolution before state commits", async () => {
    const turn = vi.fn(async () => TURN);
    window.__AGELY_PREVIEW__ = { appInfo: { name: "Agely", version: "test" }, status: vi.fn(), turn };
    const dispatch = vi.fn();
    const render = mount();
    let state = pendingState();
    await render(state, dispatch);
    expect(turn).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "liveTurnReceived", conversation: "interview", requestId: 1, turn: TURN });
    // A render can precede the reducer committing a resolved request. Promise cleanup must not resend it.
    await render({ ...state, live: { ...state.live, conversations: { ...state.live.conversations } } }, dispatch);
    expect(turn).toHaveBeenCalledTimes(1);
    state = reduce(state, dispatch.mock.calls[0]![0]);
    await render(state, dispatch);
    for (let index = 0; index < 20; index += 1) {
      state = reduce(reduce(state, { type: "redoInterview" }), { type: "liveRequest", conversation: "interview" });
      await render(state, dispatch);
      state = reduce(state, dispatch.mock.calls.at(-1)![0]);
      await render(state, dispatch);
    }
    expect(turn).toHaveBeenCalledTimes(21);
    expect(dispatch.mock.calls.map(([action]) => action.requestId)).toEqual(Array.from({ length: 21 }, (_, index) => index + 1));
    expect(turn).toHaveBeenLastCalledWith({ brief: expect.objectContaining({ conversation: "interview" }), transcript: [] });
  });

  it("ignores an old completion while a replay request is still pending", async () => {
    const resolve: ((turn: AgentTurn) => void)[] = [];
    const turn = vi.fn(() => new Promise<AgentTurn>((done) => resolve.push(done)));
    window.__AGELY_PREVIEW__ = { appInfo: { name: "Agely", version: "test" }, status: vi.fn(), turn };
    let state = pendingState();
    const dispatch = (action: DemoAction) => { state = reduce(state, action); };
    const render = mount();
    await render(state, dispatch);
    state = reduce(reduce(state, { type: "redoInterview" }), { type: "liveRequest", conversation: "interview" });
    await render(state, dispatch);
    expect(turn).toHaveBeenCalledTimes(2);
    await act(async () => resolve[0]!({ ...TURN, message: "Stale" }));
    await render(state, dispatch);
    expect(state.live.conversations.interview).toMatchObject({ lines: [], pending: { requestId: 2 } });
    expect(turn).toHaveBeenCalledTimes(2);
    await act(async () => resolve[1]!(TURN));
    await render(state, dispatch);
    expect(state.live.conversations.interview.lines).toEqual([{ speaker: "agent", text: TURN.message }]);
  });
});
