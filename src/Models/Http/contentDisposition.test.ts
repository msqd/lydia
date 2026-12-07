import { describe, expect, it } from "vitest";
import { growthRatio, LINEAR_GROWTH_LIMIT } from "@/linearTime.test-utils";
import { contentDispositionFilename } from "./contentDisposition";

describe("contentDispositionFilename", () => {
  it.each([
    ['attachment; filename="report.pdf"', "report.pdf"],
    ["attachment; filename=report.pdf", "report.pdf"],
    ["attachment; FILENAME = report.pdf ; size=3", "report.pdf"],
    ['attachment; filename="semi;colon.txt"; size=3', "semi;colon.txt"],
    ['attachment; filename="a\\"b.exe"', 'a"b.exe'],
    ["attachment; filename*=UTF-8''%E2%82%AC%20rates.html", "€ rates.html"],
    ["attachment; filename*=iso-8859-1'en'%A3%20rates", "£ rates"],
    ["attachment; filename=\"fallback.txt\"; filename*=UTF-8''%E2%82%AC.txt", "€.txt"],
    ["attachment; filename*=UTF-8''%E2%82%AC.txt; filename=\"fallback.txt\"", "€.txt"],
    ["attachment; filename*=UTF-8''%E2%82; filename=fallback.txt", "fallback.txt"],
    ["attachment; filename*=KOI8-R''%C1; filename=fallback.txt", "fallback.txt"],
    ['attachment; filename="../../etc/passwd"', "....etcpasswd"],
    ['attachment; filename="C:\\dir\\a.txt"', "C:dira.txt"],
    ['attachment; filename="a\u0000b\nc.txt"', "abc.txt"],
  ])("parses %j", (header, expected) => {
    expect(contentDispositionFilename(header)).toBe(expected);
  });

  it.each([
    ["U+061C", "\u061C"],
    ["U+200B", "\u200B"],
    ["U+200E", "\u200E"],
    ["U+200F", "\u200F"],
    ["U+202A", "\u202A"],
    ["U+202B", "\u202B"],
    ["U+202C", "\u202C"],
    ["U+202D", "\u202D"],
    ["U+202E", "\u202E"],
    ["U+2060", "\u2060"],
    ["U+2066", "\u2066"],
    ["U+2067", "\u2067"],
    ["U+2068", "\u2068"],
    ["U+2069", "\u2069"],
    ["U+FEFF", "\uFEFF"],
  ])("strips the invisible formatting control %s", (_name, char) => {
    expect(contentDispositionFilename(`attachment; filename="a${char}b.txt"`)).toBe("ab.txt");
  });

  it("strips a right-to-left override from an extended filename", () => {
    expect(contentDispositionFilename("attachment; filename*=UTF-8''invoice%E2%80%AEfdp.exe")).toBe("invoicefdp.exe");
  });

  it("falls back to filename when the strip empties filename*", () => {
    expect(contentDispositionFilename("attachment; filename*=UTF-8''%E2%80%AE; filename=\"good.txt\"")).toBe(
      "good.txt",
    );
  });

  it.each([
    ["an empty filename*", "UTF-8''"],
    ["a filename* emptied by the path separator strip", "UTF-8''%2F"],
    ["a filename* emptied by the control character strip", "UTF-8''%01%20"],
  ])("falls back to filename for %s", (_name, extended) => {
    expect(contentDispositionFilename(`attachment; filename*=${extended}; filename="good.txt"`)).toBe("good.txt");
  });

  it("returns no name for a filename made of bidi controls only", () => {
    expect(contentDispositionFilename('attachment; filename="\u202E\u200F"')).toBeUndefined();
  });

  it.each([[""], ["attachment"], ["inline; size=3"], ['attachment; filename=""'], ["attachment; filename=/"]])(
    "returns undefined for %j",
    (header) => {
      expect(contentDispositionFilename(header)).toBeUndefined();
    },
  );

  it("caps the result at 255 characters", () => {
    expect(contentDispositionFilename(`attachment; filename="${"a".repeat(1000)}"`)).toHaveLength(255);
  });

  const hostileHeaders = {
    "repeated name without a value": (size: number) => `attachment; ${"filename".repeat(size / 7)}`,
    "repeated quote and escape": (size: number) => `attachment; filename="${'\\"'.repeat(size / 2)}`,
    "repeated separators": (size: number) => `attachment${"; filename".repeat(size / 10)}`,
  };

  it.each(Object.entries(hostileHeaders))("parses a hostile header in linear time (%s)", (_, build) => {
    const ratio = growthRatio((size) => contentDispositionFilename(build(size)), 10_000, 100_000);
    expect(ratio).toBeLessThan(LINEAR_GROWTH_LIMIT);
  });
});
