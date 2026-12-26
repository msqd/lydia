import { groupIds, type Selection } from "@msqd/lydia/Models/Transactions/endpoints";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import { act, renderHook } from "@testing-library/react";
import { useLayoutEffect } from "react";
import { describe, expect, it } from "vitest";
import { useClientSideTransactions } from "./useClientSideTransactions";

const transaction = (id: string, overrides: Partial<Transaction> = {}): Transaction => ({
  id,
  url: "/api/users",
  method: "GET",
  status: "Successful",
  statusCode: 200,
  timestamp: "2025-05-20T10:30:00",
  responseTime: 120,
  client: "Website",
  ...overrides,
});

const manyTransactions = Array.from({ length: 25 }, (_, index) => transaction(`tx-${index}`));

const ids = (transactions: Transaction[]) => transactions.map((item) => item.id);

describe("useClientSideTransactions", () => {
  it("hands back a page of transactions and the totals the page cannot infer", () => {
    const { result } = renderHook(() => useClientSideTransactions(manyTransactions, { itemsPerPage: 10 }));

    expect(result.current.transactions).toHaveLength(10);
    expect(result.current.total).toBe(25);
    expect(result.current.pageCount).toBe(3);
    expect(result.current.page).toBe(1);
  });

  it("moves the window when the page changes", () => {
    const { result } = renderHook(() => useClientSideTransactions(manyTransactions, { itemsPerPage: 10 }));

    act(() => result.current.onPageChange(3));

    expect(ids(result.current.transactions)).toEqual(["tx-20", "tx-21", "tx-22", "tx-23", "tx-24"]);
  });

  it("offers status classes with their codes, and narrows on a class minus a code", () => {
    const transactions = [
      transaction("ok"),
      transaction("missing", { statusCode: 404 }),
      transaction("invalid", { statusCode: 422 }),
    ];
    const { result } = renderHook(() => useClientSideTransactions(transactions));

    expect(result.current.facets.status?.map((option) => option.name)).toEqual(["2", "4"]);
    expect(result.current.facets.status?.[1]?.under?.map((code) => code.name)).toEqual(["404", "422"]);

    act(() => result.current.onFiltersChange("status", ["4", "-404"]));

    expect(ids(result.current.transactions)).toEqual(["invalid"]);
  });

  it("narrows on a facet selection and returns to the first page", () => {
    const transactions = [transaction("a", { method: "GET" }), transaction("b", { method: "POST" })];
    const { result } = renderHook(() => useClientSideTransactions(transactions, { itemsPerPage: 1 }));

    act(() => result.current.onPageChange(2));
    act(() => result.current.onFiltersChange("method", ["POST"]));

    expect(result.current.page).toBe(1);
    expect(ids(result.current.transactions)).toEqual(["b"]);
    expect(result.current.total).toBe(1);
  });

  it("narrows on a search term and returns to the first page", () => {
    const transactions = [transaction("a", { url: "/api/users" }), transaction("b", { url: "/api/orders" })];
    const { result } = renderHook(() => useClientSideTransactions(transactions, { itemsPerPage: 1 }));

    act(() => result.current.onPageChange(2));
    act(() => result.current.onSearchChange("orders"));

    expect(result.current.page).toBe(1);
    expect(ids(result.current.transactions)).toEqual(["b"]);
  });

  it("clears filters, search and page together on reset", () => {
    const { result } = renderHook(() => useClientSideTransactions(manyTransactions, { itemsPerPage: 10 }));

    act(() => result.current.onFiltersChange("method", ["POST"]));
    act(() => result.current.onSearchChange("nothing"));
    act(() => result.current.onResetFilters());

    expect(result.current.filters).toEqual({});
    expect(result.current.search).toBe("");
    expect(result.current.page).toBe(1);
    expect(result.current.total).toBe(25);
  });

  it("returns to the first page when a facet selection changes", () => {
    const { result } = renderHook(() => useClientSideTransactions(manyTransactions, { itemsPerPage: 10 }));

    act(() => result.current.onPageChange(3));
    act(() => result.current.onFiltersChange("endpoint", ["/api/users"]));

    expect(result.current.page).toBe(1);
    expect(result.current.transactions).toHaveLength(10);
  });

  it("clamps the page when the list shrinks underneath it", () => {
    const { result, rerender } = renderHook(({ items }) => useClientSideTransactions(items, { itemsPerPage: 10 }), {
      initialProps: { items: manyTransactions },
    });

    act(() => result.current.onPageChange(3));
    rerender({ items: manyTransactions.slice(0, 5) });

    expect(result.current.page).toBe(1);
    expect(result.current.transactions).toHaveLength(5);
  });

  it("remembers the page it was asked for when the list grows back", () => {
    const { result, rerender } = renderHook(({ items }) => useClientSideTransactions(items, { itemsPerPage: 10 }), {
      initialProps: { items: manyTransactions },
    });

    act(() => result.current.onPageChange(3));
    rerender({ items: manyTransactions.slice(0, 5) });
    rerender({ items: manyTransactions });

    expect(result.current.page).toBe(3);
  });

  describe("a page it should never be asked for", () => {
    // These come from a URL: an absent param reads as 0, a malformed one as NaN, and a negative
    // page used to slice from the end of the list and render a window from the middle.
    it.each([0, -1, Number.NaN])("shows the first page rather than a window from nowhere: %s", (page) => {
      const { result } = renderHook(() => useClientSideTransactions(manyTransactions, { itemsPerPage: 10 }));

      act(() => result.current.onPageChange(page));

      expect(result.current.page).toBe(1);
      expect(ids(result.current.transactions)).toEqual(manyTransactions.slice(0, 10).map((item) => item.id));
    });
  });

  it("reports one empty page rather than none when nothing matches", () => {
    const { result } = renderHook(() => useClientSideTransactions(manyTransactions, { itemsPerPage: 10 }));

    act(() => result.current.onSearchChange("no-such-endpoint"));

    expect(result.current.transactions).toEqual([]);
    expect(result.current.total).toBe(0);
    expect(result.current.pageCount).toBe(1);
  });

  it("starts from the filters it is given, so a consumer can restore a view", () => {
    const transactions = [transaction("a", { method: "GET" }), transaction("b", { method: "POST" })];
    const { result } = renderHook(() =>
      useClientSideTransactions(transactions, { initialFilters: { method: ["POST"] }, initialSearch: "" }),
    );

    expect(ids(result.current.transactions)).toEqual(["b"]);
  });
});

