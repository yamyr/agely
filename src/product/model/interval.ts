export interface SessionInterval {
  readonly startMs: number;
  readonly endMs: number;
}

// A saved instant must have a zone. Never interpret it in the next viewer's local time.
const INSTANT = /^((?:\d{4}|[+-]\d{6})-\d{2}-\d{2})T(?:[01]\d|2[0-3]):\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i;

const UNIT_MS = 15 * 60_000;

export const validSessionLength = (units: number): boolean => Number.isInteger(units) && units >= 1 && units <= 8;

function instantMs(value: string): number | null {
  if (typeof value !== "string") return null;
  const day = INSTANT.exec(value)?.[1];
  // Date can normalize February 30 into March. Check the supplied day before applying its offset.
  if (!day || new Date(day).toJSON()?.split("T")[0] !== day) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** Validate both endpoints before a hold. Each unit is 15 elapsed minutes, including across DST. */
export function sessionInterval(startsAt: string, units: number): SessionInterval | null {
  const startMs = instantMs(startsAt);
  if (startMs === null || !validSessionLength(units)) return null;
  const endMs = new Date(startMs + units * UNIT_MS).getTime();
  return Number.isFinite(endMs) ? { startMs, endMs } : null;
}

/** A saved session has two independent timestamps. Neither may be inferred for settlement. */
export function recordedInterval(startsAt: string, endsAt: string): SessionInterval | null {
  const startMs = instantMs(startsAt);
  const endMs = instantMs(endsAt);
  if (startMs === null || endMs === null || !validSessionLength((endMs - startMs) / UNIT_MS)) return null;
  return { startMs, endMs };
}

/** Keep unavailable times last in either order and preserve their relative order. */
export function compareStartTimes(a: number | null, b: number | null, first: "earliest" | "latest"): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return first === "earliest" ? a - b : b - a;
}
