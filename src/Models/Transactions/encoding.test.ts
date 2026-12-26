import { NOT_NUMBERS, NOT_TEXTS } from "@msqd/lydia/oddFields.test-utils";
import { describe, expect, it } from "vitest";
import { effectiveCacheStatus, parseStatusSelection, statusGroupsOf, tagPairsOf } from "./encoding";
import type { Transaction } from "./types";

describe("effectiveCacheStatus", () => {
  it.each([
    ["hit", { cacheStatus: "hit" }, "hit"],
    ["miss", { cacheStatus: "miss" }, "miss"],
    ["stale", { cacheStatus: "stale" }, "stale"],
    ["bypass", { cacheStatus: "bypass" }, "bypass"],
    ["cached: true", { cached: true }, "hit"],
    ["cached: false", { cached: false }, "miss"],
    ["nothing reported", {}, "unknown"],
    ["cached: null", { cached: null as never }, "unknown"],
    ["cached: 0", { cached: 0 as never }, "unknown"],
    ["cached: an empty string", { cached: "" as never }, "unknown"],
    ["cached: the string false", { cached: "false" as never }, "unknown"],
    ["an empty status, absent as well", { cacheStatus: "" as never }, "unknown"],
    ["an empty status falls back to cached: true", { cacheStatus: "" as never, cached: true }, "hit"],
    ["an empty status falls back to cached: false", { cacheStatus: "" as never, cached: false }, "miss"],
    ["an unrecognised status", { cacheStatus: "revalidated" as Transaction["cacheStatus"] }, "unknown"],
    ["an unrecognised status beside cached: true", { cacheStatus: "revalidated" as never, cached: true }, "unknown"],
    ["a status beside a contradicting cached", { cacheStatus: "miss", cached: true }, "miss"],
  ] as const)("%s resolves to %s", (_label, input, expected) => {
    expect(effectiveCacheStatus(input as Pick<Transaction, "cacheStatus" | "cached">)).toBe(expected);
  });
});

describe("tagPairsOf", () => {
  const pairsOf = (tags: Record<string, string>) => tagPairsOf({ tags } as unknown as Transaction);

  // A known ambiguity: the pair is joined with an unescaped `=`.
  it.fails("tells a key holding `=` from a value holding `=`", () => {
    expect(pairsOf({ "a=b": "c" })).not.toEqual(pairsOf({ a: "b=c" }));
  });

  it.each([
    ["a string", "prod", ["a=prod"]],
    ["a blank string", "", ["a="]],
    ["whitespace", " ", ["a= "]],
    ["zero", 0, ["a=0"]],
    ["a number", -1.5, ["a=-1.5"]],
    ["true", true, ["a=true"]],
    ["false", false, ["a=false"]],
  ])("reads %s as its text", (_label, value, pairs) => {
    expect(pairsOf({ a: value } as unknown as Record<string, string>)).toEqual(pairs);
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["an object", { b: "c" }],
    ["an object with no text form", { toString: null, valueOf: null }],
    ["an array", ["prod"]],
    ["an empty array", []],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["-Infinity", Number.NEGATIVE_INFINITY],
    ["a bigint", 1n],
  ])("leaves out the tag whose value is %s", (_label, value) => {
    expect(pairsOf({ a: value } as unknown as Record<string, string>)).toEqual([]);
  });
});

describe("parseStatusSelection", () => {
  it("reads a code beside its own class as the class, and keeps an exclusion only there", () => {
    expect(parseStatusSelection(["4", "404", "500", "-422", "-503"])).toEqual({
      classes: ["4"],
      codes: ["500"],
      excluded: ["422"],
      failure: false,
    });
  });
});

describe("statusGroupsOf, a transaction with no status code", () => {
  const transaction = { id: "a", url: "/", httpRequestMethod: "GET", timestamp: "", client: "" };

  it.each([undefined, null])("answers to no class and no code for %s", (httpResponseStatusCode) => {
    expect(statusGroupsOf({ ...transaction, status: "Successful", httpResponseStatusCode })).toEqual([]);
    expect(statusGroupsOf({ ...transaction, status: "Failed", httpResponseStatusCode })).toEqual(["failure"]);
  });
});

describe("odd fields", () => {
  it.each(NOT_TEXTS)("reads a cache status of %s as absent", (_label, cacheStatus) => {
    const read = (cached?: boolean) =>
      effectiveCacheStatus({ cacheStatus, cached } as Pick<Transaction, "cacheStatus" | "cached">);

    expect(read(true)).toBe("hit");
    expect(read()).toBe("unknown");
  });

  it.each(NOT_NUMBERS)("gives no class nor code for a status code of %s", (_label, httpResponseStatusCode) => {
    expect(statusGroupsOf({ httpResponseStatusCode, status: "Failed" } as Transaction)).toEqual(["failure"]);
  });
});
