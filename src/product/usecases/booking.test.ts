import { describe, expect, it, vi } from "vitest";
import { makeStandInPayments, PAYMENTS_KEY } from "../standins/payments";
import { makeStandInStore } from "../standins/store";
import { chooseRole, signOut } from "./account";
import { acceptProposal, declineProposal, myProposals, mySession, mySessions, sendProposal, withdrawProposal } from "./booking";
import { confirmBrief, draftBriefFromConversation } from "./brief";
import { runMatch, selectMatchExpert } from "./match";
import { cancelSession, markSessionHeld } from "./session";
import { type TestWorld, testWorld } from "./testing";

const HOUR = 60;
const at = (world: TestWorld, minutesFromNow: number): string => new Date(world.ctx.now().getTime() + minutesFromNow * 60_000).toISOString();

/** Ruth: a real, signed-up expert with a published profile at $60–$90. Leaves nobody signed in. */
async function ruth(world: TestWorld, email = "ruth@example.com"): Promise<string> {
  const id = await world.signInAs(email);
  await chooseRole(world.ctx, "expert");
  await world.ctx.ports.store.put("account", { id, email, name: "Ruth Adeyemi", roles: ["expert"], activeRole: "expert", createdAt: world.ctx.now().toISOString() });
  await world.ctx.ports.store.put("profile", { id, headline: "h", location: "", yearsExperience: 34, skills: [{ id: "s1", tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "", source: { kind: "interview", turn: 1 } }], exampleProblems: [], priceRange: { min: 60, max: 90 }, priceConfirmed: true, state: "published", selfDeclared: true });
  await signOut(world.ctx);
  return id;
}

/** Sam: a buyer with a confirmed brief ($50–$100, 30 minutes) matched with Ruth. Leaves Sam signed in. */
async function samMatched(world: TestWorld, email = "sam@example.com"): Promise<string> {
  await world.signInAs(email);
  await chooseRole(world.ctx, "buyer");
  const drafted = await draftBriefFromConversation(world.ctx, [
    { questionId: "problem", text: "I'm about to sign with a contract manufacturer." },
    { questionId: "length", text: "30 minutes" },
    { questionId: "budget", text: "$50 to $100" },
  ]);
  if (!drafted.ok) throw new Error(drafted.error);
  await confirmBrief(world.ctx, drafted.value.id);
  await runMatch(world.ctx, drafted.value.id);
  return drafted.value.id;
}

async function proposed(world: TestWorld, start = 24 * HOUR): Promise<{ ruthId: string; briefId: string; proposalId: string }> {
  const ruthId = await ruth(world);
  const briefId = await samMatched(world);
  const sent = await sendProposal(world.ctx, briefId, { units: 2, pricePerUnit: 75, startsAt: at(world, start), buyerName: "Sam Ortiz" });
  if (!sent.ok) throw new Error(sent.error);
  return { ruthId, briefId, proposalId: sent.value.id };
}

const asRuth = async (world: TestWorld): Promise<void> => {
  await signOut(world.ctx);
  await world.signInAs("ruth@example.com");
};
const asSam = async (world: TestWorld): Promise<void> => {
  await signOut(world.ctx);
  await world.signInAs("sam@example.com");
};
const heldPayments = (world: TestWorld): number => Object.keys(JSON.parse((world.kv.getItem(PAYMENTS_KEY) ?? "{}") as string) as object).length;

// This price fits in cents for one unit, but two units exceed the safe integer limit.
const largeRate = 50_000_000_000_000;
async function allowLargeRate(world: TestWorld, ruthId: string, briefId: string) {
  const { store } = world.ctx.ports;
  const profile = await store.get("profile", ruthId);
  const brief = await store.get("brief", briefId);
  if (!profile || !brief) throw new Error("missing match");
  const range = { min: 60, max: largeRate };
  await store.put("profile", { ...profile, priceRange: range });
  await store.put("brief", { ...brief, budget: range });
}

describe("proposing a session", () => {
  it("creates a waiting proposal and books or charges nothing", async () => {
    const world = testWorld();
    const { ruthId, briefId, proposalId } = await proposed(world);
    expect(await world.ctx.ports.store.get("proposal", proposalId)).toMatchObject({ briefId, expertId: ruthId, units: 2, pricePerUnit: 75, state: "waiting" });
    expect(await world.ctx.ports.store.list("session")).toEqual([]);
    expect(heldPayments(world)).toBe(0);
    expect((await world.ctx.ports.store.list("account")).find((a) => a.email === "sam@example.com")?.name).toBe("Sam Ortiz");
  });

  it("refuses a price outside the shared range, a bad length, a past time and a missing name", async () => {
    const world = testWorld();
    await ruth(world);
    const briefId = await samMatched(world);
    const good = { units: 2, pricePerUnit: 75, startsAt: at(world, 24 * HOUR), buyerName: "Sam" };
    expect(await sendProposal(world.ctx, briefId, { ...good, pricePerUnit: 95 })).toEqual({ ok: false, error: "price-outside-range" });
    expect(await sendProposal(world.ctx, briefId, { ...good, pricePerUnit: 59 })).toEqual({ ok: false, error: "price-outside-range" });
    expect(await sendProposal(world.ctx, briefId, { ...good, pricePerUnit: 75.5 })).toEqual({ ok: false, error: "price-outside-range" });
    expect(await sendProposal(world.ctx, briefId, { ...good, units: 0 })).toEqual({ ok: false, error: "invalid-length" });
    expect(await sendProposal(world.ctx, briefId, { ...good, units: 9 })).toEqual({ ok: false, error: "invalid-length" });
    expect(await sendProposal(world.ctx, briefId, { ...good, startsAt: at(world, -5) })).toEqual({ ok: false, error: "time-in-past" });
    expect(await sendProposal(world.ctx, briefId, { ...good, startsAt: "not a date" })).toEqual({ ok: false, error: "time-in-past" });
    expect(await sendProposal(world.ctx, briefId, { ...good, buyerName: "  " })).toEqual({ ok: false, error: "empty-name" });
    expect(await world.ctx.ports.store.list("proposal")).toEqual([]);
  });

  it("validates both session times before saving a proposal or changing the buyer's name", async () => {
    const world = testWorld();
    await ruth(world);
    const briefId = await samMatched(world);
    const put = vi.spyOn(world.ctx.ports.store, "put");
    const input = { units: 2, pricePerUnit: 75, buyerName: "Sam" };
    for (const startsAt of ["2027-02-30T10:00:00Z", "+275760-09-13T00:00:00.000Z"]) {
      expect(await sendProposal(world.ctx, briefId, { ...input, startsAt })).toEqual({ ok: false, error: "time-in-past" });
    }
    expect(put).not.toHaveBeenCalled();
    const sent = await sendProposal(world.ctx, briefId, { ...input, startsAt: "2028-03-01T00:15:00+08:00" });
    expect(sent).toMatchObject({ ok: true, value: { startsAt: "2028-02-29T16:15:00.000Z" } });
  });

  it("checks the cent total before saving the buyer name or proposal", async () => {
    const world = testWorld();
    const ruthId = await ruth(world);
    const briefId = await samMatched(world);
    await allowLargeRate(world, ruthId, briefId);
    const put = vi.spyOn(world.ctx.ports.store, "put");
    const input = { units: 2, pricePerUnit: largeRate, startsAt: at(world, 24 * HOUR), buyerName: "Sam" };
    expect(await sendProposal(world.ctx, briefId, input)).toEqual({ ok: false, error: "price-outside-range" });
    expect(put).not.toHaveBeenCalled();
    expect(await sendProposal(world.ctx, briefId, { ...input, units: 1 })).toMatchObject({ ok: true });
  });

  it("needs a match that still holds", async () => {
    const world = testWorld();
    const ruthId = await ruth(world);
    const briefId = await samMatched(world);
    const good = { units: 2, pricePerUnit: 75, startsAt: at(world, 24 * HOUR), buyerName: "Sam" };
    const profile = await world.ctx.ports.store.get("profile", ruthId);
    if (profile === null) throw new Error("no profile");
    await world.ctx.ports.store.put("profile", { ...profile, state: "draft" });
    expect(await sendProposal(world.ctx, briefId, good)).toEqual({ ok: false, error: "stale-match" });
    await world.ctx.ports.store.put("profile", profile);
    await world.ctx.ports.store.remove("match", briefId);
    expect(await sendProposal(world.ctx, briefId, good)).toEqual({ ok: false, error: "no-match" });
  });

  it("treats an invalid saved expert range as a stale match even if the proposed price fits", async () => {
    const world = testWorld();
    const ruthId = await ruth(world);
    const briefId = await samMatched(world);
    const { store } = world.ctx.ports;
    const profile = await store.get("profile", ruthId);
    if (!profile) throw new Error("missing profile");
    await store.put("profile", { ...profile, priceRange: { min: 0, max: 90 } });
    const input = { units: 2, pricePerUnit: 75, startsAt: at(world, 24 * HOUR), buyerName: "Sam" };
    expect(await sendProposal(world.ctx, briefId, input)).toEqual({ ok: false, error: "stale-match" });
    expect(await store.list("proposal")).toEqual([]);
    expect(heldPayments(world)).toBe(0);
  });

  it("allows one open proposal per brief, and a new one after a decline or withdrawal", async () => {
    const world = testWorld();
    const { briefId, proposalId } = await proposed(world);
    const again = { units: 2, pricePerUnit: 80, startsAt: at(world, 48 * HOUR), buyerName: "Sam Ortiz" };
    expect(await sendProposal(world.ctx, briefId, again)).toEqual({ ok: false, error: "already-proposed" });
    expect(await withdrawProposal(world.ctx, proposalId)).toMatchObject({ ok: true, value: { state: "withdrawn" } });
    expect(await withdrawProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "not-waiting" });
    expect((await sendProposal(world.ctx, briefId, again)).ok).toBe(true);
  });
});

