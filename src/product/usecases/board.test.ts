import { describe, expect, it } from "vitest";
import { createTranslator } from "../../../site/i18n/core.js";
import type { DraftedBoardProfile } from "../model/boardTypes";
import type { InterviewAnswer } from "../ports";
import { makeStandInAgent } from "../standins/agent";
import { makeStandInBoard } from "../standins/board";
import { memory } from "../standins/kv";
import { makeStandInVoice } from "../standins/voice";
import {
  draftBoardProfileFromInterview,
  editBoardProfile,
  hasManageToken,
  openBoardProfile,
  postReplyToProfile,
  publishBoardProfile,
  removeBoardProfile,
} from "./board";
import type { BoardContext } from "./boardContext";

function makeWorld(options: { throwOnTokenWrite?: boolean } = {}): BoardContext {
  let draft: DraftedBoardProfile | null = null;
  let seq = 0;
  let time = new Date("2026-12-07T12:00:00.000Z").getTime();
  const tokenStore = memory();
  const tokens = options.throwOnTokenWrite
    ? {
        getItem: (k: string) => tokenStore.getItem(k),
        setItem: () => {
          throw new Error("Storage disabled");
        },
        removeItem: () => {
          throw new Error("Storage disabled");
        },
      }
    : tokenStore;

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
    tokens,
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

const CATALOGUE_ANSWERS: readonly InterviewAnswer[] = [
  { questionId: "work", text: "I was a hospital pharmacist for 38 years." },
  { questionId: "responsible", text: "Staff scheduling and negotiating with suppliers." },
  { questionId: "proud", text: "I passed a hard audit after fixing our process." },
  { questionId: "where", text: "Leeds, England" },
];

describe("drafting and posting a board profile", () => {
  it("drafts matched catalogue skills into draftStore without posting to the board", async () => {
    const ctx = makeWorld();
    const res = await draftBoardProfileFromInterview(ctx, "  Ruth Adeyemi  ", CATALOGUE_ANSWERS, "en");
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.name).toBe("Ruth Adeyemi");
    expect(res.value.yearsExperience).toBe(38);
    expect(res.value.location).toBe("Leeds, England");
    expect(res.value.skills.map((s) => s.tag)).toEqual([
      "hospital-operations",
      "supplier-negotiation",
      "staff-scheduling",
      "supplier-audits",
    ]);
    expect(ctx.draftStore.read()).toEqual(res.value);
    expect(await ctx.ports.board.listProfiles()).toEqual({ ok: true, value: [] });
  });

  it("preserves non-catalogue free-text careers instead of rejecting them", async () => {
    const ctx = makeWorld();
    const customAnswers: readonly InterviewAnswer[] = [
      { questionId: "work", text: "I taught high school physics for 35 years." },
      { questionId: "responsible", text: "Designing lab courses and mentoring science teachers." },
      { questionId: "proud", text: "Helped students rebuild the school observatory." },
      { questionId: "where", text: "Portland, Oregon" },
    ];
    const res = await draftBoardProfileFromInterview(ctx, "Alan Rivera", customAnswers, "en");
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.headline).toBe("I taught high school physics for 35 years.");
    expect(res.value.yearsExperience).toBe(35);
    expect(res.value.location).toBe("Portland, Oregon");
    expect(res.value.summary).toContain("Designing lab courses and mentoring science teachers.");
    expect(res.value.summary).toContain("Helped students rebuild the school observatory.");
    expect(res.value.skills).toHaveLength(1);
    expect(res.value.skills[0]?.tag).toBe("general-experience");
  });

  it("translates suggested replies while keeping typed text verbatim, and refuses an empty name", async () => {
    const ctx = makeWorld();
    expect(await draftBoardProfileFromInterview(ctx, "   ", CATALOGUE_ANSWERS, "en")).toEqual({
      ok: false,
      error: "empty-name",
    });

    const source = "I ran procurement for a manufacturer for 34 years.";
    const res = await draftBoardProfileFromInterview(
      ctx,
      "Margaret",
      [{ questionId: "work", text: source, suggested: true }],
      "fr",
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.headline).toBe(createTranslator("fr")(source));
  });

  it("publishes explicitly, saves manageToken, clears draft, and rejects restricted advice", async () => {
    const ctx = makeWorld();
    const drafted = await draftBoardProfileFromInterview(ctx, "Ruth Adeyemi", CATALOGUE_ANSWERS, "en");
    if (!drafted.ok) throw new Error("draft failed");

    const bad = await publishBoardProfile(ctx, {
      ...drafted.value,
      summary: "Offering medical diagnoses and treatment plans.",
    });
    expect(bad).toEqual({ ok: false, error: "restricted-advice", category: "medical" });
    expect(await ctx.ports.board.listProfiles()).toEqual({ ok: true, value: [] });
    expect(ctx.draftStore.read()).not.toBeNull();

    const published = await publishBoardProfile(ctx, {
      ...drafted.value,
      contactNote: "Leave a message on this board",
    });
    expect(published.ok).toBe(true);
    if (!published.ok) return;
    expect(ctx.draftStore.read()).toBeNull();
    expect(hasManageToken(ctx, published.value.id)).toBe(true);
    const listed = await ctx.ports.board.listProfiles();
    expect(listed.ok && listed.value.map((p) => p.id)).toEqual([published.value.id]);
  });

  it("tolerates blocked token storage when publishing to a connected board", async () => {
    const ctx = makeWorld({ throwOnTokenWrite: true });
    const drafted = await draftBoardProfileFromInterview(ctx, "Ruth Adeyemi", CATALOGUE_ANSWERS, "en");
    if (!drafted.ok) throw new Error("draft failed");
    const published = await publishBoardProfile(ctx, drafted.value);
    expect(published.ok).toBe(true);
    if (!published.ok) return;
    expect(hasManageToken(ctx, published.value.id)).toBe(false);
  });
});