describe("useClientSideTransactions under a tree node", () => {
  const transactions = [
    transaction("one", { apiName: "a", url: "/users/1" }),
    transaction("two", { apiName: "a", url: "/users/2", method: "POST" }),
    transaction("orders", { apiName: "a", url: "/orders", method: "DELETE" }),
  ];
  const selectedPath: Selection = { type: "endpoint", apiName: "a", segments: ["users", "{id}"] };

  it("keeps the transactions of the selected node, grouped as the tree groups them", () => {
    const { result } = renderHook(() =>
      useClientSideTransactions(transactions, { selectedPath, groupSegment: groupIds }),
    );

    expect(ids(result.current.transactions)).toEqual(["one", "two"]);
    expect(result.current.total).toBe(2);
    expect(result.current.facets.method?.map((option) => option.name)).toEqual(["GET", "POST"]);
  });

  it("follows the selection", () => {
    const { result, rerender } = renderHook(
      ({ path }) => useClientSideTransactions(transactions, { selectedPath: path, groupSegment: groupIds }),
      { initialProps: { path: selectedPath as Selection | null } },
    );

    rerender({ path: { type: "endpoint", apiName: "a", segments: ["orders"] } });
    expect(ids(result.current.transactions)).toEqual(["orders"]);

    rerender({ path: null });
    expect(result.current.total).toBe(3);
  });

  it("matches the path as written without groupSegment", () => {
    const { result } = renderHook(() => useClientSideTransactions(transactions, { selectedPath }));

    expect(result.current.total).toBe(0);
  });

  it("narrows nothing with groupSegment alone", () => {
    const { result } = renderHook(() => useClientSideTransactions(transactions, { groupSegment: groupIds }));

    expect(result.current.total).toBe(3);
  });
});