describe("answering a proposal", () => {
  it("rejects a damaged saved budget before preparing a room or holding payment", async () => {
    const world = testWorld();
    const { briefId, proposalId } = await proposed(world);
    const { store, meetings, payments } = world.ctx.ports;
    const brief = await store.get("brief", briefId);
    if (!brief) throw new Error("missing brief");
    await store.put("brief", { ...brief, budget: { min: 50, max: 100.5 } });
    await asRuth(world);
    const createLink = vi.spyOn(meetings, "createLink");
    const hold = vi.spyOn(payments, "hold");
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "price-outside-range" });
    expect(createLink).not.toHaveBeenCalled();
    expect(hold).not.toHaveBeenCalled();
    expect(await store.list("session")).toEqual([]);
    expect(await store.get("proposal", proposalId)).toMatchObject({ state: "waiting" });
  });

  it.each(["not-a-date", "2027-02-30T10:00:00Z", "+275760-09-13T00:00:00.000Z"])(
    "keeps a bad saved time (%s) recoverable without placing a hold",
    async (startsAt) => {
      const world = testWorld();
      const { proposalId } = await proposed(world);
      const { store, payments, meetings } = world.ctx.ports;
      const saved = await store.get("proposal", proposalId);
      if (!saved) throw new Error("missing proposal");
      await store.put("proposal", { ...saved, startsAt });
      await asRuth(world);
      const hold = vi.spyOn(payments, "hold");
      const createLink = vi.spyOn(meetings, "createLink");
      expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "time-in-past" });
      expect(hold).not.toHaveBeenCalled();
      expect(createLink).not.toHaveBeenCalled();
      expect(await store.list("session")).toEqual([]);
      expect(await myProposals(world.ctx)).toMatchObject({ ok: true, value: [{ startMs: null, proposal: { state: "waiting" } }] });
      expect(await declineProposal(world.ctx, proposalId)).toMatchObject({ ok: true });
    },
  );

  it("keeps impossible and adjacent proposals separate from the accepted interval", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    const { store } = world.ctx.ports;
    const saved = await store.get("proposal", proposalId);
    if (!saved) throw new Error("missing proposal");
    // February 30 would roll forward to March 2 if parsed without checking the calendar.
    await store.put("proposal", { ...saved, startsAt: "2027-03-02T11:00:00+01:00" });
    await store.put("proposal", { ...saved, id: "invalid", startsAt: "2027-02-30T10:00:00Z" });
    await store.put("proposal", { ...saved, id: "adjacent", startsAt: "2027-03-02T10:30:00Z" });
    await asRuth(world);
    expect(await acceptProposal(world.ctx, proposalId)).toMatchObject({
      ok: true, value: { session: { startsAt: "2027-03-02T10:00:00.000Z", endsAt: "2027-03-02T10:30:00.000Z" } },
    });
    expect(await store.get("proposal", "invalid")).toMatchObject({ state: "waiting" });
    expect(await store.get("proposal", "adjacent")).toMatchObject({ state: "waiting" });
  });

  it.each([
    { units: 2, pricePerUnit: largeRate },
    { units: 2, pricePerUnit: 75.5 },
    { units: 9, pricePerUnit: 75 },
  ])("refuses a stored proposal with invalid terms ($units × $pricePerUnit) before a hold", async (terms) => {
    const world = testWorld();
    const { ruthId, briefId, proposalId } = await proposed(world);
    await allowLargeRate(world, ruthId, briefId);
    const { store, payments } = world.ctx.ports;
    const original = await store.get("proposal", proposalId);
    if (!original) throw new Error("missing proposal");
    await store.put("proposal", { ...original, ...terms });
    await asRuth(world);
    const hold = vi.spyOn(payments, "hold");
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "price-outside-range" });
    expect(hold).not.toHaveBeenCalled();
    expect(await store.list("session")).toEqual([]);
    expect(await myProposals(world.ctx)).toMatchObject({ ok: true, value: [{ proposal: { id: proposalId }, totalCents: null }] });
    expect(await declineProposal(world.ctx, proposalId)).toMatchObject({ ok: true });
  });

  it.each([
    ["missing room", "null"],
    ["empty response", "{}"],
    ["blank address", '{"url":" ","provider":"Fixture","standIn":true}'],
    ["blank provider", '{"url":"https://meet.agely.example/room","provider":" ","standIn":true}'],
    ["non-HTTPS link", '{"url":"http://meet.agely.example/room","provider":"Fixture","standIn":true}'],
    ["invalid address", '{"url":"https://","provider":"Fixture","standIn":true}'],
    ["wrong service", '{"url":"https://meet.agely.example/room","provider":"Fixture","standIn":false}'],
    ["non-example stand-in", '{"url":"https://meet.invalid/room","provider":"Fixture","standIn":true}'],
  ])("keeps payment and booking untouched after receiving %s", async (_, body) => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const { meetings, store, payments } = world.ctx.ports;
    vi.spyOn(meetings, "createLink").mockResolvedValueOnce(JSON.parse(body));
    const hold = vi.spyOn(payments, "hold");
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "meeting-unavailable" });
    expect(hold).not.toHaveBeenCalled();
    expect(await store.get("proposal", proposalId)).toMatchObject({ state: "waiting" });
    expect(await store.list("session")).toEqual([]);
    expect(await store.list("payment")).toEqual([]);
  });

  it("checks the start again after preparing a meeting, before holding payment", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world, 15);
    await asRuth(world);
    const { meetings, payments } = world.ctx.ports;
    const prepare = meetings.createLink;
    vi.spyOn(meetings, "createLink").mockImplementationOnce(async (...args) => {
      world.advance(15);
      return prepare(...args);
    });
    const hold = vi.spyOn(payments, "hold");
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "time-in-past" });
    expect(hold).not.toHaveBeenCalled();
    expect(await world.ctx.ports.store.list("session")).toEqual([]);
  });

  it.each([
    { state: "withdrawn" as const },
    { state: "unavailable" as const },
    { pricePerUnit: 85 },
    { startsAt: "2027-01-21T12:00:00Z" },
  ])("does not hold a stale proposal changed during room preparation (%o)", async (change) => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const { store, meetings } = world.ctx.ports;
    const proposal = await store.get("proposal", proposalId);
    if (!proposal) throw new Error("missing proposal");
    const updated = { ...proposal, ...change };
    const prepare = meetings.createLink;
    vi.spyOn(meetings, "createLink").mockImplementationOnce(async (...args) => {
      await store.put("proposal", updated);
      return prepare(...args);
    });
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "not-waiting" });
    expect(await store.get("proposal", proposalId)).toEqual(updated);
    expect(heldPayments(world)).toBe(0);
    expect(await store.list("session")).toEqual([]);
  });

  it("recovers another device's completed acceptance while a room is being prepared", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const { ports } = world.ctx;
    const hold = vi.spyOn(ports.payments, "hold");
    const prepare = ports.meetings.createLink;
    // A separate store instance shares persisted data but has its own operation queue.
    const other = { ...world.ctx, ports: { ...ports, store: { ...ports.store } } };
    let committed: Awaited<ReturnType<typeof acceptProposal>> | undefined;
    vi.spyOn(ports.meetings, "createLink").mockImplementationOnce(async (...args) => {
      committed = await acceptProposal(other, proposalId);
      return prepare(...args);
    });
    const result = await acceptProposal(world.ctx, proposalId);
    expect(result.ok).toBe(true);
    expect(result).toEqual(committed);
    expect(hold).toHaveBeenCalledTimes(1);
    expect(await ports.store.list("session")).toHaveLength(1);
  });

  it("uses the same room after a failed save, without reusing the storage ID", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const { store, meetings } = world.ctx.ports;
    const rooms = vi.spyOn(meetings, "createLink");
    vi.spyOn(store, "transaction").mockRejectedValueOnce(new Error("save interrupted"));
    await expect(acceptProposal(world.ctx, proposalId)).rejects.toThrow("save interrupted");
    const result = await acceptProposal(world.ctx, proposalId);
    if (!result.ok) throw new Error(result.error);
    expect(rooms).toHaveBeenCalledTimes(2);
    expect(rooms.mock.calls[1]).toEqual(rooms.mock.calls[0]);
    expect(result.value.session.id).not.toBe(rooms.mock.calls[0][0]);
    expect(await store.list("session")).toHaveLength(1);
    expect(heldPayments(world)).toBe(1);
  });

  it("on acceptance holds the payment once, confirms the session and gives it a meeting link", async () => {
    const world = testWorld();
    const { ruthId, proposalId } = await proposed(world);
    await asRuth(world);
    const accepted = await acceptProposal(world.ctx, proposalId);
    if (!accepted.ok) throw new Error(accepted.error);
    const { session, payment } = accepted.value;
    expect(session).toMatchObject({ proposalId, expertId: ruthId, state: "confirmed", totalCents: 15_000, startsAt: at(world, 24 * HOUR), endsAt: at(world, 24 * HOUR + 30) });
    expect(session.meeting).toMatchObject({ standIn: true });
    expect(payment).toMatchObject({ id: proposalId, sessionId: session.id, amountCents: 15_000, feeCents: 1_500, owedCents: 13_500, state: "held", standIn: true });
    expect(await world.ctx.ports.store.get("proposal", proposalId)).toMatchObject({ state: "accepted" });
    expect(heldPayments(world)).toBe(1);
  });

  it("creates one session and one payment however many times acceptance is submitted", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const results = [await acceptProposal(world.ctx, proposalId), await acceptProposal(world.ctx, proposalId), await acceptProposal(world.ctx, proposalId)];
    expect(results.every((r) => r.ok)).toBe(true);
    expect(new Set(results.map((r) => (r.ok ? r.value.session.id : ""))).size).toBe(1);
    expect(await world.ctx.ports.store.list("session")).toHaveLength(1);
    expect(await world.ctx.ports.store.list("payment")).toHaveLength(1);
    expect(heldPayments(world)).toBe(1);
  });

  it("finishes the booking when acceptance was interrupted after the hold", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    // The hold went through, then the connection was lost before the session was recorded.
    await world.ctx.ports.payments.hold(proposalId, 15_000);
    const accepted = await acceptProposal(world.ctx, proposalId);
    expect(accepted.ok).toBe(true);
    expect(await world.ctx.ports.store.list("session")).toHaveLength(1);
    expect(heldPayments(world)).toBe(1);
  });

  it.each(["lift", "release"] as const)("cannot confirm a waiting proposal after %s already settled its key", async (method) => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const { payments, store } = world.ctx.ports;
    await payments.hold(proposalId, 15_000);
    const settled = await payments[method](proposalId);
    expect(settled.ok).toBe(true);
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "payment-unverified" });
    expect(await payments.hold(proposalId, 15_000)).toEqual(settled);
    expect(await store.get("proposal", proposalId)).toMatchObject({ state: "waiting" });
    expect(await store.list("session")).toEqual([]);
    expect(await store.list("payment")).toEqual([]);
  });

  it.each([{ key: "another-proposal" }, { amountCents: 1 }, { standIn: false }])(
    "refuses a different hold receipt (%j) and allows a valid retry",
    async (change) => {
      const world = testWorld();
      const { proposalId } = await proposed(world);
      await asRuth(world);
      const { store, payments } = world.ctx.ports;
      vi.spyOn(payments, "hold").mockResolvedValueOnce({
        ok: true, payment: { key: proposalId, amountCents: 15_000, state: "held", standIn: true, ...change },
      });
      expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "payment-unverified" });
      expect(await store.list("session")).toEqual([]);
      expect(await store.list("payment")).toEqual([]);
      expect(await acceptProposal(world.ctx, proposalId)).toMatchObject({ ok: true });
      expect(heldPayments(world)).toBe(1);
    },
  );

  it.each(["null", '{"ok":true}', '{"ok":true,"payment":null}'])("refuses an incomplete payment reply (%s)", async (body) => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    // The remote adapter deserializes JSON. A typed response can still be missing its receipt.
    vi.spyOn(world.ctx.ports.payments, "hold").mockResolvedValueOnce(JSON.parse(body));
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "payment-unverified" });
    expect(await world.ctx.ports.store.list("session")).toEqual([]);
    expect(await world.ctx.ports.store.list("payment")).toEqual([]);
  });

  async function savedBooking() {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const accepted = await acceptProposal(world.ctx, proposalId);
    if (!accepted.ok) throw new Error(accepted.error);
    const { store, payments } = world.ctx.ports;
    const hold = vi.spyOn(payments, "hold");
    async function expectRefusedReplay() {
      expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "payment-unverified" });
      expect(hold).not.toHaveBeenCalled();
    }
    return { world, store, ...accepted.value, expectRefusedReplay };
  }

  it.each(["session", "payment"] as const)("does not request a second hold for a missing %s", async (kind) => {
    const { store, session, payment, expectRefusedReplay } = await savedBooking();
    await store.remove(kind, kind === "session" ? session.id : payment.id);
    await expectRefusedReplay();
  });

  it("refuses to choose between two sessions for one accepted proposal", async () => {
    const { store, session, expectRefusedReplay } = await savedBooking();
    await store.put("session", { ...session, id: "duplicate" });
    await expectRefusedReplay();
  });

  it.each([
    { sessionId: "other" },
    { feeCents: -1, owedCents: 15_001 },
    { feeCents: 1, owedCents: 14_999 },
  ])("does not show or replay an inconsistent payment (%j)", async (change) => {
    const { world, store, payment, session, expectRefusedReplay } = await savedBooking();
    await store.put("payment", { ...payment, ...change });
    await expectRefusedReplay();
    expect(await mySessions(world.ctx)).toEqual({ ok: true, value: [] });
    expect((await mySession(world.ctx, session.id)).ok).toBe(false);
  });

  it.each([
    { startsAt: "not-a-date" },
    { endsAt: "not-a-date" },
    { startsAt: "2026-11-15T13:00:00Z", endsAt: "2026-11-15T13:30:00Z" },
  ])("protects the original slot when the saved session changed (%j) but allows the next slot", async (change) => {
    const { world, store, session } = await savedBooking();
    await store.put("session", { ...session, ...change });
    const [original] = await store.list("proposal");
    const other = { ...original, state: "waiting" as const, buyerId: "another" };
    await store.put("proposal", { ...other, id: "overlapping", startsAt: at(world, 24 * HOUR + 15) });
    await store.put("proposal", { ...other, id: "next", startsAt: session.endsAt });
    expect(await acceptProposal(world.ctx, "overlapping")).toEqual({ ok: false, error: "time-taken" });
    expect(heldPayments(world)).toBe(1);
    expect(await acceptProposal(world.ctx, "next")).toMatchObject({ ok: true });
    const views = await mySessions(world.ctx);
    expect(views).toMatchObject({ ok: true, value: [
      { session: { proposalId: "next" }, phase: "upcoming" },
      { session: { id: session.id }, interval: null, phase: "unverified" },
    ] });
  });

  it("protects a conflicting recorded slot and refuses replay until the times agree", async () => {
    const { store, session, world } = await savedBooking();
    const [original] = await store.list("proposal");
    const startsAt = at(world, 26 * HOUR);
    await store.put("session", { ...session, startsAt, endsAt: at(world, 26 * HOUR + 30) });
    await store.put("proposal", { ...original, id: "other", buyerId: "other", state: "waiting", startsAt });
    expect(await acceptProposal(world.ctx, original.id)).toEqual({ ok: false, error: "calendar-unverified" });
    expect(await acceptProposal(world.ctx, "other")).toEqual({ ok: false, error: "time-taken" });
    expect(heldPayments(world)).toBe(1);
  });

  it("leaves a different buyer's brief out of the session view", async () => {
    const { store, session, world } = await savedBooking();
    const [brief] = await store.list("brief");
    await store.put("brief", { ...brief, buyerId: "another", problem: "A different buyer's brief" });
    expect(await mySession(world.ctx, session.id)).toMatchObject({ ok: true, value: { problem: "" } });
  });

  it("refuses a hold if neither record can establish the occupied slot", async () => {
    const { world, store, session } = await savedBooking();
    const [original] = await store.list("proposal");
    await store.put("session", { ...session, endsAt: "broken" });
    await store.put("proposal", { ...original, startsAt: "broken" });
    await store.put("proposal", { ...original, id: "overlap", buyerId: "other", state: "waiting" });
    expect(await acceptProposal(world.ctx, "overlap")).toEqual({ ok: false, error: "calendar-unverified" });
    expect(heldPayments(world)).toBe(1);
  });

  it("still reserves a valid session when the proposal date is unreadable", async () => {
    const { world, store, session } = await savedBooking();
    const [original] = await store.list("proposal");
    await store.put("proposal", { ...original, startsAt: "invalid" });
    await store.put("proposal", { ...original, id: "overlap", buyerId: "other", state: "waiting" });
    expect(await acceptProposal(world.ctx, "overlap")).toEqual({ ok: false, error: "time-taken" });
    expect(await mySession(world.ctx, session.id)).toMatchObject({ ok: true, value: { interval: null } });
    expect(heldPayments(world)).toBe(1);
  });

  it("refuses a mismatched replay and never uses the wrong proposal's details", async () => {
    const { world, store, session, expectRefusedReplay } = await savedBooking();
    const [original] = await store.list("proposal");
    await store.put("proposal", { ...original, buyerId: "unrelated" });
    await expectRefusedReplay();
    expect(await mySession(world.ctx, session.id)).toEqual({ ok: false, error: "not-yours" });
    expect(await mySessions(world.ctx)).toEqual({ ok: true, value: [] });
  });

  it("distinguishes an unavailable service from a declined payment", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    vi.spyOn(world.ctx.ports.payments, "hold").mockResolvedValueOnce({ ok: false, error: "unavailable" });
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "payment-unverified" });
    expect(await world.ctx.ports.store.list("session")).toEqual([]);
  });

  it("confirms nothing when the payment cannot be held, and can be tried again", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    world.payments.declineNext();
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "payment-failed" });
    expect(await world.ctx.ports.store.list("session")).toEqual([]);
    expect(await world.ctx.ports.store.list("payment")).toEqual([]);
    expect(await world.ctx.ports.store.get("proposal", proposalId)).toMatchObject({ state: "waiting" });
    expect((await acceptProposal(world.ctx, proposalId)).ok).toBe(true);
  });

  it("checks the price against the range in force when the expert answers", async () => {
    const world = testWorld();
    const { ruthId, proposalId } = await proposed(world);
    await asRuth(world);
    const profile = await world.ctx.ports.store.get("profile", ruthId);
    if (profile === null) throw new Error("no profile");
    await world.ctx.ports.store.put("profile", { ...profile, priceRange: { min: 80, max: 95 } });
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "price-outside-range" });
    expect(heldPayments(world)).toBe(0);
  });

  it("refuses a proposal whose time has passed", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world, 60);
    await asRuth(world);
    world.advance(61);
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "time-in-past" });
  });

  it("on decline holds nothing and lets the buyer propose again", async () => {
    const world = testWorld();
    const { briefId, proposalId } = await proposed(world);
    await asRuth(world);
    expect(await declineProposal(world.ctx, proposalId)).toMatchObject({ ok: true, value: { state: "declined" } });
    expect(await declineProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "not-waiting" });
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "not-waiting" });
    expect(heldPayments(world)).toBe(0);
    await asSam(world);
    expect((await sendProposal(world.ctx, briefId, { units: 2, pricePerUnit: 70, startsAt: at(world, 48 * HOUR), buyerName: "Sam Ortiz" })).ok).toBe(true);
  });

  it("lets the expert accept only one of two proposals for overlapping times", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world, 24 * HOUR);
    await signOut(world.ctx);
    const anaBrief = await samMatched(world, "ana@example.com");
    const ana = await sendProposal(world.ctx, anaBrief, { units: 2, pricePerUnit: 75, startsAt: at(world, 24 * HOUR + 15), buyerName: "Ana" });
    if (!ana.ok) throw new Error(ana.error);
    await asRuth(world);
    expect((await acceptProposal(world.ctx, proposalId)).ok).toBe(true);
    expect(await world.ctx.ports.store.get("proposal", ana.value.id)).toMatchObject({ state: "unavailable" });
    expect(await acceptProposal(world.ctx, ana.value.id)).toEqual({ ok: false, error: "not-waiting" });
    expect(heldPayments(world)).toBe(1);
  });

  it("is only for the expert the proposal was sent to", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    // The buyer cannot accept their own proposal.
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "not-yours" });
    expect(await declineProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "not-yours" });
    await signOut(world.ctx);
    await world.signInAs("walter@example.com");
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "not-yours" });
    expect(await declineProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "not-yours" });
    expect(await withdrawProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "not-yours" });
    expect(await myProposals(world.ctx)).toEqual({ ok: true, value: [] });
    await signOut(world.ctx);
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "not-signed-in" });
  });
});

