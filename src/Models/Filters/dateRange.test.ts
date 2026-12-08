import { afterEach, describe, expect, it } from "vitest";
import { resolveDateRange } from "./dateRange";

const originalTimeZone = process.env.TZ;

afterEach(() => {
  process.env.TZ = originalTimeZone;
});

describe("resolveDateRange", () => {
  describe("a preset", () => {
    it.each([
      ["1h", "2026-12-05T13:37:12+01:00"],
      ["24h", "2026-12-04T14:37:12+01:00"],
      ["7d", "2026-11-28T14:37:12+01:00"],
      ["30d", "2026-11-05T14:37:12+01:00"],
    ] as const)("ends at the exact instant and starts %s before it", (preset, from) => {
      process.env.TZ = "Europe/Paris";

      expect(resolveDateRange({ preset }, new Date("2026-12-05T13:37:12Z"))).toStrictEqual({
        from,
        to: "2026-12-05T14:37:12+01:00",
      });
    });

    it("ignores the stored inputs", () => {
      process.env.TZ = "Europe/Paris";

      expect(
        resolveDateRange(
          { preset: "1h", startDate: "2020-01-01", endDate: "2020-01-02" },
          new Date("2026-12-05T13:00:00Z"),
        ),
      ).toStrictEqual({ from: "2026-12-05T13:00:00+01:00", to: "2026-12-05T14:00:00+01:00" });
    });

    it("defaults to the current time", () => {
      const { from, to } = resolveDateRange({ preset: "1h" });

      expect(Date.parse(to as string) - Date.parse(from as string)).toBe(3_600_000);
      expect(Math.abs(Date.parse(to as string) - Date.now())).toBeLessThan(5_000);
    });

    it("counts 24 h as elapsed hours over the spring change", () => {
      process.env.TZ = "Europe/Paris";

      expect(resolveDateRange({ preset: "24h" }, new Date("2026-03-29T10:00:00Z"))).toStrictEqual({
        from: "2026-03-28T11:00:00+01:00",
        to: "2026-03-29T12:00:00+02:00",
      });
    });

    it("counts 7 d as calendar days, keeping the wall-clock time over the spring change", () => {
      process.env.TZ = "Europe/Paris";

      expect(resolveDateRange({ preset: "7d" }, new Date("2026-03-30T10:30:00Z"))).toStrictEqual({
        from: "2026-03-23T12:30:00+01:00",
        to: "2026-03-30T12:30:00+02:00",
      });
    });

    it("counts 24 h as elapsed hours over the autumn change", () => {
      process.env.TZ = "Europe/Paris";

      expect(resolveDateRange({ preset: "24h" }, new Date("2026-10-25T10:00:00Z"))).toStrictEqual({
        from: "2026-10-24T12:00:00+02:00",
        to: "2026-10-25T11:00:00+01:00",
      });
    });
  });

  describe("stored bounds", () => {
    it("returns a stored from and to over the floored inputs, for a custom range", () => {
      process.env.TZ = "Europe/Paris";

      expect(
        resolveDateRange({
          preset: "custom",
          startDate: "2026-12-05T00:00",
          endDate: "2026-12-05T01:00",
          from: "2026-12-05T00:30:00+01:00",
          to: "2026-12-05T01:30:00+01:00",
        }),
      ).toStrictEqual({ from: "2026-12-05T00:30:00+01:00", to: "2026-12-05T01:30:00+01:00" });
    });

    it("keeps the stored span of a day-precision range that began as 24 h, instead of the floored days", () => {
      process.env.TZ = "Europe/Paris";

      expect(
        resolveDateRange({
          preset: "custom",
          startDate: "2026-12-04",
          endDate: "2026-12-05",
          from: "2026-12-04T01:30:00+01:00",
          to: "2026-12-05T01:30:00+01:00",
        }),
      ).toStrictEqual({ from: "2026-12-04T01:30:00+01:00", to: "2026-12-05T01:30:00+01:00" });
    });

    it("resolves the repeated hour of a DST fall-back", () => {
      process.env.TZ = "Europe/Paris";

      expect(
        resolveDateRange({
          preset: "custom",
          startDate: "2026-10-25T02:00",
          endDate: "2026-10-25T02:00",
          from: "2026-10-25T02:37:00+02:00",
          to: "2026-10-25T02:37:00+01:00",
        }),
      ).toStrictEqual({ from: "2026-10-25T02:37:00+02:00", to: "2026-10-25T02:37:00+01:00" });
    });

    it.each([
      ["a bare number", "1", "2"],
      ["a long date", "December 17, 1995", "December 18, 1995"],
      ["a date-time without an offset", "2026-12-05T10:30:00", "2026-12-05T11:30:00"],
      ["a date without a time", "2026-12-05", "2026-12-06"],
      ["a year below 1000", "0999-01-01T00:00:00+00:00", "0999-01-02T00:00:00+00:00"],
      ["a year beyond 9999", "10000-01-01T00:00:00+00:00", "10000-01-02T00:00:00+00:00"],
      ["a local year below 1000 from a valid UTC year", "1000-01-01T00:00:00+00:00", "1000-01-02T00:00:00+00:00"],
      ["less than a second apart, so equal as returned", "2026-12-05T10:00:00Z", "2026-12-05T10:00:00.001Z"],
      ["on a day that does not exist", "2026-02-30T10:00:00Z", "2026-03-03T10:00:00Z"],
      ["on a day that does not exist, with an offset", "2026-02-30T10:00:00+01:00", "2026-03-03T10:00:00+01:00"],
      ["at hour 24", "2026-02-28T10:00:00Z", "2026-02-28T24:00:00Z"],
    ])("falls back to the inputs for stored bounds that are %s", (_name, from, to) => {
      process.env.TZ = "America/New_York";

      expect(
        resolveDateRange({ preset: "custom", startDate: "2026-12-05T08:00", endDate: "2026-12-05T09:00", from, to }),
      ).toStrictEqual({ from: "2026-12-05T08:00:00-05:00", to: "2026-12-05T09:00:00-05:00" });
    });

    it.each([
      ["with an offset and seconds", "2026-12-05T10:30:00+01:00", "2026-12-05T11:30:00+01:00"],
      ["without seconds", "2026-12-05T10:30+01:00", "2026-12-05T11:30+01:00"],
      ["with milliseconds", "2026-12-05T10:30:00.000+01:00", "2026-12-05T11:30:00.000+01:00"],
      ["in UTC as Z", "2026-12-05T09:30:00Z", "2026-12-05T10:30:00Z"],
      ["in another zone's offset", "2026-12-05T04:30:00-05:00", "2026-12-05T05:30:00-05:00"],
      ["in a 45-minute offset", "2026-12-05T15:15:00+05:45", "2026-12-05T16:15:00+05:45"],
    ])("reads stored bounds %s, written in the local offset", (_name, from, to) => {
      process.env.TZ = "Europe/Paris";

      expect(resolveDateRange({ preset: "custom", from, to })).toStrictEqual({
        from: "2026-12-05T10:30:00+01:00",
        to: "2026-12-05T11:30:00+01:00",
      });
    });

    it("keeps stored bounds that differ once written to the second", () => {
      process.env.TZ = "Europe/Paris";

      expect(
        resolveDateRange({ preset: "custom", from: "2026-12-05T10:00:00.999Z", to: "2026-12-05T10:00:01Z" }),
      ).toStrictEqual({ from: "2026-12-05T11:00:00+01:00", to: "2026-12-05T11:00:01+01:00" });
    });

    it("returns nothing for stored bounds less than a second apart and no inputs", () => {
      expect(
        resolveDateRange({ preset: "custom", from: "2026-12-05T10:00:00Z", to: "2026-12-05T10:00:00.001Z" }),
      ).toStrictEqual({});
    });

    it("does not cap a stored range in the future", () => {
      process.env.TZ = "Europe/Paris";

      expect(
        resolveDateRange(
          { preset: "custom", from: "2099-01-01T00:00:00+01:00", to: "2099-01-02T00:00:00+01:00" },
          new Date("2026-12-05T13:00:00Z"),
        ),
      ).toStrictEqual({ from: "2099-01-01T00:00:00+01:00", to: "2099-01-02T00:00:00+01:00" });
    });

    it("lets a preset key win over stored bounds", () => {
      expect(
        resolveDateRange(
          { preset: "1h", from: "2020-01-01T00:00:00+00:00", to: "2020-01-02T00:00:00+00:00" },
          new Date("2026-12-05T13:00:00Z"),
        ),
      ).toStrictEqual({ from: "2026-12-05T12:00:00+00:00", to: "2026-12-05T13:00:00+00:00" });
    });

    it.each([
      ["a reversed pair", "2026-12-05T11:30:00+00:00", "2026-12-05T10:30:00+00:00"],
      ["an empty pair", "2026-12-05T10:30:00+00:00", "2026-12-05T10:30:00+00:00"],
      ["an invalid from", "nonsense", "2026-12-05T11:30:00+00:00"],
      ["an invalid to", "2026-12-05T10:30:00+00:00", "nonsense"],
      ["a lone from", "2026-12-05T10:30:00+00:00", undefined],
    ])("falls back to the inputs for %s", (_name, from, to) => {
      expect(
        resolveDateRange({ preset: "custom", startDate: "2026-12-05T08:00", endDate: "2026-12-05T09:00", from, to }),
      ).toStrictEqual({ from: "2026-12-05T08:00:00+00:00", to: "2026-12-05T09:00:00+00:00" });
    });
  });

  describe("typed bounds", () => {
    it("reads hours as [from, to) with the local offset", () => {
      process.env.TZ = "Europe/Paris";

      expect(
        resolveDateRange({ preset: "custom", startDate: "2026-07-05T10:00", endDate: "2026-07-05T12:00" }),
      ).toStrictEqual({
        from: "2026-07-05T10:00:00+02:00",
        to: "2026-07-05T12:00:00+02:00",
      });
    });

    it("reads days as inclusive, ending at the next midnight, across a DST change", () => {
      process.env.TZ = "Europe/Paris";

      expect(resolveDateRange({ startDate: "2026-03-28", endDate: "2026-03-29" })).toStrictEqual({
        from: "2026-03-28T00:00:00+01:00",
        to: "2026-03-30T00:00:00+02:00",
      });
    });

    it("accepts one single day", () => {
      expect(resolveDateRange({ startDate: "2026-03-28", endDate: "2026-03-28" })).toStrictEqual({
        from: "2026-03-28T00:00:00+00:00",
        to: "2026-03-29T00:00:00+00:00",
      });
    });

    it("keeps the one bound it has", () => {
      expect(resolveDateRange({ startDate: "2026-12-05T10:00", endDate: "" })).toStrictEqual({
        from: "2026-12-05T10:00:00+00:00",
      });
      expect(resolveDateRange({ startDate: "", endDate: "2026-12-05T10:00" })).toStrictEqual({
        to: "2026-12-05T10:00:00+00:00",
      });
    });

    it("leaves out a bound that is not a real date", () => {
      expect(resolveDateRange({ startDate: "2026-02-30", endDate: "2026-03-01" })).toStrictEqual({
        to: "2026-03-02T00:00:00+00:00",
      });
      expect(resolveDateRange({ startDate: "2026-12-05T14:75", endDate: "2026-12-05T16:00" })).toStrictEqual({
        to: "2026-12-05T16:00:00+00:00",
      });
    });

    it("answers nothing for an empty range", () => {
      expect(resolveDateRange({})).toStrictEqual({});
      expect(resolveDateRange({ preset: "custom", startDate: "", endDate: "" })).toStrictEqual({});
    });

    it("reads the inputs when the stored preset is not a known one", () => {
      expect(resolveDateRange({ preset: "toString" as never, startDate: "", endDate: "" })).toStrictEqual({});
      expect(
        resolveDateRange({ preset: "90d" as never, startDate: "2026-12-01", endDate: "2026-12-01" }),
      ).toStrictEqual({
        from: "2026-12-01T00:00:00+00:00",
        to: "2026-12-02T00:00:00+00:00",
      });
    });

    it.each([
      ["an empty hour range", "2026-12-05T14:00", "2026-12-05T14:00"],
      ["a reversed hour range", "2026-12-05T14:00", "2026-12-05T10:00"],
      ["a reversed day range", "2026-12-06", "2026-12-05"],
    ])("leaves out both bounds of %s", (_name, startDate, endDate) => {
      expect(resolveDateRange({ startDate, endDate })).toStrictEqual({});
    });

    it.each([
      ["a number", 3],
      ["a boolean", true],
      ["an object", { a: "1" }],
    ])("treats %s as an empty bound", (_name, bound) => {
      const resolve = (range: object) => resolveDateRange(range as Parameters<typeof resolveDateRange>[0]);

      expect(resolve({ startDate: "2026-12-05", endDate: bound })).toStrictEqual({ from: "2026-12-05T00:00:00+00:00" });
      expect(resolve({ startDate: bound, endDate: "2026-12-05" })).toStrictEqual({ to: "2026-12-06T00:00:00+00:00" });
    });

    it.each([
      ["a number", 3],
      ["a boolean", true],
      ["null", null],
      ["an array", ["2026-12-05T10:00:00Z"]],
      ["an object", { a: "1" }],
    ])("returns without throwing for %s as preset, from or to", (_name, value) => {
      const resolve = (range: object) => resolveDateRange(range as Parameters<typeof resolveDateRange>[0]);

      for (const field of ["preset", "from", "to"]) {
        expect(() => resolve({ startDate: "2026-12-05", endDate: "2026-12-06", [field]: value })).not.toThrow();
      }
      expect(resolve({ preset: value, startDate: "2026-12-05", endDate: "2026-12-06" })).toStrictEqual({
        from: "2026-12-05T00:00:00+00:00",
        to: "2026-12-07T00:00:00+00:00",
      });
    });
  });
});
