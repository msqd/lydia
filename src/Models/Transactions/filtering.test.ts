import { runInNewContext } from "node:vm";
import type { Filters } from "@msqd/lydia/Models/Filters";
import { NOT_NUMBERS, NOT_TEXTS } from "@msqd/lydia/oddFields.test-utils";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { filterTransactions } from "./filtering";
import type { Transaction } from "./types";

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: "tx-1",
  url: "/api/users",
  httpRequestMethod: "GET",
  status: "Successful",
  httpResponseStatusCode: 200,
  timestamp: "2025-05-20T10:30:00",
  responseTime: 120,
  client: "Website",
  ...overrides,
});

const ids = (transactions: Transaction[]) => transactions.map((item) => item.id);

describe("filterTransactions", () => {
  it("returns everything when nothing is filtered", () => {
    const transactions = [transaction({ id: "a" }), transaction({ id: "b" })];

    expect(filterTransactions(transactions, {})).toEqual(transactions);
  });

  describe("a filter of the wrong shape does not filter", () => {
    it.each([
      ["a string for a choice facet", { method: "POST", endpoint: "/api/other" }],
      ["a list for a range", { tpdex: ["a"], time: ["b"] }],
      ["a number for a date range", { time: 3 }],
    ])("%s", (_name, filters) => {
      const transactions = [transaction({ id: "a", tpdex: 90 }), transaction({ id: "b", httpRequestMethod: "POST" })];

      expect(ids(filterTransactions(transactions, { filters: filters as unknown as Filters }))).toEqual(["a", "b"]);
    });
  });

  describe("an inactive facet does not filter", () => {
    it("keeps everything when a choice facet has no selection", () => {
      const transactions = [
        transaction({ id: "a", httpRequestMethod: "GET" }),
        transaction({ id: "b", httpRequestMethod: "POST" }),
      ];

      expect(ids(filterTransactions(transactions, { filters: { method: [] } }))).toEqual(["a", "b"]);
    });

    it("keeps everything when a range has no bounds", () => {
      const transactions = [transaction({ id: "a", tpdex: 10 }), transaction({ id: "b" })];

      expect(ids(filterTransactions(transactions, { filters: { tpdex: {} } }))).toEqual(["a", "b"]);
    });

    it("keeps a still-running transaction in the default view", () => {
      // The reason inactivity matters: an in-flight transaction has no tpdex yet, and it must
      // not disappear from an unfiltered list.
      const running = transaction({ id: "running", tpdex: undefined });

      expect(filterTransactions([running], { filters: {} })).toEqual([running]);
    });
  });

  describe("endpoint and method", () => {
    it("keeps only the selected endpoints", () => {
      const transactions = [transaction({ id: "a", url: "/api/users" }), transaction({ id: "b", url: "/api/orders" })];

      expect(ids(filterTransactions(transactions, { filters: { endpoint: ["/api/orders"] } }))).toEqual(["b"]);
    });

    it("keeps any of the selected methods", () => {
      const transactions = [
        transaction({ id: "a", httpRequestMethod: "GET" }),
        transaction({ id: "b", httpRequestMethod: "POST" }),
        transaction({ id: "c", httpRequestMethod: "DELETE" }),
      ];

      expect(ids(filterTransactions(transactions, { filters: { method: ["GET", "DELETE"] } }))).toEqual(["a", "c"]);
    });
  });

  describe("status", () => {
    const transactions = [
      transaction({ id: "ok", httpResponseStatusCode: 200 }),
      transaction({ id: "moved", httpResponseStatusCode: 301 }),
      transaction({ id: "denied", httpResponseStatusCode: 403 }),
      transaction({ id: "missing", httpResponseStatusCode: 404 }),
      transaction({ id: "invalid", httpResponseStatusCode: 422 }),
      transaction({ id: "boom", httpResponseStatusCode: 500 }),
      transaction({ id: "failed", httpResponseStatusCode: 0, status: "Failed" }),
    ];
    const matching = (status: string[]) => ids(filterTransactions(transactions, { filters: { status } }));

    it("matches a class by its digit, codes not seen yet included", () => {
      expect(matching(["4"])).toEqual(["denied", "missing", "invalid"]);
      expect(matching(["2", "5"])).toEqual(["ok", "boom"]);
    });

    it("matches a code", () => {
      expect(matching(["404"])).toEqual(["missing"]);
      expect(matching(["404", "500"])).toEqual(["missing", "boom"]);
    });

    it("matches a class minus the codes excluded beside it", () => {
      expect(matching(["4", "-404"])).toEqual(["denied", "invalid"]);
      expect(matching(["4", "-404", "-422"])).toEqual(["denied"]);
    });

    it("reads a class beside one of its codes as the class", () => {
      expect(matching(["4", "404"])).toEqual(["denied", "missing", "invalid"]);
      expect(matching(["4", "-404", "404"])).toEqual(["denied", "invalid"]);
    });

    it("reads an exclusion beside no class as nothing for that class", () => {
      expect(matching(["-404", "500"])).toEqual(["boom"]);
      expect(matching(["4", "-500"])).toEqual(["denied", "missing", "invalid"]);
      expect(matching(["-404"])).toHaveLength(transactions.length);
    });

    it("treats failure as the transaction status rather than a code", () => {
      expect(matching(["failure"])).toEqual(["failed"]);
    });

    it.each(["4xx", "4XX", "4Xx"])("reads a class written %s as the class", (written) => {
      expect(matching([written])).toEqual(matching(["4"]));
      expect(matching([written, "-404"])).toEqual(matching(["4", "-404"]));
    });

    describe("an unknown value", () => {
      let report: MockInstance;

      beforeEach(() => {
        report = vi.spyOn(console, "error").mockImplementation(() => undefined);
      });

      it.each(["banana", "4x", "xx", "6x", "44", "4040", "-4", "--404", "-failure", "", "Failure"])(
        "is reported and ignored: %j",
        (value) => {
          expect(matching([value])).toHaveLength(transactions.length);
          expect(report).toHaveBeenCalledWith(expect.stringContaining(`Unknown status value "${value}"`));
        },
      );

      it("leaves the other values to filter", () => {
        expect(matching(["banana", "404"])).toEqual(["missing"]);
        expect(report).toHaveBeenCalledTimes(1);
      });

      it("is reported even when there is nothing to filter", () => {
        filterTransactions([], { filters: { status: ["banana"] } });

        expect(report).toHaveBeenCalledWith(expect.stringContaining('Unknown status value "banana"'));
      });
    });
  });

  describe("time range", () => {
    const transactions = [
      transaction({ id: "early", timestamp: "2025-05-19T23:00:00" }),
      transaction({ id: "during", timestamp: "2025-05-20T10:30:00" }),
      transaction({ id: "late", timestamp: "2025-05-21T08:00:00" }),
    ];

    it("keeps what falls inside the range", () => {
      const filters = { time: { startDate: "2025-05-20", endDate: "2025-05-20" } };

      expect(ids(filterTransactions(transactions, { filters }))).toEqual(["during"]);
    });

    it("includes the whole of the end day", () => {
      const filters = { time: { startDate: "2025-05-20", endDate: "2025-05-21" } };

      expect(ids(filterTransactions(transactions, { filters }))).toEqual(["during", "late"]);
    });

    it("accepts an open-ended range", () => {
      expect(ids(filterTransactions(transactions, { filters: { time: { startDate: "2025-05-20" } } }))).toEqual([
        "during",
        "late",
      ]);
    });
  });

  describe("time range precision, presets and stored ranges", () => {
    const now = new Date("2025-05-20T12:00:00");
    const transactions = [
      transaction({ id: "ten", timestamp: "2025-05-20T10:00:00" }),
      transaction({ id: "eleven", timestamp: "2025-05-20T11:59:59" }),
      transaction({ id: "twelve", timestamp: "2025-05-20T12:00:00" }),
      transaction({ id: "nine", timestamp: "2025-05-20T09:59:59" }),
      transaction({ id: "day-before", timestamp: "2025-05-19T11:00:00" }),
      transaction({ id: "week-before", timestamp: "2025-05-10T11:00:00" }),
    ];
    const matching = (time: unknown, criteria: { now?: Date } = {}) =>
      ids(filterTransactions(transactions, { filters: { time } as Filters, ...criteria }));
    let report: MockInstance;

    beforeEach(() => {
      report = vi.spyOn(console, "error").mockImplementation(() => undefined);
    });

    it("keeps an hour range as [start, end)", () => {
      expect(matching({ startDate: "2025-05-20T10:00", endDate: "2025-05-20T12:00" })).toEqual(["ten", "eleven"]);
    });

    it("keeps the last 24 hours before the given now", () => {
      expect(matching({ preset: "24h" }, { now })).toEqual(["ten", "eleven", "nine"]);
      expect(matching({ preset: "1h" }, { now })).toEqual(["eleven"]);
      expect(matching({ preset: "7d" }, { now })).toEqual(["ten", "eleven", "nine", "day-before"]);
    });

    it("lets a preset win over the typed dates, as the resolver does", () => {
      const time = { preset: "1h", startDate: "2025-05-01", endDate: "2025-05-30" };

      expect(matching(time, { now })).toEqual(["eleven"]);
    });

    it("resolves a preset against the current time by default", () => {
      const recent = transaction({ id: "recent", timestamp: new Date(Date.now() - 60_000).toISOString() });

      expect(ids(filterTransactions([recent, ...transactions], { filters: { time: { preset: "1h" } } }))).toEqual([
        "recent",
      ]);
    });

    it("keeps a stored custom range as [from, to)", () => {
      const time = { preset: "custom", from: "2025-05-20T10:00:00+00:00", to: "2025-05-20T12:00:00+00:00" };
      const zone = process.env.TZ;
      process.env.TZ = "UTC";
      try {
        expect(matching(time)).toEqual(["ten", "eleven"]);
      } finally {
        process.env.TZ = zone;
      }
    });

    it("ignores an empty range", () => {
      expect(matching({})).toHaveLength(transactions.length);
      expect(matching({ startDate: "", endDate: "" })).toHaveLength(transactions.length);
      expect(report).not.toHaveBeenCalled();
    });

    it.each([
      ["an unparseable start", { startDate: "garbage", endDate: "2025-05-20" }],
      ["an unparseable end", { startDate: "2025-05-20", endDate: "garbage" }],
      ["an unparseable hour", { startDate: "2025-05-20T10:00", endDate: "2025-05-20T25:00" }],
      ["a reversed day range", { startDate: "2025-05-21", endDate: "2025-05-20" }],
      ["a reversed hour range", { startDate: "2025-05-20T12:00", endDate: "2025-05-20T10:00" }],
      ["an unparseable stored range", { preset: "custom", from: "garbage", to: "garbage" }],
    ])("reports %s and matches nothing", (_name, time) => {
      expect(matching(time)).toEqual([]);
      expect(report).toHaveBeenCalledTimes(1);
      expect(report).toHaveBeenCalledWith(expect.stringContaining("Unusable time range"));
    });

    it.each([
      ["a year below 1000", { startDate: "0500-01-01" }, undefined],
      ["an hour in a year below 1000", { startDate: "0999-01-01T10:00" }, undefined],
      ["a year above 9999", { preset: "24h" }, new Date(10000, 0, 2)],
    ])("reports %s as an unusable range and matches nothing", (_name, time, at) => {
      expect(matching(time, { now: at })).toEqual([]);
      expect(report).toHaveBeenCalledTimes(1);
      expect(report).toHaveBeenCalledWith(expect.stringContaining("Unusable time range"));
    });

    it.each([
      ["a start", { startDate: "2025-05-01" }],
      ["an end", { endDate: "2025-05-30" }],
    ])("matches nothing for a transaction whose timestamp does not parse, with %s set", (_name, time) => {
      const broken = transaction({ id: "broken", timestamp: "garbage" });

      expect(ids(filterTransactions([broken, ...transactions], { filters: { time } as Filters }))).not.toContain(
        "broken",
      );
    });

    it("keeps a transaction whose timestamp does not parse when no bound is set", () => {
      const broken = transaction({ id: "broken", timestamp: "garbage" });

      expect(ids(filterTransactions([broken], { filters: { time: {} } as Filters }))).toEqual(["broken"]);
    });

    it("accepts a now from another realm", () => {
      const foreign = runInNewContext("new Date(2025, 4, 20, 12, 0, 0)") as Date;

      expect(foreign instanceof Date).toBe(false);
      expect(matching({ preset: "1h" }, { now: foreign })).toEqual(["eleven"]);
      expect(report).not.toHaveBeenCalled();
    });

    it("reports an unknown preset by name and matches nothing", () => {
      expect(matching({ preset: "2h" }, { now })).toEqual([]);
      expect(report).toHaveBeenCalledWith(expect.stringContaining('"2h"'));
    });

    it("lists every accepted preset in the report", () => {
      matching({ preset: "2h" }, { now });

      expect(report).toHaveBeenCalledWith('Unknown time preset "2h": expected "1h", "24h", "7d", "30d" or "custom".');
    });

    it.each([new Date("garbage"), "2025-05-20", 3])("reports an invalid now %j and matches nothing", (invalid) => {
      expect(matching({ preset: "24h" }, { now: invalid as Date })).toEqual([]);
      expect(report).toHaveBeenCalledWith(expect.stringContaining("`now`"));
    });

    it.each([
      ["no getTime", {}],
      ["a getTime returning a finite number", { getTime: () => now.getTime() }],
    ])("reports a forged now with %s and matches nothing", (_name, extra) => {
      const forged = Object.assign({ [Symbol.toStringTag]: "Date" }, extra) as unknown as Date;

      expect(matching({ preset: "24h" }, { now: forged })).toEqual([]);
      expect(report).toHaveBeenCalledWith(expect.stringContaining("`now`"));
    });

    it("reports a bad criterion once, even with nothing to filter", () => {
      filterTransactions([], { filters: { time: { preset: "2h" } } });

      expect(report).toHaveBeenCalledTimes(1);
    });
  });

  describe.each(["America/New_York", "Pacific/Kiritimati"])("time range day bounds in %s", (zone) => {
    const originalTimeZone = process.env.TZ;

    beforeEach(() => {
      process.env.TZ = zone;
    });

    afterEach(() => {
      process.env.TZ = originalTimeZone;
    });

    const transactions = [
      transaction({ id: "before", timestamp: "2025-05-04T23:30:00" }),
      transaction({ id: "start-day", timestamp: "2025-05-05T00:30:00" }),
      transaction({ id: "end-day", timestamp: "2025-05-05T23:30:00" }),
      transaction({ id: "after", timestamp: "2025-05-06T00:30:00" }),
    ];
    const day = { startDate: "2025-05-05", endDate: "2025-05-05" };

    it("keeps the whole local end day and drops the day after", () => {
      expect(ids(filterTransactions(transactions, { filters: { time: day } }))).toEqual(["start-day", "end-day"]);
    });
  });

  describe("tpdex", () => {
    const scored = transaction({ id: "scored", tpdex: 40 });
    const good = transaction({ id: "good", tpdex: 95 });
    const running = transaction({ id: "running", tpdex: undefined });

    it("keeps scores inside the bounds", () => {
      expect(ids(filterTransactions([scored, good], { filters: { tpdex: { min: 90 } } }))).toEqual(["good"]);
      expect(ids(filterTransactions([scored, good], { filters: { tpdex: { max: 50 } } }))).toEqual(["scored"]);
    });

    it("excludes a transaction with no score once a bound is active", () => {
      // A missing score is not a low score and not a middle one. Substituting any value would
      // make a fabricated score indistinguishable from a measured one.
      expect(ids(filterTransactions([scored, running], { filters: { tpdex: { min: 0 } } }))).toEqual(["scored"]);
      expect(ids(filterTransactions([scored, running], { filters: { tpdex: { max: 100 } } }))).toEqual(["scored"]);
    });

    it("does not derive a score from the response time", () => {
      const fast = transaction({ id: "fast", responseTime: 1, tpdex: undefined });

      expect(filterTransactions([fast], { filters: { tpdex: { min: 90 } } })).toEqual([]);
    });
  });

  describe("cache status", () => {
    // These four must not collapse into each other. "Nothing was reported" and "the cache was
    // consulted and did not have it" are different facts, and only the second is a miss.
    it.each([
      ["an explicit status", { cacheStatus: "hit" as const }, "hit"],
      ["an explicit miss", { cacheStatus: "miss" as const }, "miss"],
      ["the legacy cached flag set", { cached: true }, "hit"],
      ["the legacy cached flag cleared", { cached: false }, "miss"],
      ["nothing reported at all", {}, "unknown"],
    ])("matches %s under %s", (_name, fields, expected) => {
      const subject = transaction({ id: "subject", ...fields });

      expect(ids(filterTransactions([subject], { filters: { cacheStatus: [expected] } }))).toEqual(["subject"]);
    });

    it("does not count a transaction that reported nothing as a miss", () => {
      // The defect this replaces: absence resolved to "miss", so a transaction that never said
      // anything about caching answered a question it was never asked.
      const silent = transaction({ id: "silent" });

      expect(filterTransactions([silent], { filters: { cacheStatus: ["miss"] } })).toEqual([]);
    });

    it("keeps an explicit not-cached apart from having said nothing", () => {
      const explicit = transaction({ id: "explicit", cached: false });
      const silent = transaction({ id: "silent" });

      expect(ids(filterTransactions([explicit, silent], { filters: { cacheStatus: ["miss"] } }))).toEqual(["explicit"]);
      expect(ids(filterTransactions([explicit, silent], { filters: { cacheStatus: ["unknown"] } }))).toEqual([
        "silent",
      ]);
    });

    it("matches an unrecognised status with the unknown filter only", () => {
      const transactions = [
        transaction({ id: "odd", cacheStatus: "revalidated" as never }),
        transaction({ id: "hit", cacheStatus: "hit" }),
      ];

      expect(ids(filterTransactions(transactions, { filters: { cacheStatus: ["unknown"] } }))).toEqual(["odd"]);
      expect(ids(filterTransactions(transactions, { filters: { cacheStatus: ["hit"] } }))).toEqual(["hit"]);
    });

    it("uses the explicit status when there is one", () => {
      const transactions = [
        transaction({ id: "hit", cacheStatus: "hit" }),
        transaction({ id: "stale", cacheStatus: "stale" }),
      ];

      expect(ids(filterTransactions(transactions, { filters: { cacheStatus: ["stale"] } }))).toEqual(["stale"]);
    });

    it("reads the legacy cached flag as a hit", () => {
      const transactions = [transaction({ id: "legacy", cached: true }), transaction({ id: "plain" })];

      expect(ids(filterTransactions(transactions, { filters: { cacheStatus: ["hit"] } }))).toEqual(["legacy"]);
    });

    it("treats no cache information at all as unknown rather than as a miss", () => {
      // This test asserted the opposite: no cache information read as a miss. It was the defect, written down.
      const transactions = [transaction({ id: "plain" }), transaction({ id: "hit", cacheStatus: "hit" })];

      expect(filterTransactions(transactions, { filters: { cacheStatus: ["miss"] } })).toEqual([]);
      expect(ids(filterTransactions(transactions, { filters: { cacheStatus: ["unknown"] } }))).toEqual(["plain"]);
    });
  });

  describe("search", () => {
    const transactions = [
      transaction({
        id: "users",
        url: "/api/users",
        httpRequestMethod: "GET",
        httpResponseStatusCode: 200,
        apiName: "users-api",
      }),
      transaction({
        id: "orders",
        url: "/api/orders",
        httpRequestMethod: "POST",
        httpResponseStatusCode: 404,
        apiName: "orders-api",
      }),
    ];

    it("matches the endpoint, the method, the status code and the api name", () => {
      expect(ids(filterTransactions(transactions, { search: "orders" }))).toEqual(["orders"]);
      expect(ids(filterTransactions(transactions, { search: "post" }))).toEqual(["orders"]);
      expect(ids(filterTransactions(transactions, { search: "404" }))).toEqual(["orders"]);
      expect(ids(filterTransactions(transactions, { search: "users-api" }))).toEqual(["users"]);
    });

    it("ignores case", () => {
      expect(ids(filterTransactions(transactions, { search: "ORDERS" }))).toEqual(["orders"]);
    });

    it("searches the fields the placeholder promises and no others", () => {
      // Scanning every value used to match ids, raw timestamps and "[object Object]".
      expect(filterTransactions(transactions, { search: "Website" })).toEqual([]);
      expect(filterTransactions(transactions, { search: "2025-05-20T10:30:00" })).toEqual([]);
    });

    it("ignores a whitespace-only term", () => {
      expect(ids(filterTransactions(transactions, { search: "  " }))).toEqual(["users", "orders"]);
    });
  });

  describe("facets combined", () => {
    it("requires every active facet to match", () => {
      const transactions = [
        transaction({ id: "a", httpRequestMethod: "GET", httpResponseStatusCode: 200 }),
        transaction({ id: "b", httpRequestMethod: "GET", httpResponseStatusCode: 500 }),
        transaction({ id: "c", httpRequestMethod: "POST", httpResponseStatusCode: 200 }),
      ];

      const filters = { method: ["GET"], status: ["2"] };
      expect(ids(filterTransactions(transactions, { filters }))).toEqual(["a"]);
    });

    it("applies the search on top of the facets", () => {
      const transactions = [
        transaction({ id: "a", url: "/api/users", httpRequestMethod: "GET" }),
        transaction({ id: "b", url: "/api/orders", httpRequestMethod: "GET" }),
      ];

      expect(ids(filterTransactions(transactions, { filters: { method: ["GET"] }, search: "orders" }))).toEqual(["b"]);
    });
  });

  describe("tags", () => {
    const transactions = [
      transaction({ id: "user", tags: { domain: "user", surface: "profile" } }),
      transaction({ id: "soap", tags: { protocol: "soap", format: "xml" } }),
      transaction({ id: "untagged" }),
    ];

    it("matches a key=value pair", () => {
      expect(ids(filterTransactions(transactions, { filters: { tags: ["domain=user"] } }))).toEqual(["user"]);
    });

    it("matches any of the selected pairs", () => {
      const filters = { tags: ["domain=user", "format=xml"] };

      expect(ids(filterTransactions(transactions, { filters }))).toEqual(["user", "soap"]);
    });

    it("does not match on the value alone", () => {
      // The key carries the meaning: a bare "user" would conflate domain=user with, say,
      // client=user, which is exactly the ambiguity the pair form exists to remove.
      expect(filterTransactions(transactions, { filters: { tags: ["user"] } })).toEqual([]);
    });

    it("excludes a transaction with no tags at all", () => {
      expect(ids(filterTransactions(transactions, { filters: { tags: ["domain=user"] } }))).not.toContain("untagged");
    });

    // `matches` is what the pair a naive reading of the value would make selects: none, for a value that is no object.
    it.each([
      ["absent", undefined, "env=prod", []],
      ["null", null, "env=prod", []],
      ["empty", {}, "env=prod", []],
      ["one tag", { env: "prod" }, "env=prod", ["tx-1"]],
      ["a string", "ab", "0=a", []],
      ["an array", ["env=prod"], "0=env=prod", []],
      ["a blank value", { env: "" }, "env=", ["tx-1"]],
      ["a number value", { env: 2 }, "env=2", ["tx-1"]],
      ["a null value", { env: null }, "env=null", []],
      ["an object value", { a: {} }, "a=[object Object]", []],
    ])("reads the tags, %s, in the filter and the search", (_label, tags, pair, matches) => {
      const tagged = [transaction({ tags: tags as Record<string, string> })];

      expect(ids(filterTransactions(tagged, { filters: { tags: [pair] } }))).toEqual(matches);
      expect(ids(filterTransactions(tagged, { search: "users" }))).toEqual(["tx-1"]);
      expect(filterTransactions(tagged, { search: "prod" })).toEqual([]);
    });
  });

  describe("facets this cannot answer client-side", () => {
    it("ignores a flags filter rather than guessing", () => {
      // Flags are per-user state held in their own HARP table, not transaction data, so a
      // transaction payload cannot answer the question at all.
      const transactions = [transaction({ id: "a" })];

      expect(ids(filterTransactions(transactions, { filters: { flags: ["favorite"] } }))).toEqual(["a"]);
    });
  });
});