describe("seeing proposals and sessions", () => {
  it("orders by the actual instant and keeps unreadable dates last for withdrawal", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    const { store } = world.ctx.ports;
    const saved = await store.get("proposal", proposalId);
    if (!saved) throw new Error("missing proposal");
    await store.put("proposal", { ...saved, startsAt: "not-a-date" });
    await store.put("proposal", { ...saved, id: "earlier", startsAt: "2027-01-01T20:00:00+08:00" });
    await store.put("proposal", { ...saved, id: "later", startsAt: "2027-01-01T13:00:00Z" });
    const views = await myProposals(world.ctx);
    if (!views.ok) throw new Error(views.error);
    expect(views.value.map((item) => item.proposal.id)).toEqual(["later", "earlier", proposalId]);
    expect(views.value[2]?.startMs).toBeNull();
    expect(await withdrawProposal(world.ctx, proposalId)).toMatchObject({ ok: true });
  });

  it("keeps an invalid stored price visible for withdrawal without showing a total", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    const { store } = world.ctx.ports;
    const original = await store.get("proposal", proposalId);
    if (!original) throw new Error("missing proposal");
    await store.put("proposal", { ...original, pricePerUnit: 0 });
    expect(await myProposals(world.ctx)).toMatchObject({ ok: true, value: [{ proposal: { id: proposalId }, totalCents: null }] });
    expect(await withdrawProposal(world.ctx, proposalId)).toMatchObject({ ok: true });
  });

  it("shows a proposal to its buyer and its expert, with each other's name and the problem", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    const mine = await myProposals(world.ctx);
    expect(mine).toMatchObject({ ok: true, value: [{ proposal: { id: proposalId }, buyerName: "Sam Ortiz", expertName: "Ruth Adeyemi", totalCents: 15_000 }] });
    await asRuth(world);
    const hers = await myProposals(world.ctx);
    expect(hers).toMatchObject({ ok: true, value: [{ proposal: { id: proposalId }, buyerName: "Sam Ortiz" }] });
    expect(hers.ok && hers.value[0]?.problem).toContain("contract manufacturer");
    expect(JSON.stringify(hers)).not.toContain("sam@example.com");
  });

  it("reports a missing counterparty as data rather than a name to translate", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const accepted = await acceptProposal(world.ctx, proposalId);
    if (!accepted.ok) throw new Error(accepted.error);
    const { session } = accepted.value;
    await world.ctx.ports.store.remove("account", session.buyerId);

    expect(await mySession(world.ctx, session.id)).toMatchObject({ ok: true, value: { buyerName: null, expertName: "Ruth Adeyemi" } });
  });

  it("shows a session to its two people and to nobody else", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const accepted = await acceptProposal(world.ctx, proposalId);
    if (!accepted.ok) throw new Error(accepted.error);
    const id = accepted.value.session.id;
    expect(await mySession(world.ctx, id)).toMatchObject({ ok: true, value: { session: { id }, payment: { state: "held" }, buyerName: "Sam Ortiz", expertName: "Ruth Adeyemi" } });
    expect((await mySessions(world.ctx)).ok && (await mySessions(world.ctx).then((r) => (r.ok ? r.value.length : 0)))).toBe(1);
    await asSam(world);
    expect(await mySession(world.ctx, id)).toMatchObject({ ok: true, value: { session: { id } } });
    await signOut(world.ctx);
    await world.signInAs("walter@example.com");
    expect(await mySession(world.ctx, id)).toEqual({ ok: false, error: "not-yours" });
    expect(await mySession(world.ctx, "no-such-session")).toEqual({ ok: false, error: "not-yours" });
    expect(await mySessions(world.ctx)).toEqual({ ok: true, value: [] });
  });
});