describe("replies and same-browser profile management", () => {
  it("posts chronological public replies and refuses restricted advice", async () => {
    const ctx = makeWorld();
    const drafted = await draftBoardProfileFromInterview(ctx, "Margaret", CATALOGUE_ANSWERS, "en");
    if (!drafted.ok) throw new Error("draft failed");
    const published = await publishBoardProfile(ctx, drafted.value);
    if (!published.ok) throw new Error("publish failed");

    const bad = await postReplyToProfile(ctx, published.value.id, {
      authorName: "Sam",
      message: "Please recommend which stocks to buy for retirement savings.",
    });
    expect(bad).toEqual({ ok: false, error: "restricted-advice", category: "financial" });

    const good = await postReplyToProfile(ctx, published.value.id, {
      authorName: "Dev Patel",
      message: "Did you write tooling terms into the first purchase order?",
    });
    expect(good.ok).toBe(true);

    const thread = await openBoardProfile(ctx, published.value.id);
    expect(thread.ok && thread.value?.replies.map((r) => r.authorName)).toEqual(["Dev Patel"]);
  });

  it("edits and removes a profile only when this browser holds the manageToken", async () => {
    const ctx = makeWorld();
    const drafted = await draftBoardProfileFromInterview(ctx, "Ruth", CATALOGUE_ANSWERS, "en");
    if (!drafted.ok) throw new Error("draft failed");
    const published = await publishBoardProfile(ctx, drafted.value);
    if (!published.ok) throw new Error("publish failed");

    const edited = await editBoardProfile(ctx, published.value.id, {
      ...drafted.value,
      headline: "Retired pharmacy director",
    });
    expect(edited.ok && edited.value.headline).toBe("Retired pharmacy director");

    // Different browser without the token.
    const otherBrowser: BoardContext = { ...ctx, tokens: memory() };
    expect(hasManageToken(otherBrowser, published.value.id)).toBe(false);
    expect(await editBoardProfile(otherBrowser, published.value.id, drafted.value)).toEqual({
      ok: false,
      error: "unauthorized",
    });
    expect(await removeBoardProfile(otherBrowser, published.value.id)).toEqual({
      ok: false,
      error: "unauthorized",
    });

    // Original browser removes it.
    expect(await removeBoardProfile(ctx, published.value.id)).toEqual({ ok: true, value: null });
    expect(hasManageToken(ctx, published.value.id)).toBe(false);
    expect(await openBoardProfile(ctx, published.value.id)).toEqual({ ok: true, value: null });
  });
});
