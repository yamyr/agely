import { describe, expect, it } from "vitest";
import type { Account, Brief, Proposal } from "../../model/types";
import type { StorePort } from "../index";

const account = (id: string, email = `${id}@example.com`): Account => ({ id, email, name: "", roles: ["expert"], activeRole: "expert", createdAt: "2026-11-14T00:00:00.000Z" });
const brief = (id: string, buyerId: string, state: Brief["state"] = "draft"): Brief => ({ id, buyerId, problem: "p", skillTag: "sales", units: 2, budget: { min: 50, max: 100 }, state, createdAt: "2026-11-14T00:00:00.000Z" });

/**
 * Behaviour every StorePort adapter must show. `make` returns a fresh, empty store; `reopen`
 * returns a second adapter over the same underlying storage as the last `make`.
 */
export function storeContract(name: string, make: () => StorePort, reopen: () => StorePort): void {
  describe(`StorePort contract: ${name}`, () => {
    it("returns null for something that was never stored", async () => {
      expect(await make().get("account", "nobody")).toBeNull();
    });

    it("returns what was put, and replaces on a second put with the same id", async () => {
      const store = make();
      await store.put("account", account("a1"));
      expect(await store.get("account", "a1")).toEqual(account("a1"));
      await store.put("account", { ...account("a1"), name: "Ruth" });
      expect((await store.get("account", "a1"))?.name).toBe("Ruth");
      expect(await store.list("account")).toHaveLength(1);
    });

    it("keeps kinds apart", async () => {
      const store = make();
      await store.put("account", account("x"));
      expect(await store.get("brief", "x")).toBeNull();
      expect(await store.list("brief")).toEqual([]);
    });

    it("lists only entities whose named fields are equal", async () => {
      const store = make();
      await store.put("brief", brief("b1", "sam"));
      await store.put("brief", brief("b2", "sam", "confirmed"));
      await store.put("brief", brief("b3", "ana"));
      expect((await store.list("brief", { buyerId: "sam" })).map((b) => b.id).sort()).toEqual(["b1", "b2"]);
      expect((await store.list("brief", { buyerId: "sam", state: "confirmed" })).map((b) => b.id)).toEqual(["b2"]);
      expect(await store.list("brief", { buyerId: "nobody" })).toEqual([]);
    });

    it("hands out copies, so changing a result does not change what is stored", async () => {
      const store = make();
      await store.put("account", account("a1"));
      const got = (await store.get("account", "a1")) as { name: string };
      got.name = "changed";
      const listed = (await store.list("account"))[0] as { name: string };
      listed.name = "changed";
      expect((await store.get("account", "a1"))?.name).toBe("");
    });

    it("removes, and removing something absent is not an error", async () => {
      const store = make();
      await store.put("account", account("a1"));
      await store.remove("account", "a1");
      await store.remove("account", "a1");
      expect(await store.get("account", "a1")).toBeNull();
    });

    const offer: Proposal = {
      id: "p", briefId: "b", buyerId: "sam", expertId: "ruth", units: 2,
      pricePerUnit: 75, startsAt: "2099-11-15T12:00:00Z", state: "waiting",
    };

    it("aborts the entire batch if another device decides a proposal before commit", async () => {
      const store = make();
      await store.put("proposal", offer);
      const other = reopen();
      await expect(store.transaction(async (tx) => {
        await tx.put("account", account("before"));
        await tx.transaction((nested) => nested.decideProposal(offer, "accepted"));
        expect(await tx.get("proposal", offer.id)).toEqual({ ...offer, state: "accepted" });
        await other.transaction((writer) => writer.decideProposal(offer, "withdrawn"));
        await tx.put("account", account("after"));
      })).rejects.toThrow("not-waiting");
      expect(await other.get("proposal", offer.id)).toEqual({ ...offer, state: "withdrawn" });
      expect(await other.list("account")).toEqual([]);
    });

    it.each([
      { late: "accepted", winner: "withdrawn" },
      { late: "withdrawn", winner: "accepted" },
      { late: "waiting", winner: "declined" },
      { late: "accepted", winner: "accepted" },
      { late: "remove", winner: "unavailable" },
    ] as const)("rolls back a legacy $late write after another device saved $winner", async ({ late, winner }) => {
      const store = make();
      await store.put("proposal", offer);
      const other = reopen();
      await expect(store.transaction(async (tx) => {
        await tx.put("account", account("before"));
        // Older clients stage ordinary writes. Even repeating the winning state
        // must fail because the rest of this batch belongs to a different attempt.
        if (late === "remove") await tx.remove("proposal", offer.id);
        else await tx.put("proposal", { ...offer, state: late });
        await other.transaction((writer) => writer.decideProposal(offer, winner));
        await tx.put("account", account("after"));
      })).rejects.toThrow("not-waiting");
      expect(await other.get("proposal", offer.id)).toEqual({ ...offer, state: winner });
      expect(await other.list("account")).toEqual([]);
    });

    it("still accepts an ordinary first decision and removes only the waiting offer", async () => {
      const store = make();
      await store.put("proposal", offer);
      await store.put("proposal", { ...offer, id: "other" });
      const accepted = { ...offer, state: "accepted" as const };
      await store.put("proposal", accepted);
      await store.remove("proposal", "other");
      expect(await reopen().list("proposal")).toEqual([accepted]);
    });

    it.each(["deleted", "repriced"] as const)("never confirms a %s proposal", async (change) => {
      const store = make();
      await store.put("proposal", offer);
      const other = reopen();
      await expect(store.transaction(async (tx) => {
        await tx.decideProposal(offer, "accepted");
        if (change === "deleted") await other.remove("proposal", offer.id);
        else await other.put("proposal", { ...offer, pricePerUnit: 80 });
      })).rejects.toThrow("not-waiting");
      expect(await store.get("proposal", offer.id)).toEqual(change === "deleted" ? null : { ...offer, pricePerUnit: 80 });
    });

    it("keeps every write of a transaction that completes", async () => {
      const store = make();
      const result = await store.transaction(async (tx) => {
        await tx.put("account", account("a1"));
        await tx.put("brief", brief("b1", "a1"));
        return "done";
      });
      expect(result).toBe("done");
      expect(await store.get("account", "a1")).not.toBeNull();
      expect(await store.get("brief", "b1")).not.toBeNull();
    });

    it("leaves the store as it was when a transaction fails part-way", async () => {
      const store = make();
      await store.put("account", account("kept"));
      await expect(
        store.transaction(async (tx) => {
          await tx.put("account", account("lost"));
          await tx.remove("account", "kept");
          throw new Error("boom");
        }),
      ).rejects.toThrow("boom");
      expect(await store.get("account", "lost")).toBeNull();
      expect(await store.get("account", "kept")).not.toBeNull();
    });

    it.each([false, true])("keeps completed nested work private and preserves independent writes (rollback: %s)", async (rollback) => {
      const store = make();
      await store.put("account", account("original"));
      const observer = reopen();
      let during: Account[] = [];
      const work = store.transaction(async (tx) => {
        await tx.transaction(async (inner) => {
          await inner.remove("account", "original");
          await inner.put("account", account("first"));
        });
        expect(await tx.list("account")).toEqual([account("first")]);
        during = await observer.list("account");
        await observer.put("account", account("independent"));
        if (rollback) throw new Error("abort outer");
        await tx.put("account", account("last"));
      });
      if (rollback) await expect(work).rejects.toThrow("abort outer");
      else await work;
      const after = (await observer.list("account")).map((row) => row.id).sort();
      expect({ during, after }).toEqual({
        during: [account("original")],
        after: rollback ? ["independent", "original"] : ["first", "independent", "last"],
      });
    });

    it("discards only the failed nested writes when the outer transaction catches the error", async () => {
      const store = make();
      await store.transaction(async (tx) => {
        await tx.put("account", account("before"));
        await expect(tx.transaction(async (inner) => {
          await inner.remove("account", "before");
          await inner.put("account", account("discard"));
          throw new Error("abort nested");
        })).rejects.toThrow("abort nested");
        expect(await tx.list("account")).toEqual([account("before")]);
        await tx.put("account", account("after"));
      });
      expect((await reopen().list("account")).map((row) => row.id).sort()).toEqual(["after", "before"]);
    });

    it("merges nested writes in order and returns filtered copies at both levels", async () => {
      const store = make();
      await store.put("brief", brief("old", "sam", "confirmed"));
      const filter = { buyerId: "sam", state: "confirmed" } as const;
      const first = brief("first", "sam", "confirmed");
      const second = brief("second", "sam", "confirmed");
      await store.transaction(async (tx) => {
        await tx.put("brief", brief("first", "sam"));
        await tx.transaction(async (inner) => {
          expect(await inner.get("brief", "first")).toEqual(brief("first", "sam"));
          await inner.remove("brief", "old");
          const input = { ...first, budget: { ...first.budget } };
          await inner.put("brief", input);
          input.budget.min = 1;
          await inner.put("brief", brief("other", "ana", "confirmed"));
          await inner.put("brief", second);
          await inner.put("brief", brief("draft", "sam"));
          const got = await inner.get("brief", "first");
          expect(got).toEqual(first);
          Object.assign(got!.budget, { min: 2 });
          const listed = await inner.list("brief", filter);
          expect(listed).toEqual([first, second]);
          Object.assign(listed[0].budget, { min: 3 });
        });
        expect(await tx.get("brief", "old")).toBeNull();
        expect(await tx.list("brief", filter)).toEqual([first, second]);
        await tx.remove("brief", "second");
      });
      expect(await reopen().list("brief", filter)).toEqual([first]);
    });

    it("is read by a new adapter over the same storage", async () => {
      await make().put("account", account("a1"));
      expect(await reopen().get("account", "a1")).toEqual(account("a1"));
    });

    it("says whether it is a stand-in", () => {
      const { status } = make();
      expect(status.service).toBe("storage");
      expect(status.label.length).toBeGreaterThan(10);
    });
  });
}