function gate() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => { release = resolve; });
  return { promise, release };
}

describe("another device acts during acceptance", () => {
  async function fixture() {
    const world = testWorld();
    const { proposalId } = await proposed(world, 15);
    await asRuth(world);
    const { ctx, kv } = world;
    const { store, payments } = ctx.ports;
    const proposal = await store.get("proposal", proposalId);
    if (!proposal) throw new Error("missing proposal");
    // Each device has its own queue and provider calls, backed by the same durable data.
    const ports = { ...ctx.ports, store: makeStandInStore(kv, ctx.now), payments: makeStandInPayments(kv), meetings: { ...ctx.ports.meetings } };
    const other = { ...ctx, ports };
    const lift = vi.spyOn(payments, "lift");
    const release = vi.spyOn(payments, "release");
    async function acceptWhile(act: () => Promise<void> | void) {
      const hold = payments.hold;
      vi.spyOn(payments, "hold").mockImplementationOnce(async (...args) => {
        const receipt = await hold(...args);
        await act();
        return receipt;
      });
      const result = await acceptProposal(ctx, proposalId);
      expect(payments.hold).toHaveBeenCalledTimes(1);
      expect(lift).not.toHaveBeenCalled();
      expect(release).not.toHaveBeenCalled();
      return result;
    }
    return { world, store, proposal, other, acceptWhile };
  }

  async function race() {
    const { world, store, proposal, other } = await fixture();
    const { meetings, payments } = world.ctx.ports;
    const room = vi.spyOn(meetings, "createLink");
    const hold = vi.spyOn(payments, "hold");
    const writes = [vi.spyOn(store, "transaction"), vi.spyOn(store, "put"), vi.spyOn(store, "remove")];
    async function bookElsewhere() {
      const winner = await acceptProposal(other, proposal.id);
      if (!winner.ok) throw new Error(winner.error);
      return winner.value;
    }
    async function replay(stage: "preflight" | "room" | "hold") {
      const result = await acceptProposal(world.ctx, proposal.id);
      expect(room).toHaveBeenCalledTimes(stage === "preflight" ? 0 : 1);
      expect(hold).toHaveBeenCalledTimes(stage === "hold" ? 1 : 0);
      expect(payments.lift).not.toHaveBeenCalled();
      expect(payments.release).not.toHaveBeenCalled();
      for (const write of writes) expect(write).not.toHaveBeenCalled();
      const sessions = await store.list("session");
      const savedPayments = await store.list("payment");
      expect(sessions).toHaveLength(1);
      expect(savedPayments).toHaveLength(1);
      return { result, saved: { ok: true, value: { session: sessions[0], payment: savedPayments[0] } } };
    }
    return { world, store, proposal, other, room, hold, bookElsewhere, replay };
  }

  it.each(["cancel", "release", "replaced session", "damaged fee"])(
    "checks both records when a saved booking changes during replay (%s)", async (action) => {
      const { world, store, other, bookElsewhere, replay } = await race();
      const { session } = await bookElsewhere();
      const list = store.list;
      vi.spyOn(store, "list").mockImplementationOnce(async (kind, where) => {
        const snapshot = await list(kind, where);
        if (action === "release") world.advance(45);
        const changed = await (action === "release" ? markSessionHeld : cancelSession)(other, session.id);
        if (!changed.ok) throw new Error(changed.error);
        const { payment, session: settled } = changed.value;
        const db = other.ports.store;
        if (action === "damaged fee") await db.put("payment", { ...payment, feeCents: 1 });
        if (action === "replaced session") {
          await db.remove("session", session.id);
          await db.put("session", { ...settled, id: "replacement" });
          await db.put("payment", { ...payment, sessionId: "replacement" });
        }
        return snapshot;
      });
      const { result, saved } = await replay("preflight");
      if (action === "cancel" || action === "release") expect(result).toEqual(saved);
      else expect(result).toEqual({ ok: false, error: "payment-unverified" });
    },
  );

  it.each(["confirmed", "cancelled", "start reached", "damaged payment", "different terms"])(
    "checks the winning booking when the first calendar read sees it (%s)", async (scenario) => {
      const { world, store, proposal, other, bookElsewhere, replay } = await race();
      const list = store.list;
      vi.spyOn(store, "list").mockImplementationOnce(async (kind, where) => {
        expect(kind).toBe("session");
        if (scenario === "different terms") await other.ports.store.put("proposal", { ...proposal, pricePerUnit: 76 });
        const { session, payment } = await bookElsewhere();
        const snapshot = await list(kind, where);
        if (scenario === "cancelled") expect(await cancelSession(other, session.id)).toMatchObject({ ok: true });
        if (scenario === "start reached") world.advance(15);
        if (scenario === "damaged payment") await other.ports.store.put("payment", { ...payment, amountCents: 1 });
        return snapshot;
      });
      const { result, saved } = await replay("preflight");
      if (scenario === "damaged payment") expect(result).toEqual({ ok: false, error: "payment-unverified" });
      else if (scenario === "different terms") expect(result).toEqual({ ok: false, error: "not-waiting" });
      else expect(result).toEqual(saved);
    },
  );

  it("returns the winning booking even if the expert then raises the minimum price", async () => {
    const { store, proposal, other, bookElsewhere, replay } = await race();
    const profile = await store.get("profile", proposal.expertId);
    if (!profile) throw new Error("missing profile");
    const get = store.get;
    vi.spyOn(store, "get").mockImplementation(async (kind, id) => {
      if (kind === "profile") {
        await bookElsewhere();
        await other.ports.store.put("profile", { ...profile, priceRange: { min: 80, max: 95 } });
      }
      return get(kind, id);
    });
    const { result, saved } = await replay("preflight");
    expect(result).toEqual(saved);
  });

  it.each(["invalid room", "room exception"])("recovers a saved booking after a stale %s", async (failure) => {
    const { room, bookElsewhere, replay } = await race();
    room.mockImplementationOnce(async () => {
      await bookElsewhere();
      if (failure === "room exception") throw new Error("room interrupted");
      return { url: "", provider: "Fixture", standIn: true };
    });
    const { result, saved } = await replay("room");
    expect(result).toEqual(saved);
  });

  it.each(["decline", "invalid receipt", "hold exception"])("recovers a saved booking after a stale %s", async (failure) => {
    const { hold, bookElsewhere, replay } = await race();
    hold.mockImplementationOnce(async () => {
      await bookElsewhere();
      if (failure === "hold exception") throw new Error("hold interrupted");
      if (failure === "decline") return { ok: false, error: "declined" };
      return { ok: true, payment: { key: "wrong", amountCents: 15_000, state: "held", standIn: true } };
    });
    const { result, saved } = await replay("hold");
    expect(result).toEqual(saved);
  });

  it.each(["waiting", "unreadable"])("preserves the original hold exception when the proposal is %s", async (state) => {
    const { world, proposal, store, room, hold } = await race();
    const failure = new Error("hold interrupted");
    const lookup = vi.spyOn(store, "get");
    hold.mockImplementationOnce(async () => {
      lookup.mockClear();
      if (state === "unreadable") lookup.mockRejectedValueOnce(new Error("storage unavailable"));
      throw failure;
    });
    await expect(acceptProposal(world.ctx, proposal.id)).rejects.toBe(failure);
    expect(lookup.mock.calls).toEqual([["proposal", proposal.id]]);
    expect(room).toHaveBeenCalledTimes(1);
    expect(hold).toHaveBeenCalledTimes(1);
    expect(await store.get("proposal", proposal.id)).toEqual(proposal);
    expect(await store.list("session")).toEqual([]);
    expect(await store.list("payment")).toEqual([]);
  });

  it("returns a single booking when both devices accept the same offer concurrently", async () => {
    const { world, store, proposal, other } = await fixture();
    const [first, second] = await Promise.all([acceptProposal(world.ctx, proposal.id), acceptProposal(other, proposal.id)]);
    if (!first.ok) throw new Error(first.error);
    expect(await store.list("session")).toEqual([first.value.session]);
    expect(await store.list("payment")).toEqual([first.value.payment]);
    expect(second).toEqual(first);
    expect(heldPayments(world)).toBe(1);
  });

  it.each(["withdrawn", "declined"] as const)("preserves a %s proposal", async (state) => {
    const { store, proposal, other, acceptWhile } = await fixture();
    const result = await acceptWhile(async () => {
      const buyer = { ...other, ports: { ...other.ports, auth: { ...other.ports.auth, current: async () => proposal.buyerId } } };
      const decision = state === "withdrawn" ? await withdrawProposal(buyer, proposal.id) : await declineProposal(other, proposal.id);
      expect(decision).toMatchObject({ ok: true, value: { state } });
    });
    expect(result).toEqual({ ok: false, error: "not-waiting" });
    expect(await store.get("proposal", proposal.id)).toEqual({ ...proposal, state });
    expect(await store.list("session")).toEqual([]);
    expect(await store.list("payment")).toEqual([]);
  });

  it.each([{ when: "the start", minutes: 15 }, { when: "an unreadable time", minutes: Number.NaN }])(
    "refuses a hold reply at $when", async ({ minutes }) => {
      const { world, store, proposal, acceptWhile } = await fixture();
      expect(await acceptWhile(() => world.advance(minutes))).toEqual({ ok: false, error: "time-in-past" });
      expect(await store.get("proposal", proposal.id)).toEqual(proposal);
      expect(await store.list("session")).toEqual([]);
      expect(await store.list("payment")).toEqual([]);
    },
  );

  it("does not overwrite new terms, even if the total is unchanged", async () => {
    const { store, proposal, other, acceptWhile } = await fixture();
    const changed = { ...proposal, units: 3, pricePerUnit: 50 };
    const result = await acceptWhile(() => other.ports.store.put("proposal", changed));
    expect(result).toEqual({ ok: false, error: "not-waiting" });
    expect(await store.get("proposal", proposal.id)).toEqual(changed);
    expect(await store.list("session")).toEqual([]);
    expect(await store.list("payment")).toEqual([]);
  });

  it.each(["confirmed", "cancelled"])("returns the existing %s booking and its original payment", async (state) => {
    const { world, store, proposal, other, acceptWhile } = await fixture();
    let originalId: string | undefined;
    const result = await acceptWhile(async () => {
      const winner = await acceptProposal(other, proposal.id);
      if (!winner.ok) throw new Error(winner.error);
      originalId = winner.value.session.id;
      if (state === "cancelled") expect(await cancelSession(other, originalId)).toMatchObject({ ok: true });
    });
    const sessions = await store.list("session");
    const payments = await store.list("payment");
    expect(sessions).toMatchObject([{ id: originalId, state }]);
    expect(payments).toMatchObject([{ sessionId: originalId, state: state === "cancelled" ? "lifted" : "held" }]);
    expect(result).toEqual({ ok: true, value: { session: sessions[0], payment: payments[0] } });
    expect(heldPayments(world)).toBe(1);
  });

  it("preserves an overlapping booking and the unavailable decision it saved", async () => {
    const { world, store, proposal, other, acceptWhile } = await fixture();
    await signOut(world.ctx);
    const briefId = await samMatched(world, "another@example.com");
    const sent = await sendProposal(world.ctx, briefId, { units: 2, pricePerUnit: 75, startsAt: proposal.startsAt, buyerName: "Another buyer" });
    if (!sent.ok) throw new Error(sent.error);
    const competing = sent.value;
    await asRuth(world);
    const result = await acceptWhile(async () => {
      expect(await acceptProposal(other, competing.id)).toMatchObject({ ok: true });
    });
    expect(result).toEqual({ ok: false, error: "not-waiting" });
    expect(await store.get("proposal", proposal.id)).toMatchObject({ state: "unavailable" });
    expect(await store.list("session")).toMatchObject([{ proposalId: competing.id }]);
    expect(await store.list("payment")).toMatchObject([{ id: competing.id }]);
  });

  it("rechecks the calendar even if the proposal is still waiting", async () => {
    const { world, store, proposal, other, acceptWhile } = await fixture();
    const result = await acceptWhile(() => other.ports.store.put("session", {
      id: "other", proposalId: "other-proposal", buyerId: "another", expertId: proposal.expertId,
      startsAt: proposal.startsAt, endsAt: at(world, 45), totalCents: 15_000, state: "confirmed",
      meeting: { url: "https://meet.agely.example/other", provider: "Fixture", standIn: true },
    }));
    expect(result).toEqual({ ok: false, error: "time-taken" });
    expect(await store.get("proposal", proposal.id)).toEqual(proposal);
    expect(await store.list("session")).toMatchObject([{ id: "other" }]);
    expect(await store.list("payment")).toEqual([]);
  });
});

