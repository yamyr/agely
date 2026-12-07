import { describe, expect, it } from "vitest";
import type { CreateBoardProfileInput } from "../../model/boardTypes";
import type { BoardPort } from "../index";

const profileInput = (overrides: Partial<CreateBoardProfileInput> = {}): CreateBoardProfileInput => ({
  name: "Margaret Okafor",
  headline: "34 years in manufacturing procurement",
  summary: "Reviewed contract manufacturing terms and tooling ownership.",
  yearsExperience: 34,
  location: "Columbus, Ohio",
  skills: [
    {
      id: "s1",
      tag: "contract-manufacturing",
      label: "Contract manufacturing terms",
      description: "Minimum orders and tooling ownership.",
      source: { kind: "interview", turn: 1 },
    },
  ],
  contactNote: "Leave a message below",
  ...overrides,
});

/**
 * Shared behaviour contract for every BoardPort implementation (browser stand-in and Cloudflare D1).
 */
export function boardContract(
  name: string,
  setup: () => { readonly board: BoardPort; readonly reopen: () => BoardPort; readonly advance?: (ms: number) => void },
): void {
  describe(`BoardPort contract: ${name}`, () => {
    it("starts empty and returns null for unknown profiles", async () => {
      const { board } = setup();
      expect(await board.listProfiles()).toEqual({ ok: true, value: [] });
      expect(await board.getProfile("missing")).toEqual({ ok: true, value: null });
    });

    it("creates, lists newest first, filters by tag/search, and persists across reopen", async () => {
      const { board, reopen, advance } = setup();
      const first = await board.createProfile(profileInput({ name: "Margaret Okafor" }));
      expect(first.ok).toBe(true);
      if (!first.ok) return;
      expect(first.value.manageToken.length).toBeGreaterThanOrEqual(16);
      expect(first.value.profile.selfDeclared).toBe(true);
      expect(first.value.profile.replyCount).toBe(0);

      advance?.(1000);
      const second = await board.createProfile(
        profileInput({
          name: "Harold Brooks",
          headline: "30 years running hospital operations",
          summary: "Ward scheduling and vendor contracts.",
          location: "Cleveland, Ohio",
          skills: [
            { id: "s2", tag: "hospital-operations", label: "Hospital and clinic operations", description: "Ward management.", source: { kind: "interview", turn: 1 } },
          ],
        }),
      );
      expect(second.ok).toBe(true);
      if (!second.ok) return;

      const again = reopen();
      const listed = await again.listProfiles();
      expect(listed.ok).toBe(true);
      if (!listed.ok) return;
      expect(listed.value.map((p) => p.id)).toEqual([second.value.profile.id, first.value.profile.id]);
      // Management token hash is never leaked in public reads.
      for (const item of listed.value) {
        expect("manageToken" in item).toBe(false);
        expect("manageTokenHash" in item).toBe(false);
      }

      const byTag = await again.listProfiles({ tag: "contract-manufacturing" });
      expect(byTag.ok && byTag.value.map((p) => p.name)).toEqual(["Margaret Okafor"]);

      const bySearch = await again.listProfiles({ search: "cleveland" });
      expect(bySearch.ok && bySearch.value.map((p) => p.name)).toEqual(["Harold Brooks"]);
    });

    it("returns defensive copies on read", async () => {
      const { board } = setup();
      const created = await board.createProfile(profileInput());
      if (!created.ok) throw new Error("failed");
      const got = await board.getProfile(created.value.profile.id);
      if (!got.ok || got.value === null) throw new Error("missing");
      (got.value.profile as { name: string }).name = "Mutated";
      const reread = await board.getProfile(created.value.profile.id);
      expect(reread.ok && reread.value?.profile.name).toBe("Margaret Okafor");
    });

    it("adds replies in chronological order and increments replyCount", async () => {
      const { board, reopen, advance } = setup();
      const created = await board.createProfile(profileInput());
      if (!created.ok) throw new Error("failed");
      const id = created.value.profile.id;

      const r1 = await board.addReply(id, { authorName: "Dev Patel", message: "Who owns the moulds in a standard first order?" });
      expect(r1.ok).toBe(true);
      advance?.(1000);
      const r2 = await board.addReply(id, { authorName: "Margaret Okafor", message: "Make sure tooling transfers to you if you leave." });
      expect(r2.ok).toBe(true);

      const thread = await reopen().getProfile(id);
      expect(thread.ok).toBe(true);
      if (!thread.ok || thread.value === null) return;
      expect(thread.value.profile.replyCount).toBe(2);
      expect(thread.value.replies.map((r) => r.authorName)).toEqual(["Dev Patel", "Margaret Okafor"]);

      const listed = await reopen().listProfiles();
      expect(listed.ok && listed.value[0]?.replyCount).toBe(2);
    });

    it("refuses replies to missing profiles or with restricted advice", async () => {
      const { board } = setup();
      expect(await board.addReply("nope", { authorName: "Dev", message: "Hello" })).toEqual({ ok: false, error: "not-found" });

      const created = await board.createProfile(profileInput());
      if (!created.ok) throw new Error("failed");
      expect(
        await board.addReply(created.value.profile.id, { authorName: "Dev", message: "Please give legal advice about suing my vendor." }),
      ).toEqual({ ok: false, error: "restricted-advice", category: "legal" });
      expect(await board.createProfile(profileInput({ summary: "Ask me for investment advice on which stocks to buy." }))).toEqual({
        ok: false,
        error: "restricted-advice",
        category: "financial",
      });
    });

    it("requires matching manageToken to update or delete, and cascades replies on delete", async () => {
      const { board, reopen, advance } = setup();
      const created = await board.createProfile(profileInput());
      if (!created.ok) throw new Error("failed");
      const { profile, manageToken } = created.value;
      await board.addReply(profile.id, { authorName: "Dev", message: "Thanks!" });

      expect(await board.updateProfile(profile.id, profileInput({ headline: "Updated" }), "wrong-token")).toEqual({
        ok: false,
        error: "unauthorized",
      });
      expect(await board.deleteProfile(profile.id, "wrong-token")).toEqual({ ok: false, error: "unauthorized" });
      expect(await board.updateProfile("missing", profileInput(), manageToken)).toEqual({ ok: false, error: "not-found" });
      expect(await board.deleteProfile("missing", manageToken)).toEqual({ ok: false, error: "not-found" });

      advance?.(1000);
      const updated = await board.updateProfile(profile.id, profileInput({ headline: "Updated manufacturing director" }), manageToken);
      expect(updated.ok && updated.value.headline).toBe("Updated manufacturing director");

      const deleted = await board.deleteProfile(profile.id, manageToken);
      expect(deleted).toEqual({ ok: true, value: null });
      expect(await reopen().getProfile(profile.id)).toEqual({ ok: true, value: null });
      expect(await reopen().listProfiles()).toEqual({ ok: true, value: [] });
    });

    it("exposes honest board service status", () => {
      const { board } = setup();
      expect(board.status.service).toBe("board");
      expect(board.status.label.length).toBeGreaterThan(10);
    });
  });
}
