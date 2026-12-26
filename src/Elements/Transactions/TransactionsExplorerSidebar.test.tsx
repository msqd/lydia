import { BLANK_NAMES } from "@msqd/lydia/hostileInputs.test-utils";
import { type EndpointCount, endpointsOf, groupIds, isUnder } from "@msqd/lydia/Models/Transactions/endpoints";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ComponentProps, StrictMode, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { growthRatio, LINEAR_GROWTH_LIMIT } from "@/linearTime.test-utils";
import { buildApiTree, type Selection, TransactionsExplorerSidebar } from "./TransactionsExplorerSidebar";

// Each row draws one node icon each time it renders, and nothing else draws these.
const rowRender = vi.hoisted(() => vi.fn());
vi.mock("@heroicons/react/24/outline", async (importOriginal) => {
  const icons = await importOriginal<typeof import("@heroicons/react/24/outline")>();
  const counted = (Icon: typeof icons.FolderIcon) => (props: ComponentProps<typeof icons.FolderIcon>) => {
    rowRender();
    return <Icon {...props} />;
  };
  return {
    ...icons,
    DocumentIcon: counted(icons.DocumentIcon),
    FolderIcon: counted(icons.FolderIcon),
    FolderOpenIcon: counted(icons.FolderOpenIcon),
  };
});

const mockTransactions: [Transaction, ...Transaction[]] = [
  {
    id: "tx001",
    url: "/api/users",
    httpRequestMethod: "GET",
    status: "Successful",
    httpResponseStatusCode: 200,
    timestamp: "2025-05-20T10:00:00",
    responseTime: 100,
    client: "Mobile App",
    apiName: "users-api",
    userAgentOriginal: "TestApp/1.0",
    networkPeerAddress: "192.168.1.1",
  },
  {
    id: "tx002",
    url: "/api/users/profile",
    httpRequestMethod: "GET",
    status: "Successful",
    httpResponseStatusCode: 200,
    timestamp: "2025-05-20T10:05:00",
    responseTime: 150,
    client: "Website",
    apiName: "users-api",
    userAgentOriginal: "Chrome/120",
    networkPeerAddress: "192.168.1.2",
  },
  {
    id: "tx003",
    url: "/api/products",
    httpRequestMethod: "GET",
    status: "Successful",
    httpResponseStatusCode: 200,
    timestamp: "2025-05-20T10:10:00",
    responseTime: 200,
    client: "Admin Dashboard",
    apiName: "products-api",
    userAgentOriginal: "AdminPanel/2.0",
    networkPeerAddress: "192.168.1.3",
  },
];

const mockEndpoints = endpointsOf(mockTransactions);

