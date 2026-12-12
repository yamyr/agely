// Exercise the actual migrations and Worker statements in Bun's in-memory SQLite.
// The fixture only implements D1 calls used to save and retrieve bookings.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Database } from "bun:sqlite";
import { applyStoreOps, getSettlementBooking } from "../src/store.ts";

const db = new Database(":memory:");
const migrate = (file) => db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"));
const store = {
  prepare(sql) {
    const statement = db.query(sql);
    return {
      bind: (...args) => ({
        first: () => statement.get(...args),
        all: () => ({ results: statement.all(...args) }),
        run: () => statement.run(...args),
      }),
    };
  },
  batch: db.transaction((statements) => statements.map((s) => s.run())),
};
function slot(id, startsAt, endsAt, expertId = "ruth") {
  return { id, expertId, buyerId: "sam", state: "confirmed", startsAt, endsAt };
}
const save = (...sessions) => applyStoreOps({ DB: store }, sessions.map((entity) => ({
  op: "put", kind: "session", entity,
})), "sam", true);
const ok = { ok: true };
const conflict = { ok: false, status: 409, error: "time-taken" };

try {
  migrate("0001_init.sql");
  const legacy = slot("legacy", "2027-01-10T11:00:00.0009+0100", "2027-01-10T11:30:00.0009+0100");
  const unreadable = slot("unknown", "invalid", "invalid", "dev");
  for (const s of [legacy, unreadable]) {
    db.query(`INSERT INTO entities(kind,id,expert_id,state,starts_at,ends_at,data,updated_at)
              VALUES('session',?,?,'confirmed',?,?,?,'original')`)
      .run(s.id, s.expertId, s.startsAt, s.endsAt, JSON.stringify(s));
  }
  migrate("0002_session_calendar.sql");

  const read = (id) => db.query("SELECT data, updated_at, start_ms, end_ms FROM entities WHERE id = ?").get(id);
  const adjacent = slot("a", "2027-01-10T10:30Z", "2027-01-10T11:00Z");
  const overlap = slot("b", "2027-01-10T10:45Z", "2027-01-10T11:15Z");
  assert.deepEqual(await save(slot("c", "2027-01-10T10:15Z", "2027-01-10T10:30Z")), conflict);
  assert.deepEqual(await save(adjacent, overlap), conflict);
  assert.equal(read("a"), null);
  assert.equal(read("legacy").start_ms, null);
  assert.deepEqual(await save(adjacent), ok);
  assert.deepEqual(read("legacy"), {
    data: JSON.stringify(legacy), updated_at: "original",
    start_ms: Date.parse(legacy.startsAt), end_ms: Date.parse(legacy.endsAt),
  });
  assert.deepEqual(await save(adjacent), ok);
  assert.deepEqual(await save({ ...adjacent, state: "cancelled" }, overlap), ok);

  const other = { ...adjacent, expertId: "dev", id: "other" };
  assert.deepEqual(await save(other), { ok: false, status: 409, error: "calendar-unverified" });
  assert.deepEqual(await save({ ...unreadable, state: "cancelled" }, other), ok);

  const waiting = {
    id: "pending", briefId: "brief", buyerId: "sam", expertId: "ruth",
    startsAt: "2027-01-11T10:00Z", units: 2, pricePerUnit: 75, state: "waiting",
  };
  const proposalPut = (entity) => ({ op: "put", kind: "proposal", entity });
  const decide = (state) => ({ ...proposalPut({ ...waiting, state }), ifWaiting: true });
  const write = (ops) => applyStoreOps({ DB: store, now: () => Date.parse("2026-12-07T12:00Z") }, ops, "ruth", false);
  const stale = { ok: false, status: 409, error: "not-waiting" };
  assert.deepEqual(await write([proposalPut(waiting)]), ok);
  // The migration must protect preexisting proposals without rewriting them.
  migrate("0003_proposal_decisions.sql");
  for (const change of [
    { buyerId: "other" }, { expertId: "other" }, { briefId: "different" },
    { pricePerUnit: 50 }, { units: 3 }, { startsAt: "2027-01-11T11:00Z" },
  ]) {
    assert.deepEqual(await write([proposalPut({ ...waiting, ...change }), decide("accepted")]), stale);
    assert.deepEqual(JSON.parse(read(waiting.id).data), waiting);
  }
  assert.deepEqual(await write([decide("withdrawn")]), ok);
  // Even a valid earlier session write must roll back on a late decision.
  const lost = slot("lost", "2027-01-12T10:00Z", "2027-01-12T10:30Z");
  assert.deepEqual(await write([{ op: "put", kind: "session", entity: lost }, decide("accepted")]), stale);
  assert.equal(read(lost.id), null);
  assert.deepEqual(JSON.parse(read(waiting.id).data), { ...waiting, state: "withdrawn" });
  assert.deepEqual(await write([{ op: "remove", kind: "proposal", id: waiting.id }, decide("declined")]), stale);
  assert.deepEqual(JSON.parse(read(waiting.id).data), { ...waiting, state: "withdrawn" });

  // Older clients send ordinary writes. Even replaying the same decision must
  // abort its batch so a stale client cannot attach a second booking.
  const winner = read(waiting.id);
  migrate("0004_final_proposals.sql");
  const removeProposal = (id) => ({ op: "remove", kind: "proposal", id });
  for (const late of [
    proposalPut({ ...waiting, state: "accepted" }), proposalPut(waiting),
    proposalPut({ ...waiting, state: "withdrawn" }), removeProposal(waiting.id),
  ]) {
    assert.deepEqual(await write([{ op: "put", kind: "session", entity: lost }, late]), stale);
    assert.equal(read(lost.id), null);
    assert.deepEqual(read(waiting.id), winner);
  }
  const pending = { ...waiting, id: "removable" };
  assert.deepEqual(await write([proposalPut(pending)]), ok);
  assert.deepEqual(await write([removeProposal(pending.id)]), ok);
  assert.equal(read(pending.id), null);
  const ordinary = { ...waiting, id: "ordinary" };
  assert.deepEqual(await write([proposalPut(ordinary)]), ok);
  assert.deepEqual(await write([proposalPut({ ...ordinary, state: "accepted" })]), ok);
  assert.deepEqual(await write([proposalPut({ ...ordinary, state: "withdrawn" })]), stale);
  // A stale index must not reopen a decision still present in the saved document.
  db.query("UPDATE entities SET state = 'waiting' WHERE kind = 'proposal' AND id = ?").run(ordinary.id);
  assert.deepEqual(await write([proposalPut(ordinary)]), stale);
  assert.deepEqual(await write([removeProposal(ordinary.id)]), stale);
  assert.deepEqual(JSON.parse(read(ordinary.id).data), { ...ordinary, state: "accepted" });

  const damaged = { ...waiting, id: "damaged", startsAt: "invalid" };
  assert.deepEqual(await write([proposalPut(damaged)]), ok);
  assert.deepEqual(await write([{ ...proposalPut({ ...damaged, state: "declined" }), ifWaiting: true }]), ok);
  assert.deepEqual(JSON.parse(read(damaged.id).data), { ...damaged, state: "declined" });

  // Use the indexed projection of proposalId to find a single session across entity kinds.
  const proposal = { id: "p", buyerId: "sam", expertId: "ruth", state: "accepted" };
  const session = { ...slot("booking", "2027-01-11T10:00Z", "2027-01-11T10:30Z"), proposalId: "p" };
  const payment = { id: "p", sessionId: session.id, state: "held" };
  const booking = () => getSettlementBooking({ DB: store }, "p", "sam");
  assert.deepEqual(await applyStoreOps({ DB: store }, [
    { op: "put", kind: "proposal", entity: proposal },
    { op: "put", kind: "session", entity: session },
    { op: "put", kind: "payment", entity: payment },
  ], "sam", true), ok);
  assert.deepEqual(await booking(), { proposal, session, payment });
  assert.deepEqual(await save({ ...session, id: "older", state: "cancelled" }), ok);
  assert.equal(await booking(), null);
  db.exec("DELETE FROM entities WHERE kind = 'session' AND id = 'older'");
  assert.deepEqual(await booking(), { proposal, session, payment });
  db.exec("UPDATE entities SET data = '{' WHERE kind = 'payment' AND id = 'p'");
  assert.equal(await booking(), null);
} finally {
  db.close();
}
