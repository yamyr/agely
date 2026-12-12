import { describe, expect, it, vi } from "vitest";
import { tryOutClock } from "../standins/clock";
import { memory } from "../standins/kv";
import { PAYMENTS_KEY } from "../standins/payments";
import { chooseRole, signOut } from "./account";
import { acceptProposal, mySession, mySessions, sendProposal } from "./booking";
import { confirmBrief, draftBriefFromConversation } from "./brief";
import { runMatch } from "./match";
import { cancelSession, markSessionHeld, myEarnings } from "./session";
import { type TestWorld, testWorld } from "./testing";

const DAY = 24 * 60;

/** A confirmed 30-minute session at $75 per 15 minutes, starting a day from now. Leaves Ruth signed in. */
async function booked(world: TestWorld, buyerEmail = "sam@example.com", startInMinutes = DAY): Promise<string> {
  await signOut(world.ctx);
  const ruthId = await world.signInAs("ruth@example.com");
  await chooseRole(world.ctx, "expert");
  await world.ctx.ports.store.put("account", { id: ruthId, email: "ruth@example.com", name: "Ruth Adeyemi", roles: ["expert"], activeRole: "expert", createdAt: world.ctx.now().toISOString() });
  await world.ctx.ports.store.put("profile", { id: ruthId, headline: "h", location: "", yearsExperience: 34, skills: [{ id: "s1", tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "", source: { kind: "interview", turn: 1 } }], exampleProblems: [], priceRange: { min: 60, max: 90 }, priceConfirmed: true, state: "published", selfDeclared: true });
  await signOut(world.ctx);

  await world.signInAs(buyerEmail);
  await chooseRole(world.ctx, "buyer");
  const drafted = await draftBriefFromConversation(world.ctx, [
    { questionId: "problem", text: "I'm about to sign with a contract manufacturer." },
    { questionId: "length", text: "30 minutes" },
    { questionId: "budget", text: "$50 to $100" },
  ]);
  if (!drafted.ok) throw new Error(drafted.error);
  await confirmBrief(world.ctx, drafted.value.id);
  await runMatch(world.ctx, drafted.value.id);
  const sent = await sendProposal(world.ctx, drafted.value.id, { units: 2, pricePerUnit: 75, startsAt: new Date(world.ctx.now().getTime() + startInMinutes * 60_000).toISOString(), buyerName: "Sam Ortiz" });
  if (!sent.ok) throw new Error(sent.error);
  await signOut(world.ctx);
  await world.signInAs("ruth@example.com");
  const accepted = await acceptProposal(world.ctx, sent.value.id);
  if (!accepted.ok) throw new Error(accepted.error);
  return accepted.value.session.id;
}

const as = async (world: TestWorld, email: string): Promise<void> => {
  await signOut(world.ctx);
  await world.signInAs(email);
};
const standInState = (world: TestWorld): string[] => Object.values(JSON.parse(world.kv.getItem(PAYMENTS_KEY) ?? "{}") as Record<string, { state: string }>).map((p) => p.state);

describe("where a session stands", () => {
  it("is upcoming, then awaiting confirmation once its end has passed", async () => {
    const world = testWorld();
    const id = await booked(world);
    expect(await mySession(world.ctx, id)).toMatchObject({ ok: true, value: { phase: "upcoming" } });
    world.advance(DAY + 29);
    expect(await mySession(world.ctx, id)).toMatchObject({ ok: true, value: { phase: "upcoming" } });
    world.advance(2);
    expect(await mySession(world.ctx, id)).toMatchObject({ ok: true, value: { phase: "awaiting", payment: { state: "held" } } });
  });
});

describe("marking a session as held", () => {
  it("releases the payment to the expert, less the fee, only after the session has ended", async () => {
    const world = testWorld();
    const id = await booked(world);
    expect(await markSessionHeld(world.ctx, id)).toEqual({ ok: false, error: "not-finished" });
    world.advance(DAY + 31);
    const held = await markSessionHeld(world.ctx, id);
    expect(held).toMatchObject({ ok: true, value: { phase: "held", session: { state: "held" }, payment: { state: "released", amountCents: 15_000, feeCents: 1_500, owedCents: 13_500 } } });
    expect(standInState(world)).toEqual(["released"]);
    // Saying it again changes nothing.
    expect(await markSessionHeld(world.ctx, id)).toEqual(held);
    expect(standInState(world)).toEqual(["released"]);
  });

  it("is the expert's to do, not the buyer's or anyone else's", async () => {
    const world = testWorld();
    const id = await booked(world);
    world.advance(DAY + 31);
    await as(world, "sam@example.com");
    expect(await markSessionHeld(world.ctx, id)).toEqual({ ok: false, error: "not-yours" });
    await as(world, "walter@example.com");
    expect(await markSessionHeld(world.ctx, id)).toEqual({ ok: false, error: "not-yours" });
    await signOut(world.ctx);
    expect(await markSessionHeld(world.ctx, id)).toEqual({ ok: false, error: "not-signed-in" });
    expect(standInState(world)).toEqual(["held"]);
  });
});

