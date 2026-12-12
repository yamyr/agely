import { describe, expect, it } from "vitest";
import { memory } from "./kv";
import { makeStandInPayments, PAYMENTS_KEY } from "./payments";

describe("stand-in payment receipt reads", () => {
  it("returns only valid local stand-in receipts and does not write", async () => {
    const kv = memory();
    kv.setItem(PAYMENTS_KEY, JSON.stringify({
      good: { key: "good", amountCents: 1500, state: "released", standIn: true, private: "discard" },
      remote: { key: "remote", amountCents: 1500, state: "held", standIn: false },
      invalid: { key: "invalid", amountCents: 0, state: "held", standIn: true },
    }));
    const before = kv.getItem(PAYMENTS_KEY);
    const payments = makeStandInPayments(kv);

    expect(await payments.readReceipt("good")).toEqual({ key: "good", amountCents: 1500, state: "released", standIn: true });
    expect(await payments.readReceipt("remote")).toBeNull();
    expect(await payments.readReceipt("invalid")).toBeNull();
    expect(await payments.readReceipt("missing")).toBeNull();
    expect(kv.getItem(PAYMENTS_KEY)).toBe(before);
  });

  it.each(["{", "null", "[]", "false", '{"k":null}'])("preserves an unreadable ledger or existing receipt (%s)", async (raw) => {
    const kv = memory();
    kv.setItem(PAYMENTS_KEY, raw);
    const payments = makeStandInPayments(kv);
    expect(await payments.readReceipt("k")).toBeNull();
    expect(await payments.hold("k", 100)).toEqual({ ok: false, error: "unavailable" });
    expect(await payments.lift("k")).toEqual({ ok: false, error: "not-held" });
    expect(kv.getItem(PAYMENTS_KEY)).toBe(raw);
  });

  it("does not settle malformed local receipt rows", async () => {
    const kv = memory();
    kv.setItem(PAYMENTS_KEY, JSON.stringify({
      wrongKey: { key: "someone-else", amountCents: 100, state: "held", standIn: true },
      wrongOrigin: { key: "wrongOrigin", amountCents: 100, state: "held", standIn: false },
      badAmount: { key: "badAmount", amountCents: 0, state: "held", standIn: true },
      badState: { key: "badState", amountCents: 100, state: "pending", standIn: true },
    }));
    const before = kv.getItem(PAYMENTS_KEY);
    const payments = makeStandInPayments(kv);

    for (const key of ["wrongKey", "wrongOrigin", "badAmount", "badState"]) {
      expect(await payments.release(key)).toEqual({ ok: false, error: "not-held" });
      expect(await payments.lift(key)).toEqual({ ok: false, error: "not-held" });
    }
    expect(kv.getItem(PAYMENTS_KEY)).toBe(before);
  });
});
