import { describe, expect, it } from "vitest";
import { effectiveCacheStatus } from "./encoding";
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
    ["an unrecognised status", { cacheStatus: "revalidated" as Transaction["cacheStatus"] }, "unknown"],
    ["an unrecognised status beside cached: true", { cacheStatus: "revalidated" as never, cached: true }, "unknown"],
    ["a status beside a contradicting cached", { cacheStatus: "miss", cached: true }, "miss"],
  ] as const)("%s resolves to %s", (_label, input, expected) => {
    expect(effectiveCacheStatus(input as Pick<Transaction, "cacheStatus" | "cached">)).toBe(expected);
  });
});
