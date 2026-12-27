import { BLANK_NAMES } from "@msqd/lydia/hostileInputs.test-utils";
import { describe, expect, it } from "vitest";
import { nonBlank } from "./nonBlank";

/** C0 controls, then every code point `\s` matches beyond them. */
const BLANK_CODES = new Set([
  ...Array.from({ length: 0x21 }, (_, code) => code),
  ...[0xa0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200a],
  ...[0x2028, 0x2029, 0x202f, 0x205f, 0x3000, 0xfeff],
]);

describe("nonBlank", () => {
  it.each(BLANK_NAMES)("reads %j as absent", (value) => {
    expect(nonBlank(value)).toBeUndefined();
  });

  it("reads as blank the whitespace and the C0 controls, and no other code unit", () => {
    const blank = Array.from({ length: 0x10000 }, (_, code) => code).filter(
      (code) => nonBlank(String.fromCharCode(code)) === undefined,
    );

    expect(blank).toEqual([...BLANK_CODES]);
  });

  it.each(["a", " a ", "\u00a0a\u3000", "\u0001a\n", "\u0085", "\u200b", " \u200b ", "\u{1f600}"])(
    "keeps %j verbatim",
    (value) => {
      expect(nonBlank(value)).toBe(value);
    },
  );

  it.each([undefined, null, 0, 42, true, {}, ["a"], new String("a")])("reads %j, not a string, as absent", (value) => {
    expect(nonBlank(value)).toBeUndefined();
  });

  it("reads a million spaces in linear time", () => {
    const spaces = " ".repeat(1_000_000);
    const started = performance.now();

    expect(nonBlank(spaces)).toBeUndefined();
    expect(nonBlank(`${spaces}a`)).toHaveLength(1_000_001);
    // A backtracking pattern takes minutes here; a linear read, milliseconds, even on a busy machine.
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});