describe("filterTransactions, a transaction with nothing recorded", () => {
  const without = [
    transaction({ id: "missing", httpResponseStatusCode: undefined, responseTime: undefined }),
    transaction({ id: "null", httpResponseStatusCode: null, responseTime: null }),
  ];

  it.each(["4", "200", "4xx"])("matches no status selection: %s", (value) => {
    expect(filterTransactions(without, { filters: { status: [value] } })).toEqual([]);
  });

  it("matches no class selected whole with a code excluded", () => {
    expect(filterTransactions(without, { filters: { status: ["2", "-204"] } })).toEqual([]);
  });

  it("still matches failure, which is its own status and not a code", () => {
    const failed = transaction({ id: "failed", status: "Failed", httpResponseStatusCode: null });

    expect(ids(filterTransactions([failed], { filters: { status: ["failure"] } }))).toEqual(["failed"]);
  });

  it.each(["undef", "null"])("is not found by searching %s", (search) => {
    expect(filterTransactions(without, { search })).toEqual([]);
  });

  it.each([{ min: 0 }, { max: 100 }, { min: 0, max: 100 }])("reads a null tpdex as absent: %o", (tpdex) => {
    const unscored = transaction({ id: "a", tpdex: null as unknown as undefined });

    expect(filterTransactions([unscored], { filters: { tpdex } })).toEqual([]);
  });
});

