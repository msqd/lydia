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
  });
});
