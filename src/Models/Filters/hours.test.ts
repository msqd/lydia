import { afterEach, describe, expect, it } from "vitest";
import { nextHour, startOfHour } from "./hours";

describe("startOfHour and nextHour", () => {
  const originalTimeZone = process.env.TZ;

  afterEach(() => {
    process.env.TZ = originalTimeZone;
  });

  it.each([
    // Lord Howe goes back from 02:00 (+11:00) to 01:30 (+10:30): 01:30 to 02:00 repeats.
    ["Australia/Lord_Howe", "2026-04-04T15:00:10Z", "2026-04-04T14:00:00.000Z", "2026-04-04T15:30:00.000Z"],
    // Lord Howe goes forward from 02:00 (+10:30) to 02:30 (+11:00).
    ["Australia/Lord_Howe", "2026-10-03T15:36:00Z", "2026-10-03T14:30:00.000Z", "2026-10-03T16:00:00.000Z"],
    // Chatham goes back from 03:45 (+13:45) to 02:45 (+12:45): the second 03:00 is the next hour.
    ["Pacific/Chatham", "2026-04-04T14:02:25Z", "2026-04-04T13:15:00.000Z", "2026-04-04T14:15:00.000Z"],
    // Paris and New York, in either occurrence of their repeated hour.
    ["Europe/Paris", "2026-10-25T00:37:00Z", "2026-10-25T00:00:00.000Z", "2026-10-25T01:00:00.000Z"],
    ["Europe/Paris", "2026-10-25T01:37:00Z", "2026-10-25T01:00:00.000Z", "2026-10-25T02:00:00.000Z"],
    ["America/New_York", "2026-11-01T05:37:00Z", "2026-11-01T05:00:00.000Z", "2026-11-01T06:00:00.000Z"],
    ["America/New_York", "2026-11-01T06:37:00Z", "2026-11-01T06:00:00.000Z", "2026-11-01T07:00:00.000Z"],
    ["Europe/Paris", "2026-12-05T13:37:12.345Z", "2026-12-05T13:00:00.000Z", "2026-12-05T14:00:00.000Z"],
  ])("in %s at %s, the hour starts at %s and the next one at %s", (zone, instant, start, next) => {
    process.env.TZ = zone;

    expect(startOfHour(new Date(instant)).toISOString()).toBe(start);
    expect(nextHour(new Date(instant)).toISOString()).toBe(next);
  });

  it("answers an invalid date for an invalid date", () => {
    expect(startOfHour(new Date(Number.NaN)).getTime()).toBeNaN();
    expect(nextHour(new Date(Number.NaN)).getTime()).toBeNaN();
  });

  it("keeps an instant that is on the hour", () => {
    process.env.TZ = "Australia/Lord_Howe";

    expect(startOfHour(new Date("2026-04-04T15:30:00Z")).toISOString()).toBe("2026-04-04T15:30:00.000Z");
  });
});
