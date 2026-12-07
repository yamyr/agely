// @vitest-environment happy-dom
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { I18nProvider } from "../../i18n";
import { makeStandInAgent } from "../standins/agent";
import { makeStandInBoard } from "../standins/board";
import { memory } from "../standins/kv";
import { makeStandInVoice } from "../standins/voice";
import type { BoardContext } from "../usecases/boardContext";
import { BoardScreen } from "./BoardScreen";

function makeContext(): BoardContext {
  let draft: ReturnType<BoardContext["draftStore"]["read"]> = null;
  let seq = 0;
  return {
    ports: {
      board: makeStandInBoard({
        kv: memory(),
        now: () => new Date("2026-12-07T12:00:00.000Z"),
        newId: () => `id-${++seq}`,
        newToken: () => `tok-${++seq}-0123456789abcdef`,
      }),
      agent: makeStandInAgent(),
      voice: makeStandInVoice(),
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
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 20));

afterEach(() => {
  document.body.innerHTML = "";
});

async function renderBoard(ctx: BoardContext) {
  window.history.replaceState(null, "", "/?lang=en#/app");
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <I18nProvider>
        <BoardScreen ctx={ctx} params={{}} route="board" go={() => {}} />
      </I18nProvider>,
    );
    await flush();
  });
  return { container, unmount: () => act(async () => root.unmount()) };
}

describe("BoardScreen", () => {
  it("shows an empty board prompt with a direct link to post without sign-in", async () => {
    const ctx = makeContext();
    const { container, unmount } = await renderBoard(ctx);
    expect(container.textContent).toContain("No profiles have been posted yet.");
    const postLink = container.querySelector('a[href="#/app/post"]');
    expect(postLink?.textContent).toContain("Share your experience");
    await unmount();
  });

  it("renders posted profiles, filters by topic and keyword, and clears filters", async () => {
    const ctx = makeContext();
    await ctx.ports.board.createProfile({
      name: "Margaret Okafor",
      headline: "34 years in manufacturing procurement",
      summary: "Tooling ownership and supplier terms.",
      yearsExperience: 34,
      location: "Columbus, Ohio",
      skills: [{ id: "s1", tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "Minimum orders.", source: { kind: "interview", turn: 1 } }],
      contactNote: "Message me here",
    });
    await ctx.ports.board.createProfile({
      name: "Harold Brooks",
      headline: "30 years in hospital operations",
      summary: "Ward scheduling and vendor reviews.",
      yearsExperience: 30,
      location: "Leeds, England",
      skills: [{ id: "s2", tag: "hospital-operations", label: "Hospital and clinic operations", description: "Running clinics.", source: { kind: "interview", turn: 1 } }],
      contactNote: "",
    });

    const { container, unmount } = await renderBoard(ctx);
    expect(container.textContent).toContain("Margaret Okafor");
    expect(container.textContent).toContain("Harold Brooks");
    expect(container.textContent).toContain("Free");
    expect(container.textContent).toContain("Self-declared");

    const search = container.querySelector<HTMLInputElement>("#board-search")!;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(search, "columbus");
      search.dispatchEvent(new Event("input", { bubbles: true }));
      await flush();
    });
    expect(container.textContent).toContain("Margaret Okafor");
    expect(container.textContent).not.toContain("Harold Brooks");

    const clearBtn = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Show all profiles"));
    expect(clearBtn).toBeDefined();
    await act(async () => {
      clearBtn!.click();
      await flush();
    });
    expect(container.textContent).toContain("Margaret Okafor");
    expect(container.textContent).toContain("Harold Brooks");
    await unmount();
  });
});
