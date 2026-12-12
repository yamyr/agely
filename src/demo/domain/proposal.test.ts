import { describe, expect, it } from "vitest";
import { proposalTotal, validateProposal } from "./proposal";

const OVERLAP = { min: 60, max: 90 };

describe("proposalTotal", () => {
  it("multiplies units by the price per unit", () => {
    expect(proposalTotal(2, 75)).toBe(150);
    expect(proposalTotal(4, 60)).toBe(240);
  });

  it.each([1, 2, 3, 4])("accepts only exactly representable totals for %i units", (units) => {
    const price = Math.floor(Number.MAX_SAFE_INTEGER / units);
    expect(proposalTotal(units, price)).toBe(units * price);
    expect(proposalTotal(units, price + 1)).toBeNull();
  });
});

describe("validateProposal", () => {
  it.each([0, 1.5, 5])("rejects %s units outside the four session lengths", (units) => {
    expect(validateProposal({ units, pricePerUnit: 75 }, OVERLAP)).toEqual({
      ok: false, message: "Choose a length between 15 and 60 minutes.",
    });
  });

  it("accepts prices inside the shared range, inclusive", () => {
    for (const pricePerUnit of [60, 75, 90]) {
      expect(validateProposal({ units: 2, pricePerUnit }, OVERLAP)).toEqual({ ok: true, total: 2 * pricePerUnit });
    }
  });

  it("flags a price outside the shared range and names the range", () => {
    const result = validateProposal({ units: 2, pricePerUnit: 95 }, OVERLAP);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/\$95.*\$60–\$90/);
  });

  it.each([0, -10, 70.5, Number.NaN])("rejects %s as not a whole-dollar price", (price) => {
    const result = validateProposal({ units: 2, pricePerUnit: price }, OVERLAP);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/whole-dollar/);
  });
});