describe("cancelling a session", () => {
  it("lifts the hold when either person cancels before it starts", async () => {
    for (const who of ["ruth@example.com", "sam@example.com"]) {
      const world = testWorld();
      const id = await booked(world);
      await as(world, who);
      expect(await cancelSession(world.ctx, id)).toMatchObject({ ok: true, value: { phase: "cancelled", session: { state: "cancelled" }, payment: { state: "lifted" } } });
      expect(standInState(world)).toEqual(["lifted"]);
      expect(await cancelSession(world.ctx, id)).toEqual({ ok: false, error: "not-confirmed" });
      world.advance(DAY + 31);
      await as(world, "ruth@example.com");
      expect(await markSessionHeld(world.ctx, id)).toEqual({ ok: false, error: "not-confirmed" });
    }
  });

  it("is refused once the session has started, and for anyone else", async () => {
    const world = testWorld();
    const id = await booked(world);
    await as(world, "walter@example.com");
    expect(await cancelSession(world.ctx, id)).toEqual({ ok: false, error: "not-yours" });
    await as(world, "sam@example.com");
    world.advance(DAY + 1);
    expect(await cancelSession(world.ctx, id)).toEqual({ ok: false, error: "already-started" });
    expect(standInState(world)).toEqual(["held"]);
  });

  it("frees the time, so the expert can accept another session then", async () => {
    const world = testWorld();
    const first = await booked(world, "sam@example.com");
    await cancelSession(world.ctx, first);
    const second = await booked(world, "ana@example.com");
    expect(second).not.toBe(first);
  });

  it("can finish saving an earlier lift at the start, without starting another one", async () => {
    const world = testWorld();
    const id = await booked(world);
    const { payments, store } = world.ctx.ports;
    const lift = vi.spyOn(payments, "lift");
    vi.spyOn(store, "transaction").mockRejectedValueOnce(new Error("save failed"));
    await expect(cancelSession(world.ctx, id)).rejects.toThrow("save failed");
    world.advance(DAY);
    expect(await cancelSession(world.ctx, id)).toMatchObject({ ok: true, value: { phase: "cancelled" } });
    expect(lift).toHaveBeenCalledTimes(1);
    expect(await myEarnings(world.ctx)).toMatchObject({ value: { pendingCents: 0, paidCents: 0 } });
  });

  it("keeps the cutoff message when a missing receipt cannot establish an earlier decision", async () => {
    const world = testWorld();
    const id = await booked(world);
    const { payments } = world.ctx.ports;
    const lift = vi.spyOn(payments, "lift");
    world.kv.removeItem(PAYMENTS_KEY);
    expect(await cancelSession(world.ctx, id)).toEqual({ ok: false, error: "not-confirmed" });
    world.advance(DAY);
    expect(await cancelSession(world.ctx, id)).toEqual({ ok: false, error: "already-started" });
    expect(lift).not.toHaveBeenCalled();
  });

  it("checks the cutoff again after waiting for the ledger", async () => {
    const world = testWorld();
    const id = await booked(world);
    const { payments } = world.ctx.ports;
    const read = payments.readReceipt.bind(payments);
    vi.spyOn(payments, "readReceipt").mockImplementationOnce((key) => {
      world.advance(DAY);
      return read(key);
    });
    expect(await cancelSession(world.ctx, id)).toEqual({ ok: false, error: "already-started" });
    expect(standInState(world)).toEqual(["held"]);
  });

  it("does not release a cancelled session while the booking still says confirmed", async () => {
    const world = testWorld();
    const id = await booked(world);
    const { payments, store } = world.ctx.ports;
    const [payment] = await store.list("payment");
    await payments.lift(payment.id);
    world.advance(DAY + 30);
    const release = vi.spyOn(payments, "release");
    expect(await markSessionHeld(world.ctx, id)).toEqual({ ok: false, error: "not-confirmed" });
    expect(release).not.toHaveBeenCalled();
    expect(await store.get("session", id)).toMatchObject({ state: "cancelled" });
  });

  it("ignores a premature release and leaves the booking untouched when the ledger is offline", async () => {
    const world = testWorld();
    const id = await booked(world);
    const { payments, store } = world.ctx.ports;
    const [payment] = await store.list("payment");
    vi.spyOn(payments, "readReceipt")
      .mockResolvedValueOnce({ key: payment.id, amountCents: payment.amountCents, state: "released", standIn: true })
      .mockRejectedValue(new Error("offline"));
    expect(await mySession(world.ctx, id)).toMatchObject({ value: { phase: "upcoming", payment } });
    expect(await mySession(world.ctx, id)).toMatchObject({ value: { phase: "upcoming", payment } });
    expect(await cancelSession(world.ctx, id)).toEqual({ ok: false, error: "not-confirmed" });
    expect(await store.get("payment", payment.id)).toEqual(payment);
    expect(standInState(world)).toEqual(["held"]);
  });

  it("rejects an array masquerading as a stored session state", async () => {
    const world = testWorld();
    const id = await booked(world);
    const { store } = world.ctx.ports;
    const [session] = await store.list("session");
    await store.put("session", { ...session, state: JSON.parse('["confirmed"]') });
    expect(await mySession(world.ctx, id)).toEqual({ ok: false, error: "not-yours" });
  });
});

