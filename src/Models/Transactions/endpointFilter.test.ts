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

  it.each(["https", "HTTPS"])("reads an %s URL without a path as its root, in the facet and the filter", (scheme) => {
    const root = `${scheme}://h`;
    const urls = [root, `${root}?x=1`, `${root}/`, `${root}/?y`];

    expect(offeredFor([...urls, `${root}/a`])).toEqual([
      [`${root}/`, 4],
      [`${root}/a`, 1],
    ]);
    urls.forEach((saved) => {
      expect(keptBy([saved], [...urls, `${root}/a`])).toEqual(urls);
    });
  });

  it.each([
    ["a port", "https://h:8080", "https://h:8080/"],
    ["credentials", "https://user@h?x=1", "https://user@h/"],
    ["another scheme", "ws://h", "ws://h/"],
    ["a path and a query", "https://h/a?x", "https://h/a"],
    ["a fragment", "https://h#f", "https://h#f"],
    ["a fragment on a path", "/a#f", "/a#f"],
    ["no host after the scheme", "https://", "https://"],
    ["one slash after the scheme", "https:/h", "https:/h"],
    ["a scheme alone", "foo:bar", "foo:bar"],
    ["a host and a port without a scheme", "localhost:80", "localhost:80"],
    ["no scheme, a host alone", "//h", "//h"],
    ["two slashes", "//", "//"],
    ["a space in the host", "https://not a url", "https://not a url"],
    ["a backslash after the host", "https://h\\a", "https://h\\a"],
    ["a URL inside a path", "/go/https://h", "/go/https://h"],
  ])("reads %s: %j as %j", (_case, url, endpoint) => {
    expect(offeredFor([url])).toEqual([[endpoint, 1]]);
    expect(keptBy([url], [url])).toEqual([url]);
  });

  it.each(["a".repeat(100_000), `https://${"h".repeat(100_000)} `])("reads a very long string as written", (url) => {
    expect(offeredFor([url])).toEqual([[url, 1]]);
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

  it("ticks a saved value offered as written, else its path", () => {
    const raw = optionsFor("/a?x=1", "/a?x=2", "/b");

    expect(tickedEndpoints(["/a?x=1"], raw)).toEqual(["/a?x=1"]);
    expect(tickedEndpoints(["/b?y=1"], raw)).toEqual(["/b"]);
    expect(tickedEndpoints(["/a?x=3"], optionsFor("/a", "/a?x=1"))).toEqual(["/a"]);
  });

  it.each(["https://h", "https://h?x=1", "https://h/?y"])("ticks the root for a saved %s", (saved) => {
    expect(tickedEndpoints([saved], optionsFor("https://h/", "https://h/a"))).toEqual(["https://h/"]);
  });

  it.each(["https://h/", "https://h?x=1", "https://h/?y"])("ticks an offered https://h for a saved %s", (saved) => {
    expect(tickedEndpoints([saved], optionsFor("https://h"))).toEqual(["https://h"]);
  });

  it("keeps a saved value offered as written, when both forms of a root are offered", () => {
    const both = optionsFor("https://h", "https://h/");

    expect(tickedEndpoints(["https://h", "https://h/"], both)).toEqual(["https://h", "https://h/"]);
    expect(tickedEndpoints(["https://h?x=1"], both)).toEqual(["https://h/"]);
  });

  it.each(["https://h/", "https://h"])("ticks once both forms of a root when %s alone is offered", (name) => {
    expect(tickedEndpoints(["https://h", "https://h/"], optionsFor(name))).toEqual([name]);
  });

  it.each([
    ["/a/", "/a"],
    ["https://h/a/", "https://h/a"],
    ["//h/", "//h"],
    ["https://h\\", "https://h"],
  ])("does not drop the last character of %j to tick %j", (saved, name) => {
    expect(tickedEndpoints([saved], optionsFor(name))).toEqual([saved]);
  });
});
