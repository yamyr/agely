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
import { saveManageToken } from "../usecases/board";
import type { BoardContext } from "../usecases/boardContext";
import { EditProfileScreen } from "./EditProfileScreen";
import { ProfileThreadScreen } from "./ProfileThreadScreen";

function makeContext(): BoardContext {
  let draft: DraftedBoardProfile | null = null;
  let seq = 0;
  let time = new Date("2026-12-07T12:00:00.000Z").getTime();
  return {
    ports: {
      board: makeStandInBoard({
        kv: memory(),
        now: () => new Date((time += 1000)),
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
    now: () => new Date(time),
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

describe("ProfileThreadScreen and EditProfileScreen", () => {
  it("shows profile details, lets visitors post public replies, and hides edit/remove from other browsers", async () => {
    const ctx = makeContext();
    const created = await ctx.ports.board.createProfile({
      name: "Margaret Okafor",
      headline: "34 years in manufacturing procurement",
      summary: "Happy to share lessons on tooling ownership.",
      yearsExperience: 34,
      location: "Columbus, Ohio",
      skills: [{ id: "s1", tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "Minimum orders.", source: { kind: "interview", turn: 1 } }],
      contactNote: "Ask questions below",
    });
    if (!created.ok) throw new Error("seed failed");
    const id = created.value.profile.id;

    window.history.replaceState(null, "", `/?lang=en#/app/profile/${id}`);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    // Without manageToken: no edit or remove buttons shown.
    await act(async () => {
      root.render(
        <I18nProvider>
          <ProfileThreadScreen ctx={ctx} params={{ id }} route="profile" go={() => {}} />
        </I18nProvider>,
      );
      await flush();
    });

    expect(container.textContent).toContain("Margaret Okafor");
    expect(container.textContent).toContain("Ask questions below");
    expect(container.textContent).not.toContain("Edit my profile");
    expect(container.textContent).not.toContain("Remove my profile");

    // Visitor posts a reply.
    setValue(container.querySelector<HTMLInputElement>("#reply-author")!, "Dev Patel");
    setValue(container.querySelector<HTMLTextAreaElement>("#reply-message")!, "How do you ask about mould ownership?");
    await act(async () => {
      container.querySelector<HTMLFormElement>("form.board-form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await flush();
    });
    expect(container.textContent).toContain("Dev Patel");
    expect(container.textContent).toContain("How do you ask about mould ownership?");

    await act(async () => root.unmount());
  });

  it("allows the posting browser (holding manageToken) to edit and confirm-remove its profile", async () => {
    const ctx = makeContext();
    const created = await ctx.ports.board.createProfile({
      name: "Ruth Adeyemi",
      headline: "Hospital pharmacist for 38 years",
      summary: "Staff scheduling and audits.",
      yearsExperience: 38,
      location: "Leeds, England",
      skills: [{ id: "s1", tag: "hospital-operations", label: "Hospital and clinic operations", description: "Running clinics.", source: { kind: "interview", turn: 1 } }],
      contactNote: "",
    });
    if (!created.ok) throw new Error("seed failed");
    const id = created.value.profile.id;
    saveManageToken(ctx, id, created.value.manageToken);

    const go = vi.fn();
    window.history.replaceState(null, "", `/?lang=en#/app/edit/${id}`);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <I18nProvider>
          <EditProfileScreen ctx={ctx} params={{ id }} route="edit" go={go} />
        </I18nProvider>,
      );
      await flush();
    });

    setValue(container.querySelector<HTMLInputElement>("#edit-headline")!, "Retired chief hospital pharmacist");
    await act(async () => {
      container.querySelector<HTMLFormElement>("form.board-form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await flush();
    });
    expect(go).toHaveBeenCalledWith("profile", { id });

    // Now test two-step remove on ProfileThreadScreen.
    go.mockClear();
    await act(async () => {
      root.render(
        <I18nProvider>
          <ProfileThreadScreen ctx={ctx} params={{ id }} route="profile" go={go} />
        </I18nProvider>,
      );
      await flush();
    });
    expect(container.textContent).toContain("Retired chief hospital pharmacist");
    const removeBtn = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Remove my profile"))!;
    expect(removeBtn).toBeDefined();
    await act(async () => {
      removeBtn.click();
      await flush();
    });
    const confirmBtn = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Yes, remove this profile"))!;
    expect(confirmBtn).toBeDefined();
    await act(async () => {
      confirmBtn.click();
      await flush();
    });
    expect(go).toHaveBeenCalledWith("board");
    expect(await ctx.ports.board.getProfile(id)).toEqual({ ok: true, value: null });

    await act(async () => root.unmount());
  });
});