describe("TransactionsExplorerSidebar", () => {
  it("renders with default props", () => {
    render(<TransactionsExplorerSidebar endpoints={mockEndpoints} />);
    expect(screen.getByText("API Endpoints")).toBeInTheDocument();
  });

  it("displays API names and transaction counts", () => {
    render(<TransactionsExplorerSidebar endpoints={mockEndpoints} />);

    expect(screen.getByText("users-api")).toBeInTheDocument();
    expect(screen.getByText("products-api")).toBeInTheDocument();

    // Check transaction counts
    const countElements = screen.getAllByText("2");
    expect(countElements.length).toBeGreaterThan(0); // users-api count
    expect(screen.getByText("1")).toBeInTheDocument(); // products-api count
  });

  it("shows empty state when no transactions", () => {
    render(<TransactionsExplorerSidebar endpoints={[]} />);
    expect(screen.getByText("No APIs found")).toBeInTheDocument();
  });

  it("calls onSelect when API is clicked", () => {
    const onSelect = vi.fn();
    render(<TransactionsExplorerSidebar endpoints={mockEndpoints} onSelect={onSelect} />);

    fireEvent.click(screen.getByText("users-api"));
    expect(onSelect).toHaveBeenCalledWith({ type: "api", apiName: "users-api", segments: [] });
  });

  it("calls onToggleExpand when API is clicked", () => {
    const onToggleExpand = vi.fn();
    render(<TransactionsExplorerSidebar endpoints={mockEndpoints} onToggleExpand={onToggleExpand} />);

    fireEvent.click(screen.getByText("users-api"));
    expect(onToggleExpand).toHaveBeenCalledWith("users-api");
  });

  /**
   * The chevron is a button with only an icon in it. Unnamed, a screen reader
   * announces "button" and nothing else, once per folder (axe `button-name`).
   */
  it("names each disclosure button by its node, and says whether it is open", () => {
    const onToggleExpand = vi.fn();
    render(
      <TransactionsExplorerSidebar
        endpoints={mockEndpoints}
        expandedNodes={new Set(["users-api"])}
        onToggleExpand={onToggleExpand}
      />,
    );

    const open = screen.getByRole("button", { name: "users-api" });
    expect(open).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "products-api" })).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(open);
    expect(onToggleExpand).toHaveBeenCalledWith("users-api");
  });

  it("selects and toggles a node from the keyboard", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onToggleExpand = vi.fn();
    render(
      <TransactionsExplorerSidebar endpoints={mockEndpoints} onSelect={onSelect} onToggleExpand={onToggleExpand} />,
    );

    await user.tab(); // the disclosure chevron
    await user.tab(); // the row
    expect(screen.getByText("products-api").closest("button")).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenLastCalledWith({ type: "api", apiName: "products-api", segments: [] });
    expect(onToggleExpand).toHaveBeenCalledWith("products-api");

    await user.keyboard(" ");
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it("renders a node without children as a leaf, even when it is marked expanded", () => {
    const onToggleExpand = vi.fn();
    render(
      <TransactionsExplorerSidebar
        endpoints={[{ apiName: "solo-api", segments: [], count: 4 }]}
        expandedNodes={new Set(["solo-api"])}
        onToggleExpand={onToggleExpand}
      />,
    );

    expect(screen.getByText("solo-api")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "solo-api" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("solo-api"));
    expect(onToggleExpand).not.toHaveBeenCalled();
  });

  it("shows expanded nodes when in expandedNodes set", () => {
    const expandedNodes = new Set(["users-api"]);
    render(<TransactionsExplorerSidebar endpoints={mockEndpoints} expandedNodes={expandedNodes} />);

    // Should show child nodes when expanded
    expect(screen.getByText("api")).toBeInTheDocument();
  });

  it("highlights selected path", () => {
    render(
      <TransactionsExplorerSidebar
        endpoints={mockEndpoints}
        selected={{ type: "api", apiName: "users-api", segments: [] }}
      />,
    );

    // Find the clickable container div that has the background color
    const selectedNode = screen.getByText("users-api").closest(".cursor-pointer");
    expect(selectedNode).toHaveClass("bg-info-50");
  });

  it("reports the structured selection of a nested node", () => {
    const onSelect = vi.fn();
    render(
      <TransactionsExplorerSidebar
        endpoints={mockEndpoints}
        expandedNodes={new Set(["users-api", "users-api/api", "users-api/api/users"])}
        onSelect={onSelect}
      />,
    );

    fireEvent.click(screen.getByText("profile"));
    expect(onSelect).toHaveBeenCalledWith({
      type: "endpoint",
      apiName: "users-api",
      segments: ["api", "users", "profile"],
    });
  });

  describe("expansion", () => {
    it("expands and collapses on its own when expandedNodes is not given", () => {
      render(<TransactionsExplorerSidebar endpoints={mockEndpoints} />);
      expect(screen.queryByText("api")).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "users-api" }));
      expect(screen.getByText("api")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "users-api" }));
      expect(screen.queryByText("api")).not.toBeInTheDocument();
    });

    it("reports changes of its own expansion through onToggleExpand", () => {
      const onToggleExpand = vi.fn();
      render(<TransactionsExplorerSidebar endpoints={mockEndpoints} onToggleExpand={onToggleExpand} />);

      fireEvent.click(screen.getByRole("button", { name: "users-api" }));
      expect(onToggleExpand).toHaveBeenCalledWith("users-api");
      expect(screen.getByText("api")).toBeInTheDocument();
    });

    it("leaves expansion to the caller when expandedNodes is given", () => {
      const onToggleExpand = vi.fn();
      render(
        <TransactionsExplorerSidebar
          endpoints={mockEndpoints}
          expandedNodes={new Set()}
          onToggleExpand={onToggleExpand}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: "users-api" }));
      expect(onToggleExpand).toHaveBeenCalledWith("users-api");
      expect(screen.queryByText("api")).not.toBeInTheDocument();
    });
  });

  it("supports custom title", () => {
    render(<TransactionsExplorerSidebar endpoints={mockEndpoints} title="Custom API Explorer" />);

    expect(screen.getByText("Custom API Explorer")).toBeInTheDocument();
  });

  it("supports custom className", () => {
    const { container } = render(<TransactionsExplorerSidebar endpoints={mockEndpoints} className="custom-class" />);

    expect(container.firstChild).toHaveClass("custom-class");
  });

  it("shows folder and endpoint icons", () => {
    const expandedNodes = new Set(["users-api"]);
    render(<TransactionsExplorerSidebar endpoints={mockEndpoints} expandedNodes={expandedNodes} />);

    // Check for SVG icons in the tree structure
    const container = screen.getByText("users-api").closest("div");
    const svgIcons = container?.querySelectorAll("svg");
    expect(svgIcons).toBeDefined();
    expect(svgIcons!.length).toBeGreaterThan(0);
  });

  it("handles chevron button clicks", () => {
    const onToggleExpand = vi.fn();
    render(<TransactionsExplorerSidebar endpoints={mockEndpoints} onToggleExpand={onToggleExpand} />);

    // Find and click the chevron button
    const chevronButtons = screen.getAllByRole("button");
    const chevronButton = chevronButtons.find(
      (btn) => btn.querySelector("svg") && btn.classList.contains("hover:bg-gray-200"),
    );

    if (chevronButton) {
      fireEvent.click(chevronButton);
      expect(onToggleExpand).toHaveBeenCalled();
    }
  });
});

