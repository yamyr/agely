import { describe, expect, it } from "vitest";
import { compareStartTimes, formatWhen, lengthText, recordedInterval, sessionInterval, suggestedTimes } from "./times";

describe("session intervals", () => {
  it.each([
    ["2028-02-29T23:45Z", "2028-02-29T23:45:00.000Z", "2028-03-01T00:15:00.000Z"],
    ["2028-03-01T00:15:00.5+01:00", "2028-02-29T23:15:00.500Z", "2028-02-29T23:45:00.500Z"],
    ["2028-03-01T00:15:00+0100", "2028-02-29T23:15:00.000Z", "2028-02-29T23:45:00.000Z"],
    ["2027-03-14T01:45:00-05:00", "2027-03-14T06:45:00.000Z", "2027-03-14T07:15:00.000Z"],
    ["2027-11-07T01:45-04:00", "2027-11-07T05:45:00.000Z", "2027-11-07T06:15:00.000Z"],
    ["2027-11-07T01:45-05:00", "2027-11-07T06:45:00.000Z", "2027-11-07T07:15:00.000Z"],
  ])("measures elapsed time across calendar and clock changes for %s", (input, start, end) => {
    expect(sessionInterval(input, 2)).toEqual({ startMs: Date.parse(start), endMs: Date.parse(end) });
  });

  it("refuses missing zones, impossible wall times and dates that Date would roll forward", () => {
    for (const input of [
      "", "not-a-date", "2027-03-01", "2027-03-01T10:00:00", "2027-02-29T10:00:00Z",
      "2028-02-30T22:00:00-05:00", "2028-04-31T00:00:00+03:00", "2027-03-01T24:00Z",
      "2027-03-01T10:60:00Z", "2027-03-01T10:00:00+24:00",
    ]) {
      expect(sessionInterval(input, 1), input).toBeNull();
    }
  });

  it("checks both saved endpoints and the actual elapsed time between them", () => {
    const start = "2027-03-14T01:45:00-05:00";
    const end = "2027-03-14T03:15:00-04:00";
    expect(recordedInterval(start, end)).toEqual(sessionInterval(start, 2));
    expect(recordedInterval(start, end)).not.toBeNull();
    expect(recordedInterval(end, start)).toBeNull();
    expect(recordedInterval(start, start)).toBeNull();
    expect(recordedInterval(start, "2027-03-14T03:15:01-04:00")).toBeNull();
    expect(recordedInterval(start, "2027-03-14T05:00:00-04:00")).toBeNull();
    expect(recordedInterval("2027-02-30T10:00Z", "2027-03-02T10:30Z")).toBeNull();
    expect(recordedInterval("2027-03-02T10:00Z", "2027-02-30T10:30Z")).toBeNull();
  });

  it("sorts actual instants in either direction with unavailable dates last and stable", () => {
    const early = Date.parse("2027-01-01T20:00:00+08:00");
    const late = Date.parse("2027-01-01T13:00:00Z");
    const times = [null, late, null, early];
    expect([...times].sort((a, b) => compareStartTimes(a, b, "earliest"))).toEqual([early, late, null, null]);
    expect([...times].sort((a, b) => compareStartTimes(a, b, "latest"))).toEqual([late, early, null, null]);
    expect(compareStartTimes(null, null, "latest")).toBe(0);
    expect(compareStartTimes(early, early, "earliest")).toBe(0);
  });

  it("rejects an invalid duration or an end outside the representable time range", () => {
    for (const units of [0, -1, 0.5, 9, NaN, Infinity, Number.MAX_SAFE_INTEGER]) {
      expect(sessionInterval("2027-03-01T10:00:00.000Z", units)).toBeNull();
    }
    const lastSlot = "+275760-09-12T23:45:00.000Z";
    expect(sessionInterval(lastSlot, 1)?.endMs).toBe(Date.parse("+275760-09-13T00:00:00.000Z"));
    expect(sessionInterval(lastSlot, 2)).toBeNull();
  });
});

describe("suggested session times", () => {
  it("offers 10:00 and 14:00 on the next three weekdays, in order, all in the future", () => {
    for (const start of ["2026-11-13T09:00:00", "2026-11-14T18:30:00", "2026-11-15T23:59:00", "2026-11-18T10:00:00"]) {
      const now = new Date(start);
      const times = suggestedTimes(now);
      expect(times).toHaveLength(6);
      expect(times.map((t) => t.getHours())).toEqual([10, 14, 10, 14, 10, 14]);
      for (const t of times) {
        expect(t.getTime()).toBeGreaterThan(now.getTime());
        expect([0, 6]).not.toContain(t.getDay());
        expect(t.getMinutes() + t.getSeconds() + t.getMilliseconds()).toBe(0);
      }
      expect([...times].sort((a, b) => a.getTime() - b.getTime())).toEqual(times);
      expect(new Set(times.map((t) => t.toDateString())).size).toBe(3);
      // Never today: the expert needs time to answer.
      expect(times[0]?.toDateString()).not.toBe(now.toDateString());
    }
  });
});

describe("localized session times", () => {
  it("uses the selected language for dates and the viewer's own time zone", () => {
    const instant = "2026-11-20T15:00:00.000Z";
    expect(formatWhen(Date.parse(instant), "fr")).toBe(formatWhen(instant, "fr"));
    expect(formatWhen(instant, "fr")).toBe(new Intl.DateTimeFormat("fr-FR", {
      weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZoneName: "short",
    }).format(new Date(instant)));
  });

  it("uses the selected language for the session length", () => {
    expect(lengthText(3, "ja")).toBe("45分");
  });
});
