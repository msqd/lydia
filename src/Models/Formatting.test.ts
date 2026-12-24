import { formatDistance } from "date-fns";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatAge, formatCount, formatDateTime, formatDuration, formatFileSize, formatPercent } from "./Formatting";

// Intl writes some spaces as U+202F or U+00A0, depending on the ICU version; durations use U+00A0 on purpose.
const plain = (text: string): string => text.replace(/[\u202f\u00a0]/g, " ");
const NBSP = "\u00a0";

describe("formatAge", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const minute = 60_000;
  const day = 24 * 60 * minute;
  // From nothing to five years, dense where the wording changes often.
  const ages = [
    ...Array.from({ length: 3000 }, (_, index) => index * 0.5 * minute),
    ...Array.from({ length: 2000 }, (_, index) => index * 47 * minute),
    ...Array.from({ length: 1825 }, (_, index) => index * day + 90 * minute),
  ];

  it.each(["UTC", "Europe/Paris", "America/New_York"])(
    "words an age as date-fns does outside a change, in %s",
    (zone) => {
      vi.stubEnv("TZ", zone);
      const offsetOf = (time: number) => new Date(time).getTimezoneOffset();
      // Midday, and the turn of a month, where the viewer's calendar and the UTC one disagree.
      for (const at of ["2026-12-24T12:00:00Z", "2026-03-31T23:30:00Z"]) {
        const now = Date.parse(at);
        const sameOffset = ages.filter((age) => offsetOf(now - age) === offsetOf(now));
        const differing = sameOffset.filter(
          (age) => formatAge(now - age, now) !== formatDistance(now - age, now, { addSuffix: true }),
        );

        expect(sameOffset.length).toBeGreaterThan(2000);
        expect(differing).toEqual([]);
      }
    },
  );
});

describe("formatDuration", () => {
  it.each([
    [0.4, "0.4 ms", "0,4 ms"],
    [12.345, "12 ms", "12 ms"],
    [999.4, "999 ms", "999 ms"],
    [999.5, "1.0 s", "1,0 s"],
    [999.96, "1.0 s", "1,0 s"],
    [1234, "1.2 s", "1,2 s"],
    [59_949, "59.9 s", "59,9 s"],
    [59_950, "1 min 0 s", "1 min 0 s"],
    [65_000, "1 min 5 s", "1 min 5 s"],
    [3_599_700, "1 h 0 min", "1 h 0 min"],
    [3_720_000, "1 h 2 min", "1 h 2 min"],
  ])("writes %d ms for en-US and fr-FR", (milliseconds, english, french) => {
    // Symbols are literal and follow the number after a no-break space; parts are joined by a plain space.
    const nbsp = (text: string) => text.replace(/(\d) (ms|s|min|h)\b/g, `$1${NBSP}$2`);
    expect(formatDuration(milliseconds, "en-US")).toBe(nbsp(english));
    expect(formatDuration(milliseconds, "fr-FR")).toBe(nbsp(french));
  });

  it.each([
    ["NaN", Number.NaN],
    ["undefined", undefined],
    ["negative", -5],
    ["infinite", Number.POSITIVE_INFINITY],
  ])("writes a dash for %s", (_name, value) => {
    expect(formatDuration(value, "en-US")).toBe("—");
    expect(formatDuration(value, "fr-FR")).toBe("—");
  });
});

describe("formatPercent", () => {
  it("takes a ratio and shows one decimal", () => {
    expect(plain(formatPercent(0.1234, "en-US"))).toBe("12.3%");
    expect(plain(formatPercent(0.1234, "fr-FR"))).toBe("12,3 %");
    expect(plain(formatPercent(0.5, "en-US"))).toBe("50.0%");
  });

  it("writes a dash for an invalid ratio", () => {
    expect(formatPercent(Number.NaN, "en-US")).toBe("—");
    expect(formatPercent(undefined, "en-US")).toBe("—");
  });
});

describe("formatCount", () => {
  it("groups digits by locale", () => {
    expect(plain(formatCount(1_234_567, "en-US"))).toBe("1,234,567");
    expect(plain(formatCount(1_234_567, "fr-FR"))).toBe("1 234 567");
  });

  it("writes a dash for an invalid count", () => {
    expect(formatCount(Number.NaN, "en-US")).toBe("—");
    expect(formatCount(undefined, "en-US")).toBe("—");
  });
});

describe("formatFileSize", () => {
  it.each([
    [0, "0 byte", "0 o"],
    [1023, "1,023 byte", "1 023 o"],
    [1536, "1.5 kB", "1,5 ko"],
    [1024 ** 3, "1 GB", "1 Go"],
    [1.5 * 1024 ** 4, "1.5 TB", "1,5 To"],
    [1024 ** 5, "1,024 TB", "1 024 To"],
  ])("writes %d bytes for en-US and fr-FR", (bytes, english, french) => {
    expect(plain(formatFileSize(bytes, "en-US"))).toBe(english);
    expect(plain(formatFileSize(bytes, "fr-FR"))).toBe(french);
  });

  it("writes a dash for an invalid size", () => {
    expect(formatFileSize(-1, "en-US")).toBe("—");
    expect(formatFileSize(Number.NaN, "en-US")).toBe("—");
    expect(formatFileSize(undefined, "en-US")).toBe("—");
  });
});

describe("formatDateTime", () => {
  const timestamp = "2024-03-20T14:05:09Z";

  it("writes a medium date and time, 12 h or 24 h by locale, in the viewer's time zone", () => {
    expect(plain(formatDateTime(timestamp, "en-US"))).toBe("Mar 20, 2024, 2:05:09 PM");
    expect(plain(formatDateTime(timestamp, "fr-FR"))).toBe("20 mars 2024, 14:05:09");
  });

  it("takes a Date or a number as well", () => {
    expect(formatDateTime(new Date(timestamp), "en-US")).toBe(formatDateTime(timestamp, "en-US"));
    expect(formatDateTime(Date.parse(timestamp), "en-US")).toBe(formatDateTime(timestamp, "en-US"));
  });

  it("takes options in place of the medium style", () => {
    expect(formatDateTime(timestamp, "en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })).toBe("14:05");
  });

  it("writes a dash for an unparsable date", () => {
    expect(formatDateTime("not a date", "en-US")).toBe("—");
  });
});

describe("negative zero", () => {
  it.each([
    ["formatDuration", formatDuration(-0, "en-US"), "0.0\u00a0ms"],
    ["formatFileSize", formatFileSize(-0, "en-US"), "0 byte"],
    ["formatPercent", formatPercent(-0, "en-US"), "0.0%"],
    ["formatCount", formatCount(-0, "en-US"), "0"],
  ])("%s reads as zero, unsigned", (_name, actual, expected) => {
    expect(actual).toBe(expected);
  });
});