// These overlap actual async boundaries: sequential retries cannot expose double bookings.
describe("concurrent booking decisions", () => {
  it("does not save a proposal that started during the open-proposal check", async () => {
    const world = testWorld();
    await ruth(world);
    const briefId = await samMatched(world);
    const { store } = world.ctx.ports;
    const list = store.list;
    vi.spyOn(store, "list").mockImplementation(async (kind, where) => {
      const result = await list(kind, where);
      if (kind === "proposal") world.advance(1);
      return result;
    });
    const put = vi.spyOn(store, "put");
    const input = { units: 2, pricePerUnit: 75, startsAt: at(world, 1), buyerName: "Sam" };
    expect(await sendProposal(world.ctx, briefId, input)).toEqual({ ok: false, error: "time-in-past" });
    expect(put).not.toHaveBeenCalled();
  });

  it("does not send a proposal that expired while saving the buyer's name", async () => {
    const world = testWorld();
    await ruth(world);
    const briefId = await samMatched(world);
    const { store } = world.ctx.ports;
    const put = store.put;
    vi.spyOn(store, "put").mockImplementation(async (kind, entity) => {
      await put(kind, entity);
      if (kind === "account") world.advance(1);
    });
    const input = { units: 2, pricePerUnit: 75, startsAt: at(world, 1), buyerName: "Sam" };
    expect(await sendProposal(world.ctx, briefId, input)).toEqual({ ok: false, error: "time-in-past" });
    expect(await store.list("proposal")).toEqual([]);
  });

  it("does not hold payment if the session began while checking the expert's calendar", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world, 1);
    await asRuth(world);
    const { store } = world.ctx.ports;
    const list = store.list;
    vi.spyOn(store, "list").mockImplementation(async (kind, where) => {
      const result = await list(kind, where);
      if (kind === "session") world.advance(1);
      return result;
    });
    expect(await acceptProposal(world.ctx, proposalId)).toEqual({ ok: false, error: "time-in-past" });
    expect(heldPayments(world)).toBe(0);
  });

  it("sends only one proposal for a brief", async () => {
    const world = testWorld();
    await ruth(world);
    const briefId = await samMatched(world);
    const input = { units: 2, pricePerUnit: 75, startsAt: at(world, 24 * HOUR), buyerName: "Sam Ortiz" };
    const results = await Promise.all([sendProposal(world.ctx, briefId, input), sendProposal(world.ctx, briefId, input)]);
    expect(results.map((r) => r.ok ? "sent" : r.error)).toEqual(["sent", "already-proposed"]);
    expect(await world.ctx.ports.store.list("proposal", { briefId })).toHaveLength(1);
  });

  it("keeps a submitted buyer name attached to the validated buyer after sign-in changes", async () => {
    const world = testWorld();
    const expertId = await ruth(world);
    const briefId = await samMatched(world);
    const buyerId = await world.ctx.ports.auth.current();
    if (buyerId === null) throw new Error("buyer missing");
    const list = world.ctx.ports.store.list;
    vi.spyOn(world.ctx.ports.store, "list").mockImplementation(async (kind, where) => {
      const found = await list(kind, where);
      if (kind === "proposal") await asRuth(world);
      return found;
    });
    expect(await sendProposal(world.ctx, briefId, { units: 2, pricePerUnit: 75, startsAt: at(world, 24 * HOUR), buyerName: "Sam Ortiz" })).toMatchObject({ ok: true });
    expect(await world.ctx.ports.store.get("account", buyerId)).toMatchObject({ name: "Sam Ortiz" });
    expect(await world.ctx.ports.store.get("account", expertId)).toMatchObject({ name: "Ruth Adeyemi" });
  });

  it("returns one session for concurrent accepts", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const results = await Promise.all([acceptProposal(world.ctx, proposalId), acceptProposal(world.ctx, proposalId)]);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(new Set(results.map((r) => r.ok && r.value.session.id)).size).toBe(1);
    expect(await world.ctx.ports.store.list("session", { proposalId })).toHaveLength(1);
    expect(heldPayments(world)).toBe(1);
  });

  it("reserves availability before another overlapping acceptance", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    const briefId = await samMatched(world, "another@example.com");
    const second = await sendProposal(world.ctx, briefId, { units: 2, pricePerUnit: 75, startsAt: at(world, 24 * HOUR), buyerName: "Another buyer" });
    if (!second.ok) throw new Error(second.error);
    await asRuth(world);
    const results = await Promise.all([acceptProposal(world.ctx, proposalId), acceptProposal(world.ctx, second.value.id)]);
    expect(results.map((r) => r.ok ? "accepted" : r.error)).toEqual(["accepted", "not-waiting"]);
    expect(await world.ctx.ports.store.list("session")).toHaveLength(1);
    expect(heldPayments(world)).toBe(1);
    expect(await world.ctx.ports.store.get("proposal", second.value.id)).toMatchObject({ state: "unavailable" });
  });

  it.each(["accept-first", "decline-first"])("keeps proposal and session consistent: %s", async (order) => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const accept = () => acceptProposal(world.ctx, proposalId);
    const decline = () => declineProposal(world.ctx, proposalId);
    const results = await Promise.all(order === "accept-first" ? [accept(), decline()] : [decline(), accept()]);
    expect(results.map((r) => r.ok ? "ok" : r.error)).toEqual(["ok", "not-waiting"]);
    expect(await world.ctx.ports.store.get("proposal", proposalId)).toMatchObject({ state: order === "accept-first" ? "accepted" : "declined" });
    expect(await world.ctx.ports.store.list("session")).toHaveLength(order === "accept-first" ? 1 : 0);
  });

  it("does not let a buyer withdraw an acceptance already in progress", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const entered = gate();
    const finish = gate();
    const create = world.ctx.ports.meetings.createLink;
    vi.spyOn(world.ctx.ports.meetings, "createLink").mockImplementation(async (...args) => {
      entered.release();
      await finish.promise;
      return create(...args);
    });
    const accepting = acceptProposal(world.ctx, proposalId);
    await entered.promise;
    await asSam(world);
    const withdrawing = withdrawProposal(world.ctx, proposalId);
    finish.release();
    expect(await accepting).toMatchObject({ ok: true });
    expect(await withdrawing).toEqual({ ok: false, error: "not-waiting" });
    expect(await world.ctx.ports.store.get("proposal", proposalId)).toMatchObject({ state: "accepted" });
  });

  it("refuses a queued operation after its signed-in actor changes", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const entered = gate();
    const finish = gate();
    const create = world.ctx.ports.meetings.createLink;
    vi.spyOn(world.ctx.ports.meetings, "createLink").mockImplementation(async (...args) => {
      entered.release();
      await finish.promise;
      return create(...args);
    });
    const accepting = acceptProposal(world.ctx, proposalId);
    await entered.promise;
    const declining = declineProposal(world.ctx, proposalId);
    await asSam(world);
    finish.release();
    expect(await accepting).toMatchObject({ ok: true });
    expect(await declining).toEqual({ ok: false, error: "not-signed-in" });
  });

  it("preserves a queued auth failure and permits a later retry", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const entered = gate();
    const finish = gate();
    const create = world.ctx.ports.meetings.createLink;
    vi.spyOn(world.ctx.ports.meetings, "createLink").mockImplementationOnce(async (...args) => {
      entered.release();
      await finish.promise;
      return create(...args);
    });
    const accepting = acceptProposal(world.ctx, proposalId);
    await entered.promise;
    const failure = new Error("auth unavailable while queued");
    vi.spyOn(world.ctx.ports.auth, "current").mockRejectedValueOnce(failure);
    const queued = acceptProposal(world.ctx, proposalId);
    const rejected = expect(queued).rejects.toBe(failure);
    finish.release();
    expect(await accepting).toMatchObject({ ok: true });
    await rejected;
    expect(await acceptProposal(world.ctx, proposalId)).toMatchObject({ ok: true });
    expect(await world.ctx.ports.store.list("session")).toHaveLength(1);
    expect(heldPayments(world)).toBe(1);
  });

  it("can retry after an unexpected service rejection without holding twice", async () => {
    const world = testWorld();
    const { proposalId } = await proposed(world);
    await asRuth(world);
    const rooms = vi.spyOn(world.ctx.ports.meetings, "createLink").mockRejectedValueOnce(new Error("meeting unavailable"));
    await expect(acceptProposal(world.ctx, proposalId)).rejects.toThrow("meeting unavailable");
    expect(heldPayments(world)).toBe(0);
    expect(await acceptProposal(world.ctx, proposalId)).toMatchObject({ ok: true });
    expect(rooms.mock.calls[1]).toEqual(rooms.mock.calls[0]);
    expect(await world.ctx.ports.store.list("session")).toHaveLength(1);
    expect(heldPayments(world)).toBe(1);
  });
});

