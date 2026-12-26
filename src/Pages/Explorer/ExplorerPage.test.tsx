import { toDetailedTransaction } from "@msqd/lydia/Elements/Transactions/TransactionsDetailPage.samples";
import { endpointsOf, groupIds, type Selection } from "@msqd/lydia/Models/Transactions/endpoints";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ExplorerPage } from "./ExplorerPage";
import { ClientSideExplorerPage } from "./ExplorerPage.samples";

// Design-system children render for real in this file: only other *pages* are mocked, which keeps
// the unit boundary without hiding how a shared component behaves here. Mocking Dialog made this
// test assert on a drawer the mock invented. See Testing.mdx, What to mock.
//
// Only the list is mocked, so this test stays about the explorer. The tests that exercise a whole
// browse (select a node, list its transactions, open one) drive the page through
// `ClientSideExplorerPage`, the in-memory stand-in for a server; the ones about what the page passes
// through render `ExplorerPage` directly. See Testing.mdx, What to mock.
vi.mock("@msqd/lydia/Elements/Transactions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@msqd/lydia/Elements/Transactions")>()),
  TransactionsList: ({
    columnsFrom,
    transactions,
    searchSlot,
    filtersSlot,
    className,
    onTransactionSelect,
    selectedId,
    page,
    total,
    onPageChange,
  }: {
    columnsFrom?: object;
    transactions: any[];
    searchSlot?: ReactNode;
    filtersSlot?: ReactNode;
    className?: string;
    onTransactionSelect?: (transaction: any) => void;
    selectedId?: string | null;
    page?: number;
    total?: number;
    onPageChange?: (page: number) => void;
  }) => (
    <div data-testid="transactions-list" data-columns-from={JSON.stringify(columnsFrom)} className={className}>
      <div>hideTitle: {searchSlot ? "false" : "true"}</div>
      <div>hideFilters: {filtersSlot ? "false" : "true"}</div>
      <div>selectedId: {selectedId ?? "none"}</div>
      <div>Transactions: {transactions.length}</div>
      <div>
        Page {page ?? "none"} of {total ?? "none"}
      </div>
      <button type="button" onClick={() => onPageChange?.(2)}>
        next page
      </button>
      {transactions.slice(0, 3).map((tx, i) => (
        <div key={tx.id} data-testid={`transaction-${i}`}>
          {tx.url} - {tx.apiName}
        </div>
      ))}
      {/* The real list reports a selection through this callback; the explorer opens its drawer on
          it, so a test needs a way to fire it. */}
      <button type="button" onClick={() => onTransactionSelect?.(transactions[0])}>
        select first transaction
      </button>
    </div>
  ),
  TransactionDetail: ({ transaction }: { transaction?: { id?: string } }) => (
    <div data-testid="transaction-detail">
      <div>Transaction ID: {transaction?.id}</div>
    </div>
  ),
}));

const mockBasicTransactions: Transaction[] = [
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
  {
    id: "tx004",
    url: "/api/products/categories",
    httpRequestMethod: "GET",
    status: "Failed",
    httpResponseStatusCode: 500,
    timestamp: "2025-05-20T10:15:00",
    responseTime: 500,
    client: "External API",
    apiName: "products-api",
    userAgentOriginal: "APIClient/1.0",
    networkPeerAddress: "192.168.1.4",
  },
];

const mockTransactions = mockBasicTransactions.map(toDetailedTransaction);