describe("buildApiTree", () => {
  const countsOf = (transactions: Transaction[]) =>
    Object.fromEntries(
      buildApiTree(endpointsOf(transactions)).flatMap(function flatten(node): [string, number | undefined][] {
        return [[node.id, node.transactionCount], ...(node.children ?? []).flatMap(flatten)];
      }),
    );

  it.each([
    [
      "a transaction without apiName under the unknown-API node",
      [{ url: "/api/a", apiName: undefined }],
      { "unknown-api": 1, "unknown-api/api": 1, "unknown-api/api/a": 1 },
    ],
    [
      "a query string dropped from the node",
      [{ url: "/api/analytics/report?period=daily" }],
      { "users-api": 1, "users-api/api": 1, "users-api/api/analytics": 1, "users-api/api/analytics/report": 1 },
    ],
    [
      "a full URL without host node",
      [{ url: "https://host/api/x" }],
      { "users-api": 1, "users-api/api": 1, "users-api/api/x": 1 },
    ],
    [
      "a name that is only a prefix of another not counted",
      [{ url: "/api/user" }, { url: "/api/users/1" }],
      {
        "users-api": 2,
        "users-api/api": 2,
        "users-api/api/user": 1,
        "users-api/api/users": 1,
        "users-api/api/users/1": 1,
      },
    ],
  ])("%s", (_label, overrides, expected) => {
    const transactions = overrides.map((o, i) => ({ ...mockTransactions[0], id: `t${i}`, ...o }));
    expect(countsOf(transactions)).toEqual(expected);
  });

  it("carries the selection each node reports", () => {
    const [products] = buildApiTree(mockEndpoints);
    expect(products?.apiName).toBe("products-api");
    expect(products?.children?.[0]?.segments).toEqual(["api"]);
  });

  it("builds correct tree structure", () => {
    const tree = buildApiTree(mockEndpoints);

    expect(tree).toHaveLength(2); // users-api and products-api
    expect(tree[0]?.name).toBe("products-api"); // sorted alphabetically
    expect(tree[1]?.name).toBe("users-api");

    // Check transaction counts
    expect(tree.find((node) => node.name === "users-api")?.transactionCount).toBe(2);
    expect(tree.find((node) => node.name === "products-api")?.transactionCount).toBe(1);
  });

  it("sums the counts the endpoints carry, up every level", () => {
    const tree = buildApiTree([
      { apiName: "a", segments: ["x"], count: 40 },
      { apiName: "a", segments: ["x", "y"], count: 2 },
      { apiName: "a", segments: ["z"], count: 100 },
    ]);
    expect(
      Object.fromEntries(
        tree.flatMap(function flat(n): [string, number | undefined][] {
          return [[n.id, n.transactionCount], ...(n.children ?? []).flatMap(flat)];
        }),
      ),
    ).toEqual({ a: 142, "a/x": 42, "a/x/y": 2, "a/z": 100 });
  });

  it("handles empty endpoints array", () => {
    const tree = buildApiTree([]);
    expect(tree).toHaveLength(0);
  });

  // Endpoints reach the tree straight from a server's JSON: whatever they hold, it neither throws nor misleads.
  const idsAndCounts = (endpoints: unknown) =>
    Object.fromEntries(
      buildApiTree(endpoints as EndpointCount[]).flatMap(function flat(n): [string, number | undefined][] {
        return [[n.id, n.transactionCount], ...(n.children ?? []).flatMap(flat)];
      }),
    );

  it.each([...BLANK_NAMES, null, undefined, 42, {}])("groups the apiName %j under the unknown API", (apiName) => {
    expect(idsAndCounts([{ apiName, segments: ["x"], count: 3 }])).toEqual({ "unknown-api": 3, "unknown-api/x": 3 });
  });

  it("keeps a name with surrounding spaces verbatim", () => {
    expect(idsAndCounts([{ apiName: " payments ", segments: [], count: 2 }])).toEqual({ " payments ": 2 });
  });

  it("sorts an unnamed API with the named ones without throwing", () => {
    const tree = buildApiTree([
      { apiName: null, segments: [], count: 1 },
      { apiName: "a", segments: [], count: 1 },
    ] as unknown as EndpointCount[]);
    expect(tree.map((node) => node.name)).toEqual(["a", "unknown-api"]);
  });

  it.each([
    ["a string", "5"],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["negative", -4],
    ["null", null],
    ["missing", undefined],
    ["an object", {}],
  ])("counts a count that is %s as 0, never concatenated", (_label, count) => {
    expect(
      idsAndCounts([
        { apiName: "a", segments: ["x"], count: 3 },
        { apiName: "a", segments: ["x"], count },
      ]),
    ).toEqual({ a: 3, "a/x": 3 });
  });

  it("keeps a valid count of 0", () => {
    expect(idsAndCounts([{ apiName: "a", segments: ["x"], count: 0 }])).toEqual({ a: 0, "a/x": 0 });
  });

  it("gives one node to segments that spell the same path", () => {
    expect(
      idsAndCounts([
        { apiName: "a", segments: ["a/b", "c"], count: 1 },
        { apiName: "a", segments: ["a", "b", "c"], count: 2 },
      ]),
    ).toEqual({ a: 3, "a/a": 3, "a/a/b": 3, "a/a/b/c": 3 });
  });

  it.each([
    ["an empty string", ["", "x"]],
    ["only slashes", ["/", "x", "//"]],
    ["a non-string", [null, "x", 7]],
  ])("drops segments that are %s: no unnamed node", (_label, segments) => {
    expect(idsAndCounts([{ apiName: "a", segments, count: 1 }])).toEqual({ a: 1, "a/x": 1 });
  });

  it.each([
    ["null", null],
    ["a string", "a/b"],
    ["missing", undefined],
  ])("reads segments that are %s as the API root", (_label, segments) => {
    expect(idsAndCounts([{ apiName: "a", segments, count: 2 }])).toEqual({ a: 2 });
  });

  it.each([
    ["null", null],
    ["an object", {}],
  ])("ignores endpoints that are %s", (_label, endpoints) => {
    expect(idsAndCounts(endpoints)).toEqual({});
  });

  it.each([
    ["null", null],
    ["a number", 7],
    ["a string", "users-api"],
    ["an array", ["users-api"]],
  ])("drops an entry that is %s, keeping the others", (_label, entry) => {
    expect(idsAndCounts([entry])).toEqual({});
    expect(idsAndCounts([entry, { apiName: "a", segments: [], count: 2 }])).toEqual({ a: 2 });
  });

  it("builds hierarchical structure for nested paths", () => {
    const nestedTransactions: Transaction[] = [
      {
        ...mockTransactions[0],
        url: "/api/v1/users/profile/settings",
      },
    ];

    const tree = buildApiTree(endpointsOf(nestedTransactions));
    expect(tree).toHaveLength(1);
    expect(tree[0]?.children).toBeDefined();
    expect(tree[0]!.children!.length).toBeGreaterThan(0);
  });
});