describe.each([
  { method: "lift", settle: cancelSession, target: "lifted", phase: "cancelled" },
  { method: "release", settle: markSessionHeld, target: "released", phase: "held" },
] as const)("$method a session payment", ({ method, settle, target, phase }) => {
  async function ready() {
    const world = testWorld();
    const id = await booked(world);
    if (method === "release") world.advance(DAY + 31);
    const { store, payments } = world.ctx.ports;
    const [session] = await store.list("session");
    const [payment] = await store.list("payment");
    return { world, store, payments, session, payment, run: () => settle(world.ctx, id) };
  }

  async function expectNoSettlement({ world, store, payments, session, payment, run }: Awaited<ReturnType<typeof ready>>) {
    const before = await store.get("session", session.id);
    const request = vi.spyOn(payments, method);
    expect(await run()).toMatchObject({ ok: false });
    expect(request).not.toHaveBeenCalled();
    expect(standInState(world)).toEqual(["held"]);
    expect(await store.get("session", session.id)).toEqual(before);
    expect(await store.get("payment", payment.id)).toEqual(payment);
  }

  it.each([
    { startsAt: "not-a-date" },
    { endsAt: "not-a-date" },
    { endsAt: "2026-11-15T12:15:00Z" },
    { startsAt: "2026-11-15T11:00:00Z", endsAt: "2026-11-15T11:30:00Z" },
  ])("requires the original proposal's entire interval (%j)", async (change) => {
    const fixture = await ready();
    const { store, session, world } = fixture;
    await store.put("session", { ...session, ...change });
    // A broken deadline must never allow a late cancellation or an early release.
    if (method === "lift" && change.startsAt === "not-a-date") world.advance(DAY + 1);
    if (method === "release" && change.endsAt === "not-a-date") world.advance(-DAY);
    await expectNoSettlement(fixture);
    expect(await mySession(world.ctx, session.id)).toMatchObject({ ok: true, value: { phase: "unverified", interval: null } });
  });

  it.each([
    null,
    { buyerId: "other-buyer" },
    { expertId: "other-expert" },
    { pricePerUnit: 90 },
    { state: "waiting" as const },
    { units: 3, pricePerUnit: 50 }, // Same total, different duration.
  ])("refuses settlement without a matching accepted proposal (%j)", async (change) => {
    const fixture = await ready();
    const { store } = fixture;
    const [proposal] = await store.list("proposal");
    if (change === null) await store.remove("proposal", proposal.id);
    else await store.put("proposal", { ...proposal, ...change });
    await expectNoSettlement(fixture);
  });

  it("leaves settlement pending when the current time is unknown", async () => {
    const fixture = await ready();
    const ctx = { ...fixture.world.ctx, now: () => new Date(Number.NaN) };
    await expectNoSettlement({ ...fixture, run: () => settle(ctx, fixture.session.id) });
  });

  it("recognises the same booked instants in an explicit offset", async () => {
    const { store, session, run } = await ready();
    await store.put("session", { ...session, startsAt: "2026-11-15T17:30:00+05:30", endsAt: "2026-11-15T18:00:00+05:30" });
    expect(await run()).toMatchObject({ ok: true, value: { phase, payment: { state: target } } });
  });

  it.each([
    { sessionId: "another-session" },
    { amountCents: 1 },
    { owedCents: 1 },
    { standIn: false },
    { state: "released" as const },
    { state: "lifted" as const },
  ])("refuses an inconsistent saved payment before contacting the provider (%j)", async (change) => {
    const { world, store, payments, session, payment, run } = await ready();
    const inconsistent = { ...payment, ...change };
    await store.put("payment", inconsistent);
    const request = vi.spyOn(payments, method);
    expect(await run()).toMatchObject({ ok: false });
    expect(request).not.toHaveBeenCalled();
    expect(standInState(world)).toEqual(["held"]);
    expect(await store.get("session", session.id)).toEqual(session);
    expect(await store.get("payment", payment.id)).toEqual(inconsistent);
  });

  it.each([
    { key: "another-proposal" },
    { amountCents: 1 },
    { standIn: false },
    { state: "held" as const },
  ])("leaves the booking unchanged for a mismatched receipt (%j)", async (change) => {
    const { store, payments, session, payment, run } = await ready();
    const receipt = { key: payment.id, amountCents: payment.amountCents, state: target, standIn: true, ...change };
    vi.spyOn(payments, method).mockResolvedValueOnce({ ok: true, payment: receipt });
    expect(await run()).toMatchObject({ ok: false });
    expect(await store.get("session", session.id)).toEqual(session);
    expect(await store.get("payment", payment.id)).toEqual(payment);
    expect(await run()).toMatchObject({ ok: true, value: { phase, payment: { state: target } } });
  });

  it("recovers when the provider succeeded but the local save failed", async () => {
    const { world, store, payments, session, payment, run } = await ready();
    const request = vi.spyOn(payments, method);
    vi.spyOn(store, "transaction").mockRejectedValueOnce(new Error("save failed"));
    await expect(run()).rejects.toThrow("save failed");
    expect(standInState(world)).toEqual([target]);
    expect(await store.get("session", session.id)).toEqual(session);
    expect(await store.get("payment", payment.id)).toEqual(payment);
    expect(await run()).toMatchObject({ ok: true, value: { phase, payment: { state: target } } });
    expect(standInState(world)).toEqual([target]);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("repairs a lost reply for either participant on detail open, never on a list read", async () => {
    const { world, store, payments, session, payment, run } = await ready();
    const command = payments[method].bind(payments);
    const request = vi.spyOn(payments, method).mockImplementationOnce(async (key) => {
      await command(key);
      throw new Error("lost reply");
    });
    await expect(run()).rejects.toThrow("lost reply");
    world.advance(DAY + 30);
    const read = vi.spyOn(payments, "readReceipt");
    await myEarnings(world.ctx);
    await mySessions(world.ctx);
    await as(world, "walter@example.com");
    expect(await mySession(world.ctx, session.id)).toEqual({ ok: false, error: "not-yours" });
    await as(world, "sam@example.com");
    expect(await markSessionHeld(world.ctx, session.id)).toEqual({ ok: false, error: "not-yours" });
    expect(read).not.toHaveBeenCalled();
    expect(await mySession(world.ctx, session.id)).toMatchObject({ ok: true, value: { phase, payment: { state: target } } });
    expect(await store.get("session", session.id)).toEqual({ ...session, state: phase });
    expect(await store.get("payment", payment.id)).toEqual({ ...payment, state: target });
    await as(world, "ruth@example.com");
    await mySession(world.ctx, session.id);
    expect(read).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledTimes(1);
    expect(await myEarnings(world.ctx)).toMatchObject({ value: { pendingCents: 0, paidCents: method === "release" ? 15_000 : 0 } });
  });

  it.each([null, { key: "wrong" }, { amountCents: 1 }, { standIn: false }, { state: "unknown" }])(
    "keeps detail readable and refuses to settle with an unverified ledger (%j)", async (change) => {
      const { world, store, payments, session, payment, run } = await ready();
      const receipt = { key: payment.id, amountCents: payment.amountCents, state: target, standIn: true };
      vi.spyOn(payments, "readReceipt").mockResolvedValue(change && { ...receipt, ...change } as typeof receipt);
      const request = vi.spyOn(payments, method);
      expect(await mySession(world.ctx, session.id)).toMatchObject({ ok: true, value: { session, payment } });
      expect(await run()).toMatchObject({ ok: false });
      expect(request).not.toHaveBeenCalled();
      expect(await store.get("payment", payment.id)).toEqual(payment);
    },
  );

  it("does not restore a deleted payment after a slow receipt lookup", async () => {
    const { world, store, payments, session, payment } = await ready();
    await payments[method](payment.id);
    const read = payments.readReceipt.bind(payments);
    vi.spyOn(payments, "readReceipt").mockImplementationOnce(async (key) => {
      await store.remove("payment", key);
      return read(key);
    });
    expect(await mySession(world.ctx, session.id)).toMatchObject({ ok: false });
    expect(await store.get("payment", payment.id)).toBeNull();
    expect(await store.get("session", session.id)).toEqual(session);
  });

  it("leaves a changed booking alone when its requested settlement returns", async () => {
    const { store, payments, session, payment, run } = await ready();
    const command = payments[method].bind(payments);
    const changed = { ...session, expertId: "replacement" };
    vi.spyOn(payments, method).mockImplementationOnce(async (key) => {
      await store.put("session", changed);
      return command(key);
    });
    expect(await run()).toMatchObject({ ok: false });
    expect(await store.get("session", session.id)).toEqual(changed);
    expect(await store.get("payment", payment.id)).toEqual(payment);
  });
});

describe("an expert's earnings", () => {
  it("keeps verified earnings when a completed session's time is unreadable", async () => {
    const world = testWorld();
    const id = await booked(world);
    world.advance(DAY + 31);
    const held = await markSessionHeld(world.ctx, id);
    if (!held.ok) throw new Error(held.error);
    await world.ctx.ports.store.put("session", { ...held.value.session, startsAt: "not-a-date" });
    expect(await myEarnings(world.ctx)).toMatchObject({
      ok: true,
      value: { released: [{ phase: "held", interval: null }], paidCents: 15_000, feeCents: 1_500, owedCents: 13_500, pendingCents: 0 },
    });
  });

  it("lists released sessions with price, fee and amount owed shown separately", async () => {
    const world = testWorld();
    const id = await booked(world);
    expect(await myEarnings(world.ctx)).toMatchObject({ ok: true, value: { released: [], owedCents: 0, pendingCents: 15_000 } });
    world.advance(DAY + 31);
    await markSessionHeld(world.ctx, id);
    const earnings = await myEarnings(world.ctx);
    expect(earnings).toMatchObject({ ok: true, value: { paidCents: 15_000, feeCents: 1_500, owedCents: 13_500, pendingCents: 0 } });
    expect(earnings.ok && earnings.value.released).toHaveLength(1);
    expect(earnings.ok && earnings.value.released[0]).toMatchObject({ buyerName: "Sam Ortiz", payment: { amountCents: 15_000, feeCents: 1_500, owedCents: 13_500 } });
  });

  it("counts only the acting expert's own sessions, and none for a buyer", async () => {
    const world = testWorld();
    const id = await booked(world);
    world.advance(DAY + 31);
    await markSessionHeld(world.ctx, id);
    await as(world, "sam@example.com");
    expect(await myEarnings(world.ctx)).toMatchObject({ ok: true, value: { released: [], owedCents: 0, pendingCents: 0 } });
    await as(world, "walter@example.com");
    expect(await myEarnings(world.ctx)).toMatchObject({ ok: true, value: { released: [], owedCents: 0 } });
    await signOut(world.ctx);
    expect(await myEarnings(world.ctx)).toEqual({ ok: false, error: "not-signed-in" });
  });

  it("leaves a cancelled session out", async () => {
    const world = testWorld();
    await cancelSession(world.ctx, await booked(world));
    expect(await myEarnings(world.ctx)).toMatchObject({ ok: true, value: { released: [], owedCents: 0, pendingCents: 0 } });
  });
});

describe("the try-out clock", () => {
  it("moves the product's time forward and back to the real time, and remembers across reloads", () => {
    const kv = memory();
    let real = new Date("2026-11-14T12:00:00.000Z").getTime();
    const clock = tryOutClock(kv, () => real);
    expect(clock.now().toISOString()).toBe("2026-11-14T12:00:00.000Z");
    expect(clock.offsetMinutes()).toBe(0);
    clock.advance(DAY);
    clock.advance(90);
    expect(clock.now().toISOString()).toBe("2026-11-15T13:30:00.000Z");
    expect(tryOutClock(kv, () => real).offsetMinutes()).toBe(DAY + 90);
    real += 60_000;
    expect(clock.now().toISOString()).toBe("2026-11-15T13:31:00.000Z");
    clock.reset();
    expect(clock.now().getTime()).toBe(real);
    expect(tryOutClock(kv, () => real).offsetMinutes()).toBe(0);
  });

  it("only moves forward", () => {
    const clock = tryOutClock(memory(), () => 0);
    clock.advance(-60);
    clock.advance(Number.NaN);
    expect(clock.offsetMinutes()).toBe(0);
  });
});
