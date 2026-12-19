import { describe, expect, it } from "vitest";
import { apiNameOf, apiOf, endpointsOf, isUnder, segmentsOf, UNKNOWN_API } from "./endpoints";
import { MAX_TREE_DEPTH } from "./treeDepth";
import type { Transaction } from "./types";

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: "tx-1",
  url: "/api/users",
  method: "GET",
  status: "Successful",
  statusCode: 200,
  timestamp: "2025-05-20T10:30:00",
  responseTime: 120,
  client: "Website",
  apiName: "users-api",
  ...overrides,
});

// Raw data may carry anything as an `apiName`: each of these is no API name at all.
const NOT_A_NAME: [string, unknown][] = [
  ["empty", ""],
  ["spaces only", "  "],
  ["a no-break space only", "\u00a0"],
  ["a C0 control only", "\u0001"],
  ["a no-break space then a C0 control", "\u00a0\u0001"],
  ["a C0 control then a no-break space", "\u0001\u00a0"],
  ["a C0 control between spaces", " \u001f "],
  ["C0 controls and whitespace", "\t\u0000\n"],
  ["a number", 7],
  ["null", null],
  ["undefined", undefined],
  ["an object", { name: "payments" }],
];

describe("apiNameOf", () => {
  it.each(NOT_A_NAME)("%s is the unknown API", (_label, value) => {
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

  it.each(NOT_A_NAME)("%s: apiOf, endpointsOf and isUnder agree on the unknown API", (_label, apiName) => {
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
