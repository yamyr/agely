import { describe, expect, it } from "vitest";
import { FEE_PERCENT, feeCents, formatCents, owedCents, sessionTotalCents, trySessionTotalCents } from "./money";

describe("money", () => {
  it("totals a session in cents from whole-dollar prices per 15 minutes", () => {
    expect(sessionTotalCents(2, 75)).toBe(15_000);
    expect(sessionTotalCents(1, 65)).toBe(6_500);
  });

  it("refuses units and prices that are not positive whole numbers", () => {
    for (const [units, price] of [[0, 75], [1.5, 75], [2, 0], [2, 74.5], [-1, 75], [1, NaN], [1, Infinity], [1, Number.MAX_SAFE_INTEGER + 1]] as const) {
      expect(() => sessionTotalCents(units, price)).toThrow(RangeError);
      expect(trySessionTotalCents(units, price)).toBeNull();
    }
  });

  it("refuses totals that cannot be represented safely in cents, even for safe whole-dollar prices", () => {
    const price = 11_258_999_068_426;
    expect(sessionTotalCents(8, price)).toBe(9_007_199_254_740_800);
    expect(() => sessionTotalCents(8, price + 1)).toThrow(RangeError);
    expect(trySessionTotalCents(8, price + 1)).toBeNull();
    expect(trySessionTotalCents(1, price + 1)).toBe(1_125_899_906_842_700);
  });

  it("takes a 10% fee, rounded half up to the cent", () => {
    expect(FEE_PERCENT).toBe(10);
    expect(feeCents(15_000)).toBe(1_500);
    expect(feeCents(6_500)).toBe(650);
    expect(feeCents(6_505)).toBe(651); // 650.5 rounds up
    expect(feeCents(6_504)).toBe(650);
  });

  it("never loses a cent between the fee and what is owed", () => {
    for (let cents = 1; cents <= 20_000; cents += 37) {
      expect(feeCents(cents) + owedCents(cents)).toBe(cents);
    }
  });

  it("rounds half up without losing precision near the largest safe cent amount", () => {
    const halfway = 9_007_199_254_740_975;
    expect(feeCents(halfway - 1)).toBe(900_719_925_474_097);
    expect(feeCents(halfway)).toBe(900_719_925_474_098);
    expect(feeCents(Number.MAX_SAFE_INTEGER)).toBe(900_719_925_474_099);
    for (const amount of [halfway - 1, halfway, halfway + 1, Number.MAX_SAFE_INTEGER]) {
      expect(feeCents(amount) + owedCents(amount)).toBe(amount);
    }
  });

  it("refuses unsafe amounts before calculating the fee or earnings", () => {
    const unsafe = Number.MAX_SAFE_INTEGER + 1;
    expect(() => feeCents(unsafe)).toThrow(RangeError);
    expect(() => owedCents(unsafe)).toThrow(RangeError);
  });

  it("formats cents as dollars, showing cents only when there are some", () => {
    expect(formatCents(0)).toBe("$0");
    expect(formatCents(-1)).toBe("-$0.01");
    expect(formatCents(15_000)).toBe("$150");
    expect(formatCents(13_500)).toBe("$135");
    expect(formatCents(5_850)).toBe("$58.50");
    expect(formatCents(123_456)).toBe("$1,234.56");
  });

  it("keeps the last cent of a large amount in each locale", () => {
    expect(formatCents(Number.MAX_SAFE_INTEGER)).toBe("$90,071,992,547,409.91");
    expect(formatCents(-Number.MAX_SAFE_INTEGER, "de")).toBe("-90.071.992.547.409,91\u00a0$");
  });

  it("formats the same USD amount using the selected locale", () => {
    expect(formatCents(5_850, "de")).toBe("58,50\u00a0$");
  });
});
