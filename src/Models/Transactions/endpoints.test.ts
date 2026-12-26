import { BLANK_NAMES } from "@msqd/lydia/hostileInputs.test-utils";
import { describe, expect, it } from "vitest";
import { apiNameOf, apiOf, endpointsOf, groupIds, isUnder, segmentsOf, UNKNOWN_API } from "./endpoints";
import { MAX_TREE_DEPTH } from "./treeDepth";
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
  apiName: "users-api",
  ...overrides,
});

// Raw data may carry anything as an `apiName`: each of these is no API name at all.
const NOT_A_NAME: unknown[] = [...BLANK_NAMES, 7, null, undefined, { name: "payments" }];

describe("apiNameOf", () => {
  it.each(NOT_A_NAME)("%j is the unknown API", (value) => {
    expect(apiNameOf(value)).toBe(UNKNOWN_API);
  });

  it.each([
    ["a name", "payments", "payments"],
    ["a name with surrounding spaces, kept verbatim", " payments ", " payments "],
    // Neither whitespace nor a C0 control, so a name, invisible in the tree: #370.
    ["a zero-width space only", "\u200b", "\u200b"],
  ])("%s", (_label, value, expected) => {
    expect(apiNameOf(value)).toBe(expected);
  });
});

describe("apiOf", () => {
  it.each([
    ["a named API", "users-api", "users-api"],
    ["no name", undefined, UNKNOWN_API],
    ["an empty name", "", UNKNOWN_API],
  ])("%s", (_label, apiName, expected) => {
    expect(apiOf(transaction({ apiName }))).toBe(expected);
  });
});

describe("an API name that is no name, for every user of the rule", () => {
  const sel = { type: "api" as const, apiName: UNKNOWN_API, segments: [] };

  it.each(NOT_A_NAME)("%j: apiOf, endpointsOf and isUnder agree on the unknown API", (apiName) => {
    const t = transaction({ url: "/api/x", apiName: apiName as string });
    expect(apiOf(t)).toBe(UNKNOWN_API);
    expect(endpointsOf([t])).toEqual([{ apiName: UNKNOWN_API, segments: ["api", "x"], count: 1 }]);
    expect(isUnder(t, sel)).toBe(true);
    expect(isUnder(t, { ...sel, apiName: "payments" })).toBe(false);
  });

  it("keeps a name with surrounding spaces verbatim, apart from the unnamed", () => {
    const t = transaction({ apiName: " payments " });
    expect(apiOf(t)).toBe(" payments ");
    expect(isUnder(t, { ...sel, apiName: " payments " })).toBe(true);
    expect(isUnder(t, { ...sel, apiName: "payments" })).toBe(false);
  });
});

describe("segmentsOf", () => {
  it.each([
    ["a path", "/api/users", ["api", "users"]],
    ["a query string", "/api/analytics/report?period=daily", ["api", "analytics", "report"]],
    ["a full URL, without scheme or host", "https://host/api/x", ["api", "x"]],
    ["a full URL with a port and a query", "http://host:8080/api/x?a=/b", ["api", "x"]],
    ["a bare host", "https://host", []],
    ["the root", "/", []],
    ["repeated slashes", "/api//x/", ["api", "x"]],
    ["a malformed URL", "//[x", ["[x"]],
  ])("%s", (_label, url, expected) => {
    expect(segmentsOf(transaction({ url }))).toEqual(expected);
  });
});

describe("isUnder", () => {
  const user = transaction({ id: "a", url: "/api/user" });
  const users = transaction({ id: "b", url: "/api/users/1" });
  const unnamed = transaction({ id: "c", url: "/api/x?y=1", apiName: undefined });
  const selection = (apiName: string, segments: string[]) => ({ type: "folder" as const, apiName, segments });

  it.each([
    ["the API itself", user, selection("users-api", []), true],
    ["another API", user, selection("other-api", []), false],
    ["a path prefix", users, selection("users-api", ["api"]), true],
    ["the exact path", user, selection("users-api", ["api", "user"]), true],
    ["a longer sibling name", users, selection("users-api", ["api", "user"]), false],
    ["a deeper selection", user, selection("users-api", ["api", "user", "1"]), false],
    ["the unknown API", unnamed, selection(UNKNOWN_API, []), true],
    ["under the unknown API", unnamed, selection(UNKNOWN_API, ["api", "x"]), true],
  ])("%s", (_label, t, sel, expected) => {
    expect(isUnder(t, sel)).toBe(expected);
  });

  it("matches a folded leaf, deeper than the tree, by its exact path only", () => {
    const head = "/a".repeat(MAX_TREE_DEPTH);
    const folded = transaction({ url: `${head}/x` });
    const deeper = transaction({ url: `${head}/x/y` });
    const sel = selection("users-api", segmentsOf(folded));
    expect(isUnder(folded, sel)).toBe(true);
    expect(isUnder(deeper, sel)).toBe(false);
  });
});

