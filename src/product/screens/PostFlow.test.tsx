// @vitest-environment happy-dom
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n";
import type { DraftedBoardProfile } from "../model/boardTypes";
import { makeStandInAgent } from "../standins/agent";
import { makeStandInBoard } from "../standins/board";
import { memory } from "../standins/kv";
import { makeStandInVoice } from "../standins/voice";
import type { BoardContext } from "../usecases/boardContext";
import { DraftReviewScreen } from "./DraftReviewScreen";
import { PostInterviewScreen } from "./PostInterviewScreen";

function makeContext(): BoardContext {
  let draft: DraftedBoardProfile | null = null;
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

const flush = () => new Promise((resolve) => setTimeout(resolve, 25));

afterEach(() => {
  document.body.innerHTML = "";
});

function setValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("PostInterviewScreen and DraftReviewScreen", () => {
  it("completes the guided interview without posting until the person explicitly posts on review", async () => {
    const ctx = makeContext();
    const go = vi.fn();
    window.history.replaceState(null, "", "/?lang=en#/app/post");
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <I18nProvider>
          <PostInterviewScreen ctx={ctx} params={{}} route="post" go={go} />
        </I18nProvider>,
      );
      await flush();
    });

    const nameInput = container.querySelector<HTMLInputElement>("#interview-name")!;
    setValue(nameInput, "Alan Rivera");
    await act(async () => {
      container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await flush();
    });

    // Answer all 4 questions using typed custom text (outside 13-tag catalogue).
    const customAnswers = [
      "I taught high school physics for 35 years.",
      "Running lab workshops and coaching new teachers.",
      "Helped students build a solar telescope.",
      "Portland, Oregon",
    ];
    for (const text of customAnswers) {
      const answerInput = container.querySelector<HTMLInputElement>('input[name="answer"]')!;
      const answerForm = answerInput.closest("form")!;
      setValue(answerInput, text);
      await act(async () => {
        answerForm.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        await flush();
      });
    }

    expect(go).toHaveBeenCalledWith("review");
    expect(ctx.draftStore.read()).not.toBeNull();
    // Principle II: nothing is published before explicit human confirmation.
    expect(await ctx.ports.board.listProfiles()).toEqual({ ok: true, value: [] });

    // Now render DraftReviewScreen.
    go.mockClear();
    await act(async () => {
      root.render(
        <I18nProvider>
          <DraftReviewScreen ctx={ctx} params={{}} route="review" go={go} />
        </I18nProvider>,
      );
      await flush();
    });

    expect(container.textContent).toContain("Credentials are self-declared");
    expect(container.textContent).toContain("public");

    // Restricted advice check blocks posting.
    const headline = container.querySelector<HTMLInputElement>("#draft-headline")!;
    const originalHeadline = headline.value;
    setValue(headline, "Offering legal advice on lawsuits");
    await act(async () => {
      container.querySelector<HTMLFormElement>("form.board-form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await flush();
    });
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("legal advice");
    expect(await ctx.ports.board.listProfiles()).toEqual({ ok: true, value: [] });

    // Restore valid headline, add optional contact note, and post explicitly.
    setValue(headline, originalHeadline);
    const contact = container.querySelector<HTMLInputElement>("#draft-contact")!;
    setValue(contact, "Reply on this board");
    await act(async () => {
      container.querySelector<HTMLFormElement>("form.board-form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await flush();
    });

    const listed = await ctx.ports.board.listProfiles();
    expect(listed.ok && listed.value).toHaveLength(1);
    const postedId = listed.ok ? listed.value[0]!.id : "";
    expect(go).toHaveBeenCalledWith("profile", { id: postedId });

    await act(async () => root.unmount());
  });
});