describe("proposing to a buyer-selected shortlist candidate", () => {
  it("sends the proposal to the chosen non-#1 candidate and locks selection while a proposal is waiting", async () => {
    const world = testWorld();
    const firstId = await ruth(world, "first@example.com");
    const secondId = await world.signInAs("second@example.com");
    await chooseRole(world.ctx, "expert");
    await world.ctx.ports.store.put("account", { id: secondId, email: "second@example.com", name: "Nadia Silva", roles: ["expert"], activeRole: "expert", createdAt: world.ctx.now().toISOString() });
    await world.ctx.ports.store.put("profile", { id: secondId, headline: "h", location: "", yearsExperience: 18, skills: [{ id: "s2", tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "", source: { kind: "interview", turn: 1 } }], exampleProblems: [], priceRange: { min: 92, max: 100 }, priceConfirmed: true, state: "published", selfDeclared: true });
    await signOut(world.ctx);

    const briefId = await samMatched(world);
    const selected = await selectMatchExpert(world.ctx, briefId, secondId);
    expect(selected.ok).toBe(true);

    const sent = await sendProposal(world.ctx, briefId, { units: 2, pricePerUnit: 95, startsAt: at(world, 24 * HOUR), buyerName: "Sam Ortiz" });
    expect(sent).toMatchObject({ ok: true, value: { expertId: secondId, pricePerUnit: 95 } });
    expect(await selectMatchExpert(world.ctx, briefId, firstId)).toEqual({ ok: false, error: "already-proposed" });
  });
});