describe("ExplorerPage", () => {
  it("passes the columns per width to the list of the selected node", () => {
    render(
      <ExplorerPage
        endpoints={[]}
        transactions={[]}
        selectedPath={{ type: "api", apiName: "users", segments: [] }}
        columnsFrom={{ date: 640 }}
      />,
    );

    expect(screen.getByTestId("transactions-list")).toHaveAttribute("data-columns-from", '{"date":640}');
  });

  it("renders the ExplorerPage component", () => {
    const { container } = render(<ClientSideExplorerPage transactions={mockTransactions} />);
    expect(container).toMatchSnapshot();
  });

  it("displays the page title and description", () => {
    render(<ClientSideExplorerPage transactions={mockTransactions} />);
    expect(screen.getByText("API Explorer")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Browse and explore API endpoints hierarchically. Select an API or endpoint to view related transactions.",
      ),
    ).toBeInTheDocument();
  });

  it("builds tree structure from transactions", () => {
    render(<ClientSideExplorerPage transactions={mockTransactions} />);

    // Check API names are displayed
    expect(screen.getByText("users-api")).toBeInTheDocument();
    expect(screen.getByText("products-api")).toBeInTheDocument();

    // Check transaction counts are displayed
    const countElements = screen.getAllByText("2");
    expect(countElements.length).toBeGreaterThan(0); // users-api count appears
  });

  it("shows empty state when no transactions", () => {
    render(<ClientSideExplorerPage transactions={[]} />);
    expect(screen.getByText("No APIs found")).toBeInTheDocument();
    expect(screen.getByText("Select an API or endpoint to view transactions")).toBeInTheDocument();
  });

  it("expands and collapses tree nodes", () => {
    render(<ClientSideExplorerPage transactions={mockTransactions} />);

    // Initially, child nodes should not be visible
    expect(screen.queryByText("users")).not.toBeInTheDocument();

    // Click on users-api to expand
    const usersApiNode = screen.getByText("users-api");
    fireEvent.click(usersApiNode);

    // Now child nodes should be visible
    expect(screen.getByText("api")).toBeInTheDocument();
  });

  it("selects API and shows all its transactions", () => {
    render(<ClientSideExplorerPage transactions={mockTransactions} />);

    // Click on users-api
    const usersApiNode = screen.getByText("users-api");
    fireEvent.click(usersApiNode);

    // Check that transactions are shown
    expect(screen.getByTestId("transactions-list")).toBeInTheDocument();
    expect(screen.getByText("hideTitle: true")).toBeInTheDocument();
    expect(screen.getByText("hideFilters: true")).toBeInTheDocument();
  });

  it("selects endpoint and shows filtered transactions", () => {
    render(<ClientSideExplorerPage transactions={mockTransactions} />);

    // First expand products-api
    const productsApiNode = screen.getByText("products-api");
    fireEvent.click(productsApiNode);

    // Then click on a specific endpoint
    const apiNode = screen.getByText("api");
    fireEvent.click(apiNode);

    // Check that filtered transactions are shown
    expect(screen.getByTestId("transactions-list")).toBeInTheDocument();
  });

  it.each([
    ["an unnamed API", { apiName: undefined, url: "/api/a" }, "unknown-api", "Transactions: 1"],
    ["a query string", { url: "/api/users?page=2" }, "users-api", "Transactions: 3"],
    ["a full URL", { url: "https://host/api/users" }, "users-api", "Transactions: 3"],
  ])("lists the transactions the tree counts for %s", (_label, overrides, apiName, listed) => {
    const extra = toDetailedTransaction({ ...mockBasicTransactions[0]!, id: "extra", ...overrides });
    render(<ClientSideExplorerPage transactions={[...mockTransactions, extra]} />);

    fireEvent.click(screen.getByText(apiName));

    expect(screen.getByText(listed)).toBeInTheDocument();
  });

  it("does not list /api/users transactions under /api/user", () => {
    const sibling = toDetailedTransaction({ ...mockBasicTransactions[0]!, id: "sibling", url: "/api/user" });
    render(<ClientSideExplorerPage transactions={[sibling, ...mockTransactions]} />);

    fireEvent.click(screen.getByRole("button", { name: "users-api" }));
    fireEvent.click(screen.getByRole("button", { name: "api" }));
    fireEvent.click(screen.getByText("user"));

    expect(screen.getByText("Transactions: 1")).toBeInTheDocument();
  });

  it("shows folder and endpoint icons correctly", () => {
    render(<ClientSideExplorerPage transactions={mockTransactions} />);

    // Expand to see icons
    const usersApiNode = screen.getByText("users-api");
    fireEvent.click(usersApiNode);

    // Check for SVG icons in the tree structure
    const container = screen.getByText("users-api").closest("div");
    const svgIcons = container?.querySelectorAll("svg");
    expect(svgIcons).toBeDefined();
    expect(svgIcons!.length).toBeGreaterThan(0);
  });

  it("toggles expansion with chevron button", () => {
    render(<ClientSideExplorerPage transactions={mockTransactions} />);

    // Find and click the chevron button
    const chevronButtons = screen.getAllByRole("button");
    const chevronButton = chevronButtons.find(
      (btn) => btn.querySelector("svg") && btn.classList.contains("hover:bg-gray-200"),
    );

    if (chevronButton) {
      fireEvent.click(chevronButton);
      // Node should expand
      expect(screen.getByText("api")).toBeInTheDocument();
    }
  });

  it("maintains selection state when expanding/collapsing", () => {
    render(<ClientSideExplorerPage transactions={mockTransactions} />);

    // Select users-api
    const usersApiNode = screen.getByText("users-api");
    fireEvent.click(usersApiNode);

    // Should show transactions
    expect(screen.getByTestId("transactions-list")).toBeInTheDocument();

    // Click again to collapse (selection should remain)
    fireEvent.click(usersApiNode);

    // Transactions should still be shown
    expect(screen.getByTestId("transactions-list")).toBeInTheDocument();
  });

  it("drawer is not initially visible", () => {
    render(<ClientSideExplorerPage transactions={mockTransactions} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens a real drawer when a transaction is selected, and names it", () => {
    render(<ClientSideExplorerPage transactions={mockTransactions} />);
    fireEvent.click(screen.getByText("users-api"));

    fireEvent.click(screen.getByRole("button", { name: "select first transaction" }));

    const drawer = screen.getByRole("dialog");
    expect(drawer).toBeInTheDocument();
    expect(within(drawer).getByText("Transaction Details")).toBeInTheDocument();
  });

  it("closes the drawer through the control the drawer itself renders", async () => {
    render(<ClientSideExplorerPage transactions={mockTransactions} />);
    fireEvent.click(screen.getByText("users-api"));
    fireEvent.click(screen.getByRole("button", { name: "select first transaction" }));

    fireEvent.click(screen.getByRole("button", { name: "Close drawer" }));

    // The real drawer leaves on a transition, so it is still mounted for a tick. The mock closed
    // instantly, which is one more thing the old test could not have caught.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  describe("clears the list selection when the drawer closes", () => {
    const openDrawer = () => {
      render(<ClientSideExplorerPage transactions={mockTransactions} />);
      fireEvent.click(screen.getByText("users-api"));
      fireEvent.click(screen.getByRole("button", { name: "select first transaction" }));
      expect(screen.getByText("selectedId: tx002")).toBeInTheDocument();
    };
    const closed = async () => {
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(screen.getByText("selectedId: none")).toBeInTheDocument();
    };

    it("with the close button", async () => {
      openDrawer();
      fireEvent.click(screen.getByRole("button", { name: "Close drawer" }));
      await closed();
    });

    it("with Escape", async () => {
      openDrawer();
      fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
      await closed();
    });

    it("with a click on the backdrop", async () => {
      openDrawer();
      const backdrop = document.querySelector(".fixed.inset-0.bg-black\\/25");
      await userEvent.click(backdrop!);
      await closed();
    });
  });

  it("ensures filters are hidden in embedded transaction list", () => {
    render(<ClientSideExplorerPage transactions={mockTransactions} />);

    // Select an API to show the transaction list
    const usersApiNode = screen.getByText("users-api");
    fireEvent.click(usersApiNode);

    // Verify that filters are hidden in the embedded list
    expect(screen.getByText("hideFilters: true")).toBeInTheDocument();
  });

  describe("server-backed data", () => {
    const usersApi: Selection = { type: "api", apiName: "users-api", segments: [] };
    const endpoints = endpointsOf(mockTransactions);
    const detail = mockTransactions[2];

    it("draws the tree from the endpoint counts, not from transactions", () => {
      render(
        <ExplorerPage
          endpoints={[{ apiName: "orders-api", segments: ["api", "orders"], count: 1234 }]}
          transactions={[]}
        />,
      );
      expect(screen.getByText("orders-api")).toBeInTheDocument();
      expect(screen.getAllByText("1234").length).toBeGreaterThan(0);
    });

    it("lists the transactions given as given, whatever the selected path", () => {
      render(<ExplorerPage endpoints={endpoints} transactions={[mockTransactions[2]!]} selectedPath={usersApi} />);
      expect(screen.getByText("Transactions: 1")).toBeInTheDocument();
      expect(screen.getByText("/api/products - products-api")).toBeInTheDocument();
    });

    it("passes the list props through and reports the page the user asks for", () => {
      const onPageChange = vi.fn();
      render(
        <ExplorerPage
          endpoints={endpoints}
          transactions={mockTransactions}
          selectedPath={usersApi}
          page={3}
          total={50}
          onPageChange={onPageChange}
        />,
      );
      expect(screen.getByText("Page 3 of 50")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "next page" }));

      expect(onPageChange).toHaveBeenCalledWith(2);
    });

    it("opens the drawer on the transaction given in full", async () => {
      render(<ExplorerPage endpoints={endpoints} transactions={mockTransactions} selectedTransaction={detail} />);
      expect(within(await screen.findByRole("dialog")).getByText("Transaction ID: tx003")).toBeInTheDocument();
    });

    it("keeps the drawer closed while only an id is given: the detail has not arrived", () => {
      render(
        <ExplorerPage
          endpoints={endpoints}
          transactions={mockTransactions}
          selectedPath={usersApi}
          selectedTransactionId="tx003"
        />,
      );
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getByText("selectedId: tx003")).toBeInTheDocument();
    });

    it("highlights the row of the transaction shown when no id is given", async () => {
      render(
        <ExplorerPage
          endpoints={endpoints}
          transactions={mockTransactions}
          selectedPath={usersApi}
          selectedTransaction={detail}
        />,
      );
      await screen.findByRole("dialog");
      expect(screen.getByText("selectedId: tx003")).toBeInTheDocument();
    });

    it("reports the opened transaction id and leaves the drawer to the caller", () => {
      const onSelectTransaction = vi.fn();
      render(
        <ExplorerPage
          endpoints={endpoints}
          transactions={mockTransactions}
          selectedPath={usersApi}
          selectedTransactionId={null}
          onSelectTransaction={onSelectTransaction}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: "select first transaction" }));

      expect(onSelectTransaction).toHaveBeenCalledWith("tx001");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("reports null when the drawer closes", async () => {
      const onSelectTransaction = vi.fn();
      render(
        <ExplorerPage
          endpoints={endpoints}
          transactions={mockTransactions}
          selectedTransaction={detail}
          onSelectTransaction={onSelectTransaction}
        />,
      );

      fireEvent.click(await screen.findByRole("button", { name: "Close drawer" }));

      expect(onSelectTransaction).toHaveBeenCalledWith(null);
    });
  });

  describe("controlled selection", () => {
    const usersApi: Selection = { type: "api", apiName: "users-api", segments: [] };
    const endpoints = endpointsOf(mockTransactions);

    it("shows the empty state for a null path", () => {
      render(<ExplorerPage endpoints={endpoints} transactions={mockTransactions} selectedPath={null} />);
      expect(screen.getByText("Select an API or endpoint to view transactions")).toBeInTheDocument();
    });

    it("lists the transactions for the path given", () => {
      render(<ExplorerPage endpoints={endpoints} transactions={mockTransactions} selectedPath={usersApi} />);
      expect(screen.getByTestId("transactions-list")).toBeInTheDocument();
    });

    it("reports the clicked node and leaves the selection to the caller", () => {
      const onSelectPath = vi.fn();
      render(
        <ExplorerPage
          endpoints={endpoints}
          transactions={mockTransactions}
          selectedPath={null}
          onSelectPath={onSelectPath}
        />,
      );

      fireEvent.click(screen.getByText("users-api"));

      expect(onSelectPath).toHaveBeenCalledWith(expect.objectContaining({ apiName: "users-api" }));
      expect(screen.queryByTestId("transactions-list")).not.toBeInTheDocument();
    });

    it("closes the drawer and keeps it closed when a router-style parent drops its parameter to undefined on close", async () => {
      // A missing optional route parameter is undefined: the parent maps it to null, which keeps the page
      // controlled from the first render.
      function Router() {
        const [id, setId] = useState<string | undefined>(undefined);
        return (
          <ExplorerPage
            endpoints={endpoints}
            transactions={mockTransactions}
            selectedPath={usersApi}
            selectedTransactionId={id ?? null}
            selectedTransaction={id === undefined ? null : (mockTransactions.find((t) => t.id === id) ?? null)}
            onSelectTransaction={(next) => setId(next ?? undefined)}
          />
        );
      }
      render(<Router />);

      fireEvent.click(screen.getByRole("button", { name: "select first transaction" }));
      expect(await screen.findByRole("dialog")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Close drawer" }));

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("closes the drawer when the detail drops to undefined without a close (router Back)", async () => {
      const { rerender } = render(
        <ExplorerPage
          endpoints={endpoints}
          transactions={mockTransactions}
          selectedPath={usersApi}
          selectedTransactionId="tx003"
          selectedTransaction={mockTransactions[2]}
        />,
      );
      expect(await screen.findByRole("dialog")).toBeInTheDocument();

      rerender(
        <ExplorerPage
          endpoints={endpoints}
          transactions={mockTransactions}
          selectedPath={usersApi}
          selectedTransactionId={undefined}
          selectedTransaction={undefined}
        />,
      );

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(screen.getByText("selectedId: none")).toBeInTheDocument();
    });

    it("clears the path when it drops to undefined", () => {
      const { rerender } = render(
        <ExplorerPage endpoints={endpoints} transactions={mockTransactions} selectedPath={usersApi} />,
      );
      expect(screen.getByTestId("transactions-list")).toBeInTheDocument();

      rerender(<ExplorerPage endpoints={endpoints} transactions={mockTransactions} selectedPath={undefined} />);

      expect(screen.queryByTestId("transactions-list")).not.toBeInTheDocument();
    });

    it("does not show a click the caller ignored when the props later change", () => {
      const { rerender } = render(
        <ExplorerPage
          endpoints={endpoints}
          transactions={mockTransactions}
          selectedPath={null}
          selectedTransactionId={null}
          selectedTransaction={null}
        />,
      );
      fireEvent.click(screen.getByText("users-api"));

      rerender(
        <ExplorerPage
          endpoints={endpoints}
          transactions={mockTransactions}
          selectedPath={undefined}
          selectedTransactionId={undefined}
          selectedTransaction={undefined}
        />,
      );

      expect(screen.queryByTestId("transactions-list")).not.toBeInTheDocument();
    });

    describe("when a prop turns defined after an uncontrolled first render", () => {
      it.each([
        ["selectedPath", { selectedPath: { type: "api", apiName: "products-api", segments: [] } as Selection }],
        ["selectedTransactionId", { selectedTransactionId: "tx003" }],
        ["selectedTransaction", { selectedTransaction: mockTransactions[2] }],
      ])("ignores %s and warns once, naming it", (name, extra) => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        const { rerender } = render(<ExplorerPage endpoints={endpoints} transactions={mockTransactions} />);
        fireEvent.click(screen.getByText("users-api"));

        rerender(<ExplorerPage endpoints={endpoints} transactions={mockTransactions} {...extra} />);
        rerender(<ExplorerPage endpoints={endpoints} transactions={mockTransactions} {...extra} />);

        expect(screen.getByText("/api/users - users-api")).toBeInTheDocument();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(error).toHaveBeenCalledTimes(1);
        expect(error).toHaveBeenCalledWith(expect.stringContaining(name));
        error.mockRestore();
      });
    });

    describe("rendered on the server", () => {
      it("renders a deep link to a path", () => {
        const html = renderToString(
          <ExplorerPage endpoints={endpoints} transactions={mockTransactions} selectedPath={usersApi} />,
        );

        expect(html).toContain('data-testid="transactions-list"');
      });

      it.each([
        ["alone", { selectedTransaction: mockTransactions[2] }],
        ["with a path", { selectedTransaction: mockTransactions[0], selectedPath: usersApi }],
      ])("renders a deep link to a transaction %s without the drawer", (_label, props) => {
        const html = renderToString(<ExplorerPage endpoints={endpoints} transactions={mockTransactions} {...props} />);

        expect(html).toContain("users-api");
        expect(html).not.toContain("Transaction Details");
      });

      it("opens the drawer once hydrated, with the focus inside", async () => {
        const page = (
          <ExplorerPage
            endpoints={endpoints}
            transactions={mockTransactions}
            selectedPath={usersApi}
            selectedTransaction={mockTransactions[0]}
          />
        );
        const container = document.body.appendChild(document.createElement("div"));
        container.innerHTML = renderToString(page);

        render(page, { container, hydrate: true });

        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("Transaction ID: tx001")).toBeInTheDocument();
        await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
      });
    });

    it("stays uncontrolled, and still reports, when only the handlers are given", () => {
      const onSelectPath = vi.fn();
      render(<ExplorerPage endpoints={endpoints} transactions={mockTransactions} onSelectPath={onSelectPath} />);

      fireEvent.click(screen.getByText("users-api"));

      expect(onSelectPath).toHaveBeenCalled();
      expect(screen.getByTestId("transactions-list")).toBeInTheDocument();
    });
  });

  it("gives 1,000 ids one {id} node that lists their 1,000 transactions", () => {
    const transactions = Array.from({ length: 1000 }, (_, i) =>
      toDetailedTransaction({ ...mockBasicTransactions[0]!, id: `u${i + 1}`, url: `/users/${i + 1}` }),
    );
    render(<ClientSideExplorerPage transactions={transactions} groupSegment={groupIds} />);
    fireEvent.click(screen.getByText("users-api"));
    fireEvent.click(screen.getByText("users"));

    fireEvent.click(screen.getByText("{id}"));

    expect(screen.getByText("Page 1 of 1000")).toBeInTheDocument();
  });
});
