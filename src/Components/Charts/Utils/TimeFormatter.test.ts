import { afterEach, describe, expect, it, vi } from "vitest";
import { TimeFormatter } from "./TimeFormatter";

describe("TimeFormatter", () => {
  describe("formatTick", () => {
    const testDate = "2024-01-15T14:30:00Z";

    it("should format tick for 1h time range", () => {
      const result = TimeFormatter.formatTick(testDate, "1h", "en-US");

      expect(result.replace(/\u202f/g, " ")).toBe("02:30 PM");
    });

    it("should format tick for 24h time range", () => {
      const result = TimeFormatter.formatTick(testDate, "24h", "en-US");

      expect(result.replace(/\u202f/g, " ")).toBe("02:30 PM");
    });

    it("follows the locale's clock", () => {
      expect(TimeFormatter.formatTick(testDate, "1h", "fr-FR")).toBe("14:30");
    });

    it("should format tick for 7d time range", () => {
      const result = TimeFormatter.formatTick(testDate, "7d", "en-US");

      // Should return weekday, month, and day
      expect(result).toContain("Mon");
      expect(result).toContain("Jan");
      expect(result).toContain("15");
    });

    it("should format tick for 1m time range", () => {
      const result = TimeFormatter.formatTick(testDate, "1m", "en-US");

      // Should return month and day
      expect(result).toContain("Jan");
      expect(result).toContain("15");
    });

    it("should format tick for 1y time range", () => {
      const result = TimeFormatter.formatTick(testDate, "1y", "en-US");

      // Should return month and year
      expect(result).toContain("Jan");
      expect(result).toContain("2024");
    });

    it("should format tick for unknown time range (default)", () => {
      const result = TimeFormatter.formatTick(testDate, "unknown", "en-US");

      // Should return full date
      expect(result).toContain("2024");
      expect(result).toContain("1");
      expect(result).toContain("15");
    });

    it("should format tick without time range parameter", () => {
      const result = TimeFormatter.formatTick(testDate, undefined, "en-US");

      // Should return full date (default case)
      expect(result).toContain("2024");
      expect(result).toContain("1");
      expect(result).toContain("15");
    });

    it("should handle edge cases with different date formats", () => {
      const isoDate = "2024-12-31T12:00:00Z"; // Use midday to avoid timezone edge cases

      const result1h = TimeFormatter.formatTick(isoDate, "1h", "en-US");
      const result7d = TimeFormatter.formatTick(isoDate, "7d", "en-US");
      const result1y = TimeFormatter.formatTick(isoDate, "1y", "en-US");

      // Check for time format pattern instead of exact time (timezone-dependent)
      expect(result1h).toMatch(/\d{1,2}:\d{2}/);
      expect(result7d).toMatch(/\w{3}/); // Should contain day of week
      expect(result7d).toContain("31"); // Should contain day
      expect(result1y).toContain("2024"); // Should contain year
    });

    it("should handle invalid date strings gracefully", () => {
      const invalidDate = "invalid-date";

      // Should not throw an error
      expect(() => {
        TimeFormatter.formatTick(invalidDate, "1h", "en-US");
      }).not.toThrow();

      expect(TimeFormatter.formatTick(invalidDate, "1h", "en-US")).toBe("—");
    });

    it("should handle different timezones consistently", () => {
      const utcDate = "2024-06-15T12:00:00Z";

      const result1h = TimeFormatter.formatTick(utcDate, "1h", "en-US");
      const result7d = TimeFormatter.formatTick(utcDate, "7d", "en-US");

      // Results should be consistent regardless of local timezone
      expect(result1h).toBeDefined();
      expect(result7d).toBeDefined();
      expect(result1h.length).toBeGreaterThan(0);
      expect(result7d.length).toBeGreaterThan(0);
    });

    it("should format leap year dates correctly", () => {
      const leapYearDate = "2024-02-29T10:15:00Z";

      const result7d = TimeFormatter.formatTick(leapYearDate, "7d", "en-US");
      const result1m = TimeFormatter.formatTick(leapYearDate, "1m", "en-US");

      expect(result7d).toContain("29");
      expect(result1m).toContain("Feb");
      expect(result1m).toContain("29");
    });

    it("should handle midnight and edge times", () => {
      const midnight = "2024-01-01T00:00:00Z";
      const endOfDay = "2024-01-01T23:59:59Z";

      const midnightResult = TimeFormatter.formatTick(midnight, "1h", "en-US");
      const endOfDayResult = TimeFormatter.formatTick(endOfDay, "24h", "en-US");

      // Check for time format pattern instead of exact time (timezone-dependent)
      expect(midnightResult).toMatch(/\d{1,2}:\d{2}/);
      expect(endOfDayResult).toMatch(/\d{1,2}:\d{2}/);
    });

    it("should be consistent across multiple calls", () => {
      const testDate = "2024-03-15T09:30:00Z";

      const result1 = TimeFormatter.formatTick(testDate, "7d", "en-US");
      const result2 = TimeFormatter.formatTick(testDate, "7d", "en-US");
      const result3 = TimeFormatter.formatTick(testDate, "7d", "en-US");

      expect(result1).toBe(result2);
      expect(result2).toBe(result3);
    });

    it("should handle different months correctly", () => {
      const dates = [
        "2024-01-15T12:00:00Z", // January
        "2024-06-15T12:00:00Z", // June
        "2024-12-15T12:00:00Z", // December
      ];

      dates.forEach((date) => {
        const result1m = TimeFormatter.formatTick(date, "1m", "en-US");
        const result1y = TimeFormatter.formatTick(date, "1y", "en-US");

        expect(result1m).toBeDefined();
        expect(result1y).toBeDefined();
        expect(result1m.length).toBeGreaterThan(0);
        expect(result1y.length).toBeGreaterThan(0);
      });
    });
  });

  describe("formatTick with utcDays", () => {
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    // A day bucket starting at midnight UTC: still the day before, west of UTC.
    const midnight = "2026-12-01T00:00:00Z";
    // Late in the UTC day: already the day after, east of UTC.
    const evening = "2026-11-30T20:00:00Z";
    const label = (tick: string, timeRange: string | undefined, utcDays?: boolean) =>
      TimeFormatter.formatTick(tick, timeRange, "en-US", utcDays).replace(/\u202f/g, " ");

    it.each([
      ["America/New_York", midnight, "7d", "Mon, Nov 30", "Tue, Dec 1"],
      ["America/New_York", midnight, "1m", "Nov 30", "Dec 1"],
      ["America/New_York", midnight, "1y", "Nov 2026", "Dec 2026"],
      ["Asia/Tokyo", evening, "7d", "Tue, Dec 1", "Mon, Nov 30"],
      ["Asia/Tokyo", evening, "1m", "Dec 1", "Nov 30"],
      ["Asia/Tokyo", evening, "1y", "Dec 2026", "Nov 2026"],
    ])("in %s, labels %s for %s in the viewer's time zone as %s, in UTC as %s", (zone, tick, range, local, utc) => {
      vi.stubEnv("TZ", zone);

      expect(label(tick, range)).toBe(local);
      expect(label(tick, range, true)).toBe(utc);
    });

    it.each([
      ["America/New_York", "07:00 PM"],
      ["Asia/Tokyo", "09:00 AM"],
    ])("in %s, keeps 1h and 24h in the viewer's time zone", (zone, local) => {
      vi.stubEnv("TZ", zone);

      for (const range of ["1h", "24h"]) {
        expect(label(midnight, range)).toBe(local);
        expect(label(midnight, range, true)).toBe(local);
      }
    });

    it.each([undefined, "", "90d"])("leaves the label of the time range %o as it is", (range) => {
      vi.stubEnv("TZ", "America/New_York");

      expect(label(midnight, range)).toBe("11/30/2026");
      expect(label(midnight, range, true)).toBe("11/30/2026");
    });

    it.each([undefined, null, false, "false"])("keeps the viewer's time zone when utcDays is %o", (utcDays) => {
      vi.stubEnv("TZ", "America/New_York");

      expect(label(midnight, "7d", utcDays as boolean | undefined)).toBe("Mon, Nov 30");
    });
  });
});
