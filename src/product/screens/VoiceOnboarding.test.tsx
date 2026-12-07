// @vitest-environment happy-dom
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n";
import type { DraftedBoardProfile } from "../model/boardTypes";
import type { VoicePort } from "../ports";
import { makeStandInAgent } from "../standins/agent";
import { makeStandInBoard } from "../standins/board";
import { memory } from "../standins/kv";
import type { BoardContext } from "../usecases/boardContext";
import { PostInterviewScreen } from "./PostInterviewScreen";

const mounted: { readonly root: Root; readonly container: HTMLDivElement }[] = [];

afterEach(() => {
  for (const { root, container } of mounted.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
});

function makeVoiceContext(transcripts: string[]): { readonly ctx: BoardContext; readonly spoken: string[] } {
  const spoken: string[] = [];
  let draft: DraftedBoardProfile | null = null;
  let seq = 0;
  const voice: VoicePort = {
    status: { service: "voice", connected: true, label: "Browser speech is ready for spoken answers and reading questions aloud." },
    capabilities: () => ({ canListen: true, canSpeak: true }),
    async listen() {
      const next = transcripts.shift();
      return next === undefined ? { ok: false, error: "no-speech" } : { ok: true, transcript: next };
    },
    cancelListen() {},
    async speak(text) {
      spoken.push(text);
      return true;
    },
    stopSpeaking() {},
  };
  const ctx: BoardContext = {
    ports: {
      board: makeStandInBoard({
        kv: memory(),
        now: () => new Date("2026-12-07T12:00:00.000Z"),
        newId: () => `id-${++seq}`,
        newToken: () => `tok-${++seq}-0123456789abcdef`,
      }),
      agent: makeStandInAgent(),
      voice,
    },
    tokens: memory(),
    draftStore: {
      read: () => draft,
      write: (next) => {
        draft = next;
      },
    },
    now: () => new Date("2026-12-07T12:00:00.000Z"),
    newId: () => `id-${++seq}`,
  };
  return { ctx, spoken };
}

async function clickButton(container: HTMLElement, text: string) {
  const button = [...container.querySelectorAll("button")].find((btn) => btn.textContent?.trim() === text);
  if (button === undefined) throw new Error(`Missing button: ${text}`);
  await act(async () => {
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

describe("voice-first onboarding on the free message board", () => {
  it("completes name, read-aloud, and spoken interview into a draft without auto-posting", async () => {
    window.history.replaceState(null, "", "/?lang=en#/app/post");
    const { ctx, spoken } = makeVoiceContext([
      "Ruth Adeyemi",
      "I ran procurement for a manufacturer for 34 years.",
      "Choosing suppliers and negotiating contracts.",
      "I renegotiated tooling ownership before signing.",
      "Leeds, England",
    ]);

    const go = vi.fn();
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    mounted.push({ root, container });

    await act(async () => {
      root.render(
        <I18nProvider>
          <PostInterviewScreen ctx={ctx} params={{}} route="post" go={go} />
        </I18nProvider>,
      );
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    await clickButton(container, "Speak your name");
    await clickButton(container, "Read question aloud");
    expect(spoken).toHaveLength(1);

    for (let i = 0; i < 4; i += 1) {
      await clickButton(container, "Speak your answer");
    }

    expect(go).toHaveBeenCalledWith("review");
    expect(ctx.draftStore.read()).toMatchObject({
      name: "Ruth Adeyemi",
      yearsExperience: 34,
      location: "Leeds, England",
    });
    // Nothing posted before explicit review action.
    expect(await ctx.ports.board.listProfiles()).toEqual({ ok: true, value: [] });
  });
});