describe("buildApiTree cost", () => {
  it("builds the tree in linear time with the number of transactions", () => {
    const ratio = growthRatio(
      (size) =>
        buildApiTree(
          endpointsOf(
            Array.from({ length: size }, (_, i) => ({
              ...mockTransactions[0],
              id: `tx${i}`,
              url: `/users/${i}/orders`,
            })),
          ),
        ),
      500,
      4000,
    );
    expect(ratio).toBeLessThan(LINEAR_GROWTH_LIMIT);
  });
});

describe("very deep request paths", () => {
  const deep = (id: string, url: string): Transaction => ({ ...mockTransactions[0], id, url, apiName: "deep-api" });

  it("folds the segments past 64 into one leaf that selects exactly its transactions", () => {
    const head = "/a".repeat(64);
    const transactions = [deep("d1", `${head}/x/y`), deep("d2", `${head}/x/y`), deep("d3", `${head}/x`)];
    const [api] = buildApiTree(endpointsOf(transactions));
    let node = api!;
    for (let i = 0; i < 64; i++) node = node.children![0]!;
    expect(node.children?.map((c) => [c.name, c.type, c.transactionCount])).toEqual([
      ["x/y", "endpoint", 2],
      ["x", "endpoint", 1],
    ]);
    const folded = node.children![0]!;
    const single = node.children![1]!;
    const selection = { type: folded.type, apiName: folded.apiName, segments: folded.segments };
    expect(transactions.filter((t) => isUnder(t, selection)).map((t) => t.id)).toEqual(["d1", "d2"]);
    const own = { type: single.type, apiName: single.apiName, segments: single.segments };
    expect(transactions.filter((t) => isUnder(t, own)).map((t) => t.id)).toEqual(["d3"]);
  });

  it("builds a 5000-segment path in a single leaf", () => {
    const [api] = buildApiTree(endpointsOf([deep("d1", "/a".repeat(5000))]));
    let node = api!;
    let depth = 0;
    while (node.children) {
      node = node.children[0]!;
      depth++;
    }
    expect(depth).toBe(65);
    expect(node.name).toBe(Array(4936).fill("a").join("/"));
  });
});