describe("useClientSideTransactions on a change of node", () => {
  const under = (apiName: string, segment: string) =>
    Array.from({ length: 5 }, (_, index) =>
      transaction(`${apiName}-${segment}-${index}`, { apiName, url: `/${segment}/${index}` }),
    );
  const all = [...under("a", "users"), ...under("a", "orders"), ...under("b", "users")];
  const node = (apiName: string, segment: string): Selection => ({
    type: "folder",
    apiName,
    segments: [segment],
  });
  const users = node("a", "users");

  /** The hook on page 3 of `users`, and what every one of its renders returned to the consumer since. */
  const onPageThree = () => {
    const returned: { page: number; ids: string[] }[] = [];
    const hook = renderHook(
      ({ path, items }) => {
        const list = useClientSideTransactions(items, { selectedPath: path, itemsPerPage: 2 });
        returned.push({ page: list.page, ids: ids(list.transactions) });
        return list;
      },
      { initialProps: { path: users as Selection | null, items: all } },
    );
    act(() => hook.result.current.onPageChange(3));
    returned.length = 0;
    return { ...hook, returned, items: all };
  };

  it.each([
    ["another node", node("a", "orders"), ["a-orders-0", "a-orders-1"]],
    ["the same path under another API", node("b", "users"), ["b-users-0", "b-users-1"]],
    ["no node", null, ["a-users-0", "a-users-1"]],
  ])("goes to page 1 for %s, never returning another page", (_label, path, expected) => {
    const { rerender, returned, items } = onPageThree();

    rerender({ path, items });

    expect(returned.length).toBeGreaterThan(0);
    for (const list of returned) expect(list).toEqual({ page: 1, ids: expected });
  });

  it("goes to page 1 from no node to a node", () => {
    const { result, rerender, returned, items } = onPageThree();
    rerender({ path: null, items });
    act(() => result.current.onPageChange(4));
    returned.length = 0;

    rerender({ path: users, items });

    expect(returned.length).toBeGreaterThan(0);
    for (const list of returned) expect(list).toEqual({ page: 1, ids: ["a-users-0", "a-users-1"] });
  });

  it("does not return to the old page when the previous node is selected again", () => {
    const { result, rerender, items } = onPageThree();

    rerender({ path: node("a", "orders"), items });
    rerender({ path: users, items });

    expect(result.current.page).toBe(1);
  });

  it("turns the pages of the new node", () => {
    const { result, rerender, items } = onPageThree();
    rerender({ path: node("a", "orders"), items });

    act(() => result.current.onPageChange(2));

    expect(ids(result.current.transactions)).toEqual(["a-orders-2", "a-orders-3"]);
  });

  it.each([
    ["a new object naming the same node", { path: node("a", "users"), items: all }],
    ["refreshed transactions", { path: users, items: [...all] }],
  ])("keeps page 3 for %s", (_label, props) => {
    const { rerender, returned } = onPageThree();

    rerender(props);

    expect(returned.length).toBeGreaterThan(0);
    for (const list of returned) expect(list).toEqual({ page: 3, ids: ["a-users-4"] });
  });

  it("goes to page 1 and keeps the active filter", () => {
    const { result, rerender, returned, items } = onPageThree();
    act(() => result.current.onFiltersChange("method", ["GET"]));
    act(() => result.current.onPageChange(3));
    returned.length = 0;

    rerender({ path: node("a", "orders"), items });

    expect(result.current.filters).toEqual({ method: ["GET"] });
    expect(returned.length).toBeGreaterThan(0);
    for (const list of returned) expect(list).toEqual({ page: 1, ids: ["a-orders-0", "a-orders-1"] });
  });
});

describe("useClientSideTransactions called from an effect that depends on its result", () => {
  /** Calls a setter after every commit: the effect's dependency is new on each render. */
  const calledOnEachRender = (call: (list: ReturnType<typeof useClientSideTransactions>) => void) =>
    renderHook(() => {
      const list = useClientSideTransactions(manyTransactions, { itemsPerPage: 10 });
      useLayoutEffect(() => call(list), [list]);
      return list;
    });

  it.each([2, Number.NaN])("settles when onPageChange is given the page it has: %s", (page) => {
    const { result } = calledOnEachRender((list) => list.onPageChange(page));

    expect(result.current.page).toBe(Number.isNaN(page) ? 1 : page);
  });

  it("settles when onSearchChange is given the search it has", () => {
    const { result } = calledOnEachRender((list) => list.onSearchChange("users"));

    expect(result.current.search).toBe("users");
    expect(result.current.total).toBe(25);
  });

  // Each call builds new filters, so these two never settle: that is how the hook has always behaved.
  it.each([
    ["onFiltersChange", (list) => list.onFiltersChange("method", ["GET"])],
    ["onResetFilters", (list) => list.onResetFilters()],
  ] satisfies [string, Parameters<typeof calledOnEachRender>[0]][])(
    "renders again for every call of %s",
    (_name, call) => {
      expect(() => calledOnEachRender(call)).toThrow("Maximum update depth exceeded");
    },
  );
});
