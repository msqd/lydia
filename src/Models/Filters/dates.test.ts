import { afterEach, describe, expect, it } from "vitest";
import { formatLocalDateTime, formatLocalISO, localToday, parseLocalDateTime, parseLocalDay } from "./dates";

const originalTimeZone = process.env.TZ;

afterEach(() => {
  process.env.TZ = originalTimeZone;
});

describe("parseLocalDay", () => {
  it.each(["America/New_York", "Pacific/Kiritimati", "UTC"])("reads a day as local midnight in %s", (zone) => {
    process.env.TZ = zone;

    const parsed = parseLocalDay("2025-05-05");

    expect([parsed?.getFullYear(), parsed?.getMonth(), parsed?.getDate(), parsed?.getHours()]).toEqual([2025, 4, 5, 0]);
  });

  it.each(["", "not a date", "2025-5-5", "2025-02-30", "2025-13-01", "2025-05-05T10:00:00"])(
    "answers undefined for %j",
    (value) => {
      expect(parseLocalDay(value)).toBeUndefined();
    },
  );
});

describe("localToday", () => {
  it("is the local calendar day, not the UTC one", () => {
    process.env.TZ = "America/New_York";
    // 02:00 UTC on the 6th is still the evening of the 5th in New York.
    expect(localToday(new Date("2025-05-06T02:00:00Z"))).toBe("2025-05-05");

    process.env.TZ = "Pacific/Kiritimati";
    // 22:00 UTC on the 5th is already the 6th in UTC+14.
    expect(localToday(new Date("2025-05-05T22:00:00Z"))).toBe("2025-05-06");
  });

  it("defaults to the current time", () => {
    expect(localToday()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("parseLocalDateTime", () => {
  it("reads a date and time as local time", () => {
    process.env.TZ = "America/New_York";

    const parsed = parseLocalDateTime("2026-12-05T14:30");

    expect(parsed?.toISOString()).toBe("2026-12-05T19:30:00.000Z");
  });

  it("accepts seconds", () => {
    expect(parseLocalDateTime("2026-12-05T14:30:15")).toEqual(parseLocalDateTime("2026-12-05T14:30"));
  });

  it.each([
    "",
    "2026-12-05",
    "2026-12-05T14",
    "2026-02-30T10:00",
    "2026-12-05T24:00",
    "2026-12-05T14:60",
    "2026-12-05T14:75",
  ])("answers undefined for %j", (value) => {
    expect(parseLocalDateTime(value)).toBeUndefined();
  });
});

describe("formatLocalDateTime", () => {
  it("is the local date and time, not the UTC one", () => {
    process.env.TZ = "America/New_York";

    expect(formatLocalDateTime(new Date("2026-12-06T02:05:00Z"))).toBe("2026-12-05T21:05");
  });
});

describe("formatLocalISO", () => {
  it.each([
    ["Europe/Paris", "2026-12-05T13:00:00Z", "2026-12-05T14:00:00+01:00"],
    ["Europe/Paris", "2026-07-05T12:00:00Z", "2026-07-05T14:00:00+02:00"],
    ["America/New_York", "2026-12-05T13:00:00Z", "2026-12-05T08:00:00-05:00"],
    ["Asia/Kolkata", "2026-12-05T13:00:00Z", "2026-12-05T18:30:00+05:30"],
    ["UTC", "2026-12-05T13:00:00Z", "2026-12-05T13:00:00+00:00"],
  ])("writes the offset of %s at %s", (zone, instant, expected) => {
    process.env.TZ = zone;

    expect(formatLocalISO(new Date(instant))).toBe(expected);
  });
});