describe("grouped ids", () => {
  const call = (id: string, url: string): Transaction => ({ ...mockTransactions[0], id, url });
  const grouped = (transactions: Transaction[]) => endpointsOf(transactions, { groupSegment: groupIds });
  const users = Array.from({ length: 1000 }, (_, i) => call(`u${i + 1}`, `/users/${i + 1}`));

  it("gives 1,000 ids one {id} row under users, counting them all", () => {
    render(
      <TransactionsExplorerSidebar
        endpoints={grouped(users)}
        expandedNodes={new Set(["users-api", "users-api/users"])}
      />,
    );

    expect(screen.getByRole("button", { name: /^\{id\}\s*1000$/ })).toBeInTheDocument();
    // The API, `users` with its toggle, and `{id}`.
    expect(screen.getAllByRole("button")).toHaveLength(5);
  });

  it("groups a single id too", () => {
    const [api] = buildApiTree(grouped([call("u1", "/users/1")]));

    expect(api?.children?.[0]?.children?.map((node) => [node.name, node.transactionCount])).toEqual([["{id}", 1]]);
  });

  it("groups before the depth cap folds the path", () => {
    const head = "/a".repeat(64);
    const transactions = [call("d1", `${head}/users/1`), call("d2", `${head}/users/2`)];
    const [api] = buildApiTree(grouped(transactions));
    let node = api!;
    for (let i = 0; i < 64; i++) node = node.children![0]!;

    expect(node.children?.map((child) => [child.name, child.transactionCount])).toEqual([["users/{id}", 2]]);
    const folded = node.children![0]!;
    expect(transactions.filter((t) => isUnder(t, folded, { groupSegment: groupIds }))).toHaveLength(2);
  });
});

