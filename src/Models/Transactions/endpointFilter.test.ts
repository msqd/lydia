import { describe, expect, it } from "vitest";
import { tickedEndpoints } from "./endpointFilter";
import { deriveTransactionFacets } from "./facets";
import { filterTransactions } from "./filtering";
import type { Transaction } from "./types";

const transaction = (url: unknown, id = String(url)): Transaction => ({
  id,
  url: url as string,
  httpRequestMethod: "GET",
  timestamp: "2025-05-20T10:30:00",
});

const offeredFor = (urls: unknown[]) =>
  deriveTransactionFacets(urls.map((url) => transaction(url))).endpoint?.map(({ name, count }) => [name, count]);

const keptBy = (saved: string[], urls: unknown[]) =>
  filterTransactions(
    urls.map((url) => transaction(url)),
    { filters: { endpoint: saved } },
  ).map(({ url }) => url);

const optionsFor = (...names: string[]) => names.map((name) => ({ name, label: name }));

describe("the endpoint of a transaction is its path", () => {
  const queries = ["/a?x=1", "/a?x=2", "/a"];

  it("offers one path once, counting every query", () => {
    expect(offeredFor(queries)).toEqual([["/a", 3]]);
    expect(deriveTransactionFacets(queries.map((url) => transaction(url))).endpoint?.[0]?.label).toBe("/a");
  });

  it.each(["/a", "/a?x=1", "/a?x=9"])("matches every query of the path for a saved %s", (saved) => {
    expect(keptBy([saved], [...queries, "/b"])).toEqual(queries);
  });

  it.each([
    ["a fragment, which no query precedes", ["/a#top", "/a"], ["/a#top", "/a"]],
    ["a fragment after a query", ["/a?x=1#top", "/a"], ["/a", "/a"]],
    ["a host and a port", ["https://h.test:8443/a?x=1"], ["https://h.test:8443/a"]],
    ["credentials", ["https://u:p@h.test/a?x=1"], ["https://u:p@h.test/a"]],
    [
      "two hosts",
      ["https://one.test/a", "https://two.test/a", "/a"],
      ["https://one.test/a", "https://two.test/a", "/a"],
    ],
    ["a query alone, an empty URL and the root", ["?x=1", "", "/"], ["/", "/", "/"]],
    ["a trailing slash", ["/a/?x=1", "/a"], ["/a/", "/a"]],
    ["an encoded path", ["/a%2Fb?x=%3F", "/a/b"], ["/a%2Fb", "/a/b"]],
  ])("reads %s", (_case, urls, paths) => {
    const expected = [...new Set(paths)].map((path) => [path, paths.filter((other) => other === path).length]);

    expect(offeredFor(urls)).toEqual(expect.arrayContaining(expected));
    expect(offeredFor(urls)).toHaveLength(expected.length);
    urls.forEach((url, index) => {
      expect(keptBy([url], urls)).toEqual(urls.filter((_, other) => paths[other] === paths[index]));
    });
  });

  it.each([
    ["missing", undefined],
    ["null", null],
    ["a number", 42],
    ["an object", { path: "/a" }],
  ])("neither offers nor matches a url that is %s", (_case, url) => {
    expect(offeredFor([url, "/a"])).toEqual([["/a", 1]]);
    expect(keptBy(["/a", "/", "", String(url)], [url, "/a"])).toEqual(["/a"]);
    expect(filterTransactions([transaction(url)], {})).toHaveLength(1);
  });

  it("keeps nothing for a saved query on a path no transaction has", () => {
    expect(keptBy(["/nowhere?x=1"], queries)).toEqual([]);
  });
});

describe("tickedEndpoints", () => {
  it("ticks the path of a saved query", () => {
    expect(tickedEndpoints(["/a?x=1"], optionsFor("/a", "/b"))).toEqual(["/a"]);
  });

  it("ticks once two saved values of one path", () => {
    expect(tickedEndpoints(["/a?x=1", "/a?x=2"], optionsFor("/a"))).toEqual(["/a"]);
  });

  it.each(["", "?x=1"])("ticks / for a saved %j", (saved) => {
    expect(tickedEndpoints([saved], optionsFor("/"))).toEqual(["/"]);
  });

  it("keeps as saved a value whose path is not offered", () => {
    expect(tickedEndpoints(["/nowhere?x=1", "/a?x=1"], optionsFor("/a"))).toEqual(["/nowhere?x=1", "/a"]);
  });

  it("leaves the values as saved when the options are raw URLs", () => {
    const raw = optionsFor("/a?x=1", "/a?x=2", "/b");

    expect(tickedEndpoints(["/a?x=1"], raw)).toEqual(["/a?x=1"]);
    expect(tickedEndpoints(["/b?y=1"], raw)).toEqual(["/b?y=1"]);
    expect(tickedEndpoints(["/a?x=3"], optionsFor("/a", "/a?x=1"))).toEqual(["/a?x=3"]);
  });
});