describe("filterTransactions over odd optional fields", () => {
  const odd = (overrides: Record<string, unknown>) => transaction(overrides as Partial<Transaction>);
  const found = (subject: Transaction, criteria: Parameters<typeof filterTransactions>[1]) =>
    filterTransactions([subject], criteria).length;

  it.each(NOT_NUMBERS)("neither searches nor filters a status code of %s", (_label, httpResponseStatusCode) => {
    const subject = odd({ httpResponseStatusCode });

    for (const search of ["200", "true", "object", "nan", "infinity"]) expect(found(subject, { search })).toBe(0);
    expect(found(subject, { filters: { status: ["2"] } })).toBe(0);
    expect(found(subject, { search: "users" })).toBe(1);
  });

  it.each(NOT_TEXTS)("does not search an API name of %s", (_label, apiName) => {
    const subject = odd({ apiName });

    for (const search of ["42", "true", "object"]) expect(found(subject, { search })).toBe(0);
    expect(found(subject, { search: "users" })).toBe(1);
  });

  it.each(NOT_NUMBERS)("matches no TPDEX range with a score of %s", (_label, tpdex) => {
    const subject = odd({ tpdex });

    expect(found(subject, { filters: { tpdex: { min: 0 } } })).toBe(0);
    expect(found(subject, { filters: { tpdex: { max: 100 } } })).toBe(0);
  });

  it.each(NOT_TEXTS)("finds no failure in a status of %s", (_label, status) => {
    expect(found(odd({ status }), { filters: { status: ["failure"] } })).toBe(0);
  });
});