describe("tree rows", () => {
  const endpoint = (path: string, count = 1): EndpointCount => {
    const [apiName = "", ...segments] = path.split("/");
    return { apiName, segments, count };
  };
  // Rows with `a` and `a/x` open: a, x, one, two, y, b.
  const shop = ["a/x/one", "a/x/two", "a/y/three", "b/z"].map((path) => endpoint(path));
  const open = ["a", "a/x"];

  const row = (name: string) => screen.getByText(name, { selector: "span" }).closest("button") as HTMLButtonElement;
  const toggle = (name: string) => screen.getByRole("button", { name });
  const rowNames = () => [...document.querySelectorAll("span.truncate")].map((span) => span.textContent);
  const highlighted = () => [...document.querySelectorAll(".bg-info-50 span.truncate")].map((span) => span.textContent);
  const rendersOf = (act: () => void) => {
    rowRender.mockClear();
    act();
    return rowRender.mock.calls.length;
  };

  /** A parent that owns both states and passes new handlers on every render. */
  function Controlled({ endpoints = shop }: { endpoints?: EndpointCount[] }) {
    const [selected, setSelected] = useState<Selection | null>(null);
    const [expanded, setExpanded] = useState(new Set(open));
    return (
      <TransactionsExplorerSidebar
        endpoints={endpoints}
        selected={selected}
        expandedNodes={expanded}
        onSelect={(selection) => setSelected(selection)}
        onToggleExpand={(id) =>
          setExpanded((previous) => {
            const next = new Set(previous);
            if (!next.delete(id)) next.add(id);
            return next;
          })
        }
      />
    );
  }

  it("lists the rows top to bottom, each node before its own", () => {
    render(<TransactionsExplorerSidebar endpoints={shop} expandedNodes={new Set(open)} />);

    expect(rowNames()).toEqual(["a", "x", "one", "two", "y", "b"]);
  });

  it.each([
    ["its own expansion", () => <TransactionsExplorerSidebar endpoints={shop} onSelect={() => {}} />],
    ["a controlled one, with inline handlers", () => <Controlled />],
  ])("renders only the toggled row and the rows it shows, with %s", (_label, sidebar) => {
    render(sidebar());
    for (const name of ["a", "x"]) {
      if (toggle(name).getAttribute("aria-expanded") === "false") fireEvent.click(toggle(name));
    }

    // y shows its one child: two renders, none for a, x, one, two or b.
    expect(rendersOf(() => fireEvent.click(toggle("y")))).toBe(2);
    expect(rendersOf(() => fireEvent.click(toggle("y")))).toBe(1);
    // x collapses: its collapsed sibling y and the others stay as they are.
    expect(rendersOf(() => fireEvent.click(toggle("x")))).toBe(1);
    expect(rowNames()).toEqual(["a", "x", "y", "b"]);
  });

  it("renders only the old and the new selected rows, with an inline onSelect", () => {
    render(<Controlled />);

    expect(rendersOf(() => fireEvent.click(row("one")))).toBe(1);
    expect(highlighted()).toEqual(["one"]);
    expect(rendersOf(() => fireEvent.click(row("two")))).toBe(2);
    expect(highlighted()).toEqual(["two"]);
  });

  it("follows a selection the parent changes, refuses or answers late", () => {
    const onSelect = vi.fn();
    const sidebar = (selected: Selection | null) => (
      <TransactionsExplorerSidebar
        endpoints={shop}
        expandedNodes={new Set(open)}
        selected={selected}
        onSelect={onSelect}
      />
    );
    const { rerender } = render(sidebar(null));

    // Refused, or not answered yet: nothing moves.
    expect(rendersOf(() => fireEvent.click(row("one")))).toBe(0);
    expect(highlighted()).toEqual([]);
    // Answered late.
    expect(rendersOf(() => rerender(sidebar({ type: "endpoint", apiName: "a", segments: ["x", "one"] })))).toBe(1);
    expect(highlighted()).toEqual(["one"]);
    // Changed by the parent alone.
    expect(rendersOf(() => rerender(sidebar({ type: "endpoint", apiName: "b", segments: ["z"] })))).toBe(1);
    expect(highlighted()).toEqual([]);
    expect(rendersOf(() => rerender(sidebar(null)))).toBe(0);
  });

  it("calls the latest handlers from a row that did not render again", () => {
    const calls: string[] = [];
    const sidebar = (version: number) => (
      <TransactionsExplorerSidebar
        endpoints={shop}
        onSelect={() => calls.push(`select ${version}`)}
        onToggleExpand={() => calls.push(`toggle ${version}`)}
      />
    );
    const { rerender } = render(sidebar(1));

    expect(rendersOf(() => rerender(sidebar(2)))).toBe(0);
    fireEvent.click(row("a"));

    expect(calls).toEqual(["select 2", "toggle 2"]);
  });

  it("stops calling a handler the parent takes away", () => {
    const onSelect = vi.fn();
    const onToggleExpand = vi.fn();
    const { rerender } = render(
      <TransactionsExplorerSidebar endpoints={shop} onSelect={onSelect} onToggleExpand={onToggleExpand} />,
    );

    rerender(<TransactionsExplorerSidebar endpoints={shop} />);
    fireEvent.click(row("a"));

    expect(onSelect).not.toHaveBeenCalled();
    expect(onToggleExpand).not.toHaveBeenCalled();
    expect(rowNames()).toEqual(["a", "x", "y", "b"]);
  });

  it("hands expansion over to the caller when expandedNodes arrives after the first render", () => {
    const { rerender } = render(<TransactionsExplorerSidebar endpoints={shop} />);

    rerender(<TransactionsExplorerSidebar endpoints={shop} expandedNodes={new Set()} />);
    fireEvent.click(toggle("a"));
    rerender(<TransactionsExplorerSidebar endpoints={shop} />);

    expect(rowNames()).toEqual(["a", "b"]);
  });

  it("shows a change the caller makes in place to its expandedNodes", () => {
    const expanded = new Set<string>();
    const { rerender } = render(<TransactionsExplorerSidebar endpoints={shop} expandedNodes={expanded} />);

    expanded.add("b");
    rerender(<TransactionsExplorerSidebar endpoints={shop} expandedNodes={expanded} />);

    expect(rowNames()).toEqual(["a", "b", "z"]);
  });

  it("follows new transactions under rows already shown", () => {
    const sidebar = (endpoints: EndpointCount[]) => (
      <TransactionsExplorerSidebar endpoints={endpoints} expandedNodes={new Set(open)} />
    );
    const { rerender } = render(sidebar(shop));

    rerender(sidebar([...shop, endpoint("a/x/one", 4), endpoint("a/x/new")]));
    expect(row("one")).toHaveTextContent("5");
    expect(row("x")).toHaveTextContent("7");
    expect(rowNames()).toEqual(["a", "x", "one", "two", "new", "y", "b"]);

    rerender(sidebar([endpoint("a/x")]));
    expect(rowNames()).toEqual(["a", "x"]);
    expect(screen.queryByRole("button", { name: "x" })).not.toBeInTheDocument();

    rerender(sidebar(shop));
    expect(rowNames()).toEqual(["a", "x", "one", "two", "y", "b"]);
    expect(toggle("x")).toHaveAttribute("aria-expanded", "true");
  });

  it("keeps a node selected and expanded through its disappearance", () => {
    const selected: Selection = { type: "folder", apiName: "a", segments: ["x"] };
    const sidebar = (endpoints: EndpointCount[]) => (
      <TransactionsExplorerSidebar endpoints={endpoints} expandedNodes={new Set(open)} selected={selected} />
    );
    const { rerender } = render(sidebar(shop));

    rerender(sidebar([endpoint("b/z")]));
    expect(highlighted()).toEqual([]);
    rerender(sidebar(shop));

    expect(highlighted()).toEqual(["x"]);
    expect(rowNames()).toEqual(["a", "x", "one", "two", "y", "b"]);
  });

  it("tells apart nodes of the same name under different parents", () => {
    render(<Controlled endpoints={["a/x/same/1", "a/y/same/2", "b/x/same/3"].map((path) => endpoint(path))} />);
    fireEvent.click(toggle("y"));
    const same = () => screen.getAllByRole("button", { name: "same" });

    fireEvent.click(same()[1] as HTMLElement);
    expect(same().map((button) => button.getAttribute("aria-expanded"))).toEqual(["false", "true"]);
    fireEvent.click(screen.getAllByText("same")[1] as HTMLElement);

    expect(highlighted()).toEqual(["same"]);
    expect(
      document.querySelector(".bg-info-50")?.parentElement?.parentElement?.previousElementSibling,
    ).toHaveTextContent("y");
  });

  it("selects and highlights the folded leaf past the depth cap", () => {
    const deep = [{ apiName: "deep", segments: Array<string>(66).fill("a"), count: 1 }];
    const ids = Array.from({ length: 65 }, (_, depth) => ["deep", ...Array<string>(depth).fill("a")].join("/"));
    const onSelect = vi.fn();
    const sidebar = (selected: Selection | null) => (
      <TransactionsExplorerSidebar
        endpoints={deep}
        expandedNodes={new Set(ids)}
        selected={selected}
        onSelect={onSelect}
      />
    );
    const { rerender } = render(sidebar(null));

    fireEvent.click(row("a/a"));
    const [selection] = onSelect.mock.calls[0] as [Selection];
    expect(selection.segments).toHaveLength(66);
    rerender(sidebar(selection));

    expect(highlighted()).toEqual(["a/a"]);
  });

  it("keeps the focus on a row while rows open and close around it", async () => {
    const user = userEvent.setup();
    const expanded = (ids: string[]) => <TransactionsExplorerSidebar endpoints={shop} expandedNodes={new Set(ids)} />;
    const { rerender } = render(expanded(["a"]));
    const y = row("y");
    y.focus();

    for (const ids of [["a", "a/x"], ["a", "a/x", "a/y"], ["a", "a/y"], ["a"]]) {
      rerender(expanded(ids));
      expect(y).toHaveFocus();
    }
    await user.tab({ shift: true });
    expect(toggle("y")).toHaveFocus();
  });

  it("keeps the focus on the toggle of a node as it opens and closes", async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    const y = toggle("y");
    y.focus();

    await user.keyboard("{Enter}");
    expect(y).toHaveAttribute("aria-expanded", "true");
    expect(y).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(y).toHaveAttribute("aria-expanded", "false");
    expect(y).toHaveFocus();
  });

  it("selects, toggles and calls the latest handler under StrictMode", () => {
    const calls: number[] = [];
    const sidebar = (version: number) => (
      <StrictMode>
        <TransactionsExplorerSidebar endpoints={shop} onSelect={() => calls.push(version)} />
      </StrictMode>
    );
    const { rerender } = render(sidebar(1));

    fireEvent.click(row("a"));
    rerender(sidebar(2));
    fireEvent.click(row("x"));

    expect(calls).toEqual([1, 2]);
    expect(rowNames()).toEqual(["a", "x", "one", "two", "y", "b"]);
  });
});