describe("endpointsOf", () => {
  it("counts transactions per API and exact path, query and host aside", () => {
    expect(
      endpointsOf([
        transaction({ id: "1", url: "/api/users" }),
        transaction({ id: "2", url: "/api/users?page=2" }),
        transaction({ id: "3", url: "/api/users/profile" }),
        transaction({ id: "4", url: "/api/users", apiName: undefined }),
        transaction({ id: "5", url: "/" }),
      ]),
    ).toEqual([
      { apiName: "users-api", segments: ["api", "users"], count: 2 },
      { apiName: "users-api", segments: ["api", "users", "profile"], count: 1 },
      { apiName: UNKNOWN_API, segments: ["api", "users"], count: 1 },
      { apiName: "users-api", segments: [], count: 1 },
    ]);
  });

  it("does not merge an API whose name looks like another's path", () => {
    expect(
      endpointsOf([transaction({ apiName: "a", url: "/b" }), transaction({ apiName: "a/b", url: "/" })]),
    ).toHaveLength(2);
  });

  it("is empty without transactions", () => {
    expect(endpointsOf([])).toEqual([]);
  });
});

describe("groupIds", () => {
  it.each([
    "1",
    "0",
    "1000",
    "2024",
    "550e8400-e29b-41d4-a716-446655440000",
    "550E8400-E29B-41D4-A716-446655440000",
    "507f1f77bcf86cd799439011",
    "abcdefabcdefabcdefa1",
    "01ARZ3NDEKTSV4RRFFQ69G5FAV",
    "01arz3ndektsv4rrffq69g5fav",
  ])("groups %j", (segment) => {
    expect(groupIds(segment)).toBe("{id}");
  });

  it.each([
    "v1",
    "2024-01",
    "cafe",
    "added-decade-facade-bed",
    "users",
    "{id}",
    "12a",
    "1.5",
    "-1",
    // 19 characters: one short of an id.
    "abcdefabcdefabcde12",
    "g07f1f77bcf86cd799439011",
    // Not ULIDs: the letter U, a first character past 7, 27 characters.
    "01ARZ3NDEKTSV4RRFFQ69G5FAU",
    "81ARZ3NDEKTSV4RRFFQ69G5FAV",
    "01ARZ3NDEKTSV4RRFFQ69G5FAVX",
  ])("keeps %j", (segment) => {
    expect(groupIds(segment)).toBe(segment);
  });

  it("returns on a segment of millions of characters, well under a second", () => {
    const hex = `${"a".repeat(10_000_000)}1`;
    const word = `${"1".repeat(10_000_000)}x`;
    const start = performance.now();

    const grouped = [groupIds(hex), groupIds(word)];

    expect(performance.now() - start).toBeLessThan(500);
    expect(grouped[0]).toBe("{id}");
    // Compared as a boolean: a failure would otherwise print the ten million characters.
    expect(grouped[1] === word).toBe(true);
  });
});

describe("groupSegment", () => {
  const user = (id: string) => transaction({ id, url: `/users/${id}` });
  const selection = { type: "endpoint" as const, apiName: "users-api", segments: ["users", "{id}"] };

  it("counts the paths it groups as one, and selects them all", () => {
    const transactions = [user("1"), user("2"), transaction({ id: "me", url: "/users/me" })];

    expect(endpointsOf(transactions, { groupSegment: groupIds })).toEqual([
      { apiName: "users-api", segments: ["users", "{id}"], count: 2 },
      { apiName: "users-api", segments: ["users", "me"], count: 1 },
    ]);
    expect(transactions.filter((t) => isUnder(t, selection, { groupSegment: groupIds })).map((t) => t.id)).toEqual([
      "1",
      "2",
    ]);
  });

  it("applies the function it is given, not groupIds", () => {
    const groupSegment = (segment: string) => (segment.startsWith("usr_") ? ":user" : segment);
    const t = transaction({ url: "/users/usr_a/orders/7" });

    expect(endpointsOf([t], { groupSegment })[0]?.segments).toEqual(["users", ":user", "orders", "7"]);
    expect(isUnder(t, { apiName: "users-api", segments: ["users", ":user", "orders", "7"] }, { groupSegment })).toBe(
      true,
    );
  });

  it.each([
    ["empty", ""],
    ["spaces", "   "],
    ["a control character", "\u0000"],
    ["undefined", undefined],
    ["null", null],
    ["a number", 7],
    ["an object", {}],
    // A segment holds no slash: the tree would read two, and the filter one.
    ["a path", "a/b"],
    ["a slash", "/"],
  ])("leaves the segment as is when the function returns %s", (_label, value) => {
    const groupSegment = () => value as string;
    const t = user("1");

    expect(endpointsOf([t], { groupSegment })[0]?.segments).toEqual(["users", "1"]);
    expect(isUnder(t, { apiName: "users-api", segments: ["users", "1"] }, { groupSegment })).toBe(true);
  });

  it.each([{}, { groupSegment: undefined }, { groupSegment: null as unknown as undefined }])(
    "changes nothing with the options %j",
    (options) => {
      const t = user("1");

      expect(endpointsOf([t], options)).toEqual(endpointsOf([t]));
      expect(isUnder(t, selection, options)).toBe(false);
      expect(isUnder(t, { ...selection, segments: ["users", "1"] }, options)).toBe(true);
    },
  );
});
