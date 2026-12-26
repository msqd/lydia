import { describe, expect, it } from "vitest";
import { segmentsOf } from "./endpoints";
import { manyTransactions } from "./manyTransactions.samples";

describe("manyTransactions", () => {
  it("yields the requested count, with unique ids and distinct URLs", () => {
    const transactions = manyTransactions(500);

    expect(transactions).toHaveLength(500);
    expect(new Set(transactions.map((t) => t.id)).size).toBe(500);
    expect(new Set(transactions.map((t) => t.url)).size).toBe(500);
  });

  it("is reproducible for a seed and differs between seeds", () => {
    expect(manyTransactions(50, { seed: 7 })).toEqual(manyTransactions(50, { seed: 7 }));
    expect(manyTransactions(50, { seed: 7 })).not.toEqual(manyTransactions(50, { seed: 8 }));
  });

  it("ends every path with an id segment and puts a query string on many URLs", () => {
    const transactions = manyTransactions(500);

    expect(transactions.every((t) => /^\d+$/.test(segmentsOf(t).at(-1) ?? ""))).toBe(true);
    expect(transactions.filter((t) => t.url.includes("?")).length).toBeGreaterThan(150);
  });

  it("leaves the timestamps unsorted", () => {
    const times = manyTransactions(200).map((t) => Date.parse(t.timestamp));

    expect(times).not.toEqual([...times].sort((a, b) => a - b));
    expect(times).not.toEqual([...times].sort((a, b) => b - a));
  });

  it("varies methods, tags and statuses", () => {
    const transactions = manyTransactions(500);

    expect(new Set(transactions.map((t) => t.httpRequestMethod)).size).toBeGreaterThan(3);
    expect(new Set(transactions.flatMap((t) => Object.values(t.tags ?? {}))).size).toBeGreaterThan(3);
    expect(transactions.some((t) => t.status === "Failed")).toBe(true);
    expect(transactions.some((t) => t.status === "Successful")).toBe(true);
  });

  it("yields nothing for zero", () => {
    expect(manyTransactions(0)).toEqual([]);
  });
});
