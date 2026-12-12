// Used by the static simulator and the browser app. Keep this module DOM-free.
export function priceRangeIssue(range) {
  if (!Number.isSafeInteger(range?.min) || !Number.isSafeInteger(range.max)) return "whole-dollars";
  if (range.min < 1 || range.max < 1) return "positive";
  if (range.min > range.max) return "order";
  return null;
}

/** Validate both inputs before taking the intersection. Clipping can hide a bad endpoint. */
export function overlap(a, b) {
  if (priceRangeIssue(a) || priceRangeIssue(b)) return null;
  const min = Math.max(a.min, b.min);
  const max = Math.min(a.max, b.max);
  return min <= max ? { min, max } : null;
}

// Half-up rounding to thousandths uses (2000 * part + whole) / (2 * whole).
// The largest denominator before rounding is twice the wider inclusive span.
const MAX_FAST_SPAN = Math.floor(Number.MAX_SAFE_INTEGER / (2 * 2001));

function exactThousandths(part, whole) {
  return Number((2000n * part + whole) / (2n * whole));
}

/** Score the share of the expert's prices inside the budget (70%) and midpoint proximity (30%). */
export function priceFitScore(expert, budget, shared) {
  if (priceRangeIssue(expert) || priceRangeIssue(budget) || priceRangeIssue(shared)
    || shared.min !== Math.max(expert.min, budget.min)
    || shared.max !== Math.min(expert.max, budget.max)) return 0;

  const expertSpan = expert.max - expert.min + 1;
  const sharedSpan = shared.max - shared.min + 1;
  const wider = Math.max(expertSpan, budget.max - budget.min + 1);
  const twiceSpan = 2 * wider;
  // Subtract endpoints before adding. Sums of large dollar amounts can lose a dollar.
  const distance = Math.abs((expert.min - budget.min) + (expert.max - budget.max));

  let inside;
  let midpoint;
  if (wider <= MAX_FAST_SPAN) {
    inside = Math.round((sharedSpan * 1000) / expertSpan);
    midpoint = Math.round(((twiceSpan - distance) * 1000) / twiceSpan);
  } else {
    const scale = BigInt(twiceSpan);
    inside = exactThousandths(BigInt(sharedSpan), BigInt(expertSpan));
    midpoint = exactThousandths(scale - BigInt(distance), scale);
  }
  return Math.round((70 * inside + 30 * midpoint) / 100);
}
