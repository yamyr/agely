import { createTranslator, formatDate, formatNumber, type Locale } from "../../../site/i18n/core.js";

/**
 * Times a buyer can pick with one tap (research R16): 10:00 and 14:00 on the next three
 * weekdays, in the buyer's own time zone. Never today, so the expert has time to answer.
 */
export function suggestedTimes(now: Date): Date[] {
  const times: Date[] = [];
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let weekdays = 0;
  while (weekdays < 3) {
    day.setDate(day.getDate() + 1);
    if (day.getDay() === 0 || day.getDay() === 6) continue;
    weekdays += 1;
    for (const hour of [10, 14]) times.push(new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour));
  }
  return times;
}

/** Convert a datetime-local control's minute to UTC without rolling a skipped time forward. */
export function localMinuteToInstant(value: string): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const localAsUtc = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localAsUtc.toJSON() === `${value}:00.000Z` ? date.toISOString() : null;
}

export interface SessionInterval {
  readonly startMs: number;
  readonly endMs: number;
}

// A saved instant must have a zone. Never interpret it in the next viewer's local time.
const INSTANT = /^((?:\d{4}|[+-]\d{6})-\d{2}-\d{2})T(?:[01]\d|2[0-3]):\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i;

/** Validate both endpoints before a hold. Each unit is 15 elapsed minutes, including across DST. */
export function sessionInterval(startsAt: string, units: number): SessionInterval | null {
  if (typeof startsAt !== "string" || !Number.isSafeInteger(units) || units < 1) return null;
  const day = INSTANT.exec(startsAt)?.[1];
  // Date can normalize February 30 into March. Check the supplied day before applying its offset.
  if (!day || new Date(day).toJSON()?.split("T")[0] !== day) return null;
  const startMs = Date.parse(startsAt);
  const endMs = new Date(startMs + units * 15 * 60_000).getTime();
  return Number.isFinite(endMs) ? { startMs, endMs } : null;
}

/** "Thursday 19 November at 10:00 EST": the viewer's own time zone, named so nobody has to guess. */
export function formatWhen(instant: string | number, locale: Locale = "en"): string {
  return formatDate(new Date(instant), locale, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
}

export function lengthText(units: number, locale: Locale = "en"): string {
  const t = createTranslator(locale);
  const minutes = units * 15;
  if (minutes === 60) return t("1 hour");
  if (minutes === 120) return t("2 hours");
  if (minutes > 60 && minutes < 120) return t("1 hour {0} minutes", formatNumber(minutes - 60, locale));
  return t("{0} minutes", formatNumber(minutes, locale));
}
