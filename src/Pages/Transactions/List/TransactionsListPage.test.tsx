import { HOSTILE_REQUEST_TARGETS } from "@msqd/lydia/hostileInputs.test-utils";
import { sampleTransactions } from "@msqd/lydia/Models/Transactions/transactions.samples";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TransactionsListPage } from "./TransactionsListPage";

// The assertions read formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
});

// Design-system children render for real in this file. Mocking Badge, TpdexBadge or the Http
// elements would make the snapshot record the page's skeleton against itself: a change to badge
// sizing on this page and moved no snapshot, because the badges were mocked away. Mock only what
// this page hands no props to. See Testing.mdx, What to mock.

const facets = {
  endpoint: [
    { name: "/api/orders", label: "/api/orders", count: 3 },
    { name: "/api/carts", label: "/api/carts", count: 7 },
  ],
  method: [{ name: "GET", label: "GET", count: 2 }],
};

const driven = {
  facets,
  filters: {},
  onFiltersChange: () => undefined,
  onResetFilters: () => undefined,
  search: "",
  onSearchChange: () => undefined,
  onPageChange: () => undefined,
};

describe("TransactionsListPage", () => {
  it("passes the columns per width to its list", () => {
    render(<TransactionsListPage transactions={sampleTransactions} columnsFrom={{ date: 640 }} />);

    const headers = screen.getAllByRole("columnheader");
    expect(headers.at(-1)).toHaveClass("@max-[640px]/transactions:hidden");
  });

  describe("filters sidebar open state", () => {
    const hide = () => screen.getByRole("button", { name: "Hide filters sidebar" });
    const show = () => screen.getByRole("button", { name: "Show filters sidebar" });

    it("starts closed and opens on its own when uncontrolled", async () => {
      const user = userEvent.setup();
      render(<TransactionsListPage {...driven} transactions={sampleTransactions} />);

      await user.click(show());
      expect(hide()).toBeInTheDocument();
    });

    it("keeps two instances independent", async () => {
      const user = userEvent.setup();
      render(
        <>
          <TransactionsListPage {...driven} transactions={sampleTransactions} />
          <TransactionsListPage {...driven} transactions={sampleTransactions} />
        </>,
      );

      await user.click(screen.getAllByRole("button", { name: "Show filters sidebar" })[0]!);
      expect(screen.getAllByRole("button", { name: "Hide filters sidebar" })).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Show filters sidebar" })).toHaveLength(1);
    });

    it("follows filtersOpen and reports changes without changing itself when controlled", async () => {
      const user = userEvent.setup();
      const onFiltersOpenChange = vi.fn();
      const { rerender } = render(
        <TransactionsListPage
          {...driven}
          transactions={sampleTransactions}
          filtersOpen={true}
          onFiltersOpenChange={onFiltersOpenChange}
        />,
      );

      await user.click(hide());
      expect(onFiltersOpenChange).toHaveBeenCalledWith(false);
      expect(hide()).toBeInTheDocument();

      rerender(
        <TransactionsListPage
          {...driven}
          transactions={sampleTransactions}
          filtersOpen={false}
          onFiltersOpenChange={onFiltersOpenChange}
        />,
      );
      expect(show()).toBeInTheDocument();
    });

    it("writes nothing to browser storage", async () => {
      const user = userEvent.setup();
      localStorage.clear();
      sessionStorage.clear();
      render(<TransactionsListPage {...driven} transactions={sampleTransactions} />);

      await user.click(show());
      expect(localStorage.length).toBe(0);
      expect(sessionStorage.length).toBe(0);
    });
  });

  it("renders the page title and description", () => {
    render(<TransactionsListPage {...driven} transactions={sampleTransactions} />);

    expect(screen.getByRole("heading", { level: 2, name: "Transactions" })).toBeInTheDocument();
    expect(screen.getByText("View and manage transaction history across all API endpoints.")).toBeInTheDocument();
  });

  it("orders its columns: request, response, duration, date", () => {
    render(<TransactionsListPage {...driven} transactions={sampleTransactions} />);

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Request",
      "Response",
      "Duration",
      "Date",
    ]);
  });

  it("shows a transaction's request, response, duration and date in its row", () => {
    render(<TransactionsListPage {...driven} transactions={sampleTransactions} />);

    const firstRow = screen.getAllByRole("row")[1]!;
    const [request, response, duration, date] = within(firstRow).getAllByRole("cell");

    expect(within(request!).getByText("GET")).toBeInTheDocument();
    expect(within(request!).getByText("users-api")).toBeInTheDocument();
    expect(within(request!).getByText("/api/users/123/profile")).toBeInTheDocument();
    expect(within(response!).getByText("200 OK")).toBeInTheDocument();
    expect(within(duration!).getByRole("img", { name: "TPDEX A++, 98 out of 100" })).toBeInTheDocument();
    expect(within(duration!).getByText("15 ms")).toBeInTheDocument();
    expect(within(date!).getByTitle("May 20, 2025, 10:30:00 AM")).toHaveTextContent("May 20, 2025, 10:30:00 AM");
  });

  it("lays out a transaction row", () => {
    render(<TransactionsListPage {...driven} transactions={sampleTransactions} />);

    expect(screen.getAllByRole("row")[1]).toMatchSnapshot();
  });

  /** The sentence of both paginators, whose numbers sit in elements of their own. */
  const summaries = (sentence: string) =>
    screen.queryAllByText(
      (_, element) => element?.tagName === "P" && element.textContent?.replace(/\s+/g, " ").trim() === sentence,
    );

  it("sums up the results above and below the list", () => {
    render(<TransactionsListPage {...driven} transactions={sampleTransactions} />);

    expect(summaries("Showing 1 to 10 of 10 results")).toHaveLength(2);
  });

  it("counts 20 rows per page by default", () => {
    render(<TransactionsListPage {...driven} transactions={sampleTransactions} total={45} />);

    expect(summaries("Showing 1 to 20 of 45 results")).toHaveLength(2);
  });

  describe("it renders what it is given", () => {
    it("does not apply the filters it displays", () => {
      // The sharpest statement of the contract: a filter that contradicts every row changes
      // nothing, because filtering is the consumer's job.
      render(
        <TransactionsListPage
          {...driven}
          filters={{ method: ["NOTHING-MATCHES-THIS"] }}
          transactions={sampleTransactions}
        />,
      );

      expect(screen.getAllByRole("row")).toHaveLength(sampleTransactions.length + 1); // + header
    });

    it("does not apply the search term it displays", () => {
      render(<TransactionsListPage {...driven} search="no-such-endpoint" transactions={sampleTransactions} />);

      expect(screen.getAllByRole("row")).toHaveLength(sampleTransactions.length + 1);
    });

    it("does not slice the list to a page", () => {
      render(
        <TransactionsListPage {...driven} transactions={sampleTransactions} itemsPerPage={2} total={200} page={3} />,
      );

      expect(screen.getAllByRole("row")).toHaveLength(sampleTransactions.length + 1);
    });
  });

  describe("it reports what the user asks for", () => {
    it("reports a facet change without touching the list", () => {
      const onFiltersChange = vi.fn();
      render(<TransactionsListPage {...driven} onFiltersChange={onFiltersChange} transactions={sampleTransactions} />);

      fireEvent.click(screen.getByText("filters"));
      // A tick narrows to the value it chooses (ADR 0001).
      fireEvent.click(screen.getByRole("checkbox", { name: /\/api\/orders/ }));

      expect(onFiltersChange).toHaveBeenCalledWith("endpoint", ["/api/orders"]);
      expect(screen.getAllByRole("row")).toHaveLength(sampleTransactions.length + 1);
    });

    it("reports a search term without touching the list", () => {
      const onSearchChange = vi.fn();
      render(<TransactionsListPage {...driven} onSearchChange={onSearchChange} transactions={sampleTransactions} />);

      const searchInput = screen.getByPlaceholderText("Search by endpoint, method, status...");
      fireEvent.change(searchInput, { target: { value: "orders" } });
      fireEvent.keyDown(searchInput, { key: "Enter" });

      expect(onSearchChange).toHaveBeenCalledWith("orders");
      expect(screen.getAllByRole("row")).toHaveLength(sampleTransactions.length + 1);
    });

    it("reports a page change without touching the list", () => {
      const onPageChange = vi.fn();
      render(
        <TransactionsListPage
          {...driven}
          onPageChange={onPageChange}
          transactions={sampleTransactions}
          total={100}
          itemsPerPage={10}
        />,
      );

      fireEvent.click(screen.getAllByText("Next")[0]!);

      expect(onPageChange).toHaveBeenCalledWith(2);
      expect(screen.getAllByRole("row")).toHaveLength(sampleTransactions.length + 1);
    });
  });

  describe("the facets it offers are the consumer's", () => {
    it("offers exactly the values it was given, with the counts it was given", () => {
      render(<TransactionsListPage {...driven} transactions={sampleTransactions} />);
      fireEvent.click(screen.getByText("filters"));

      expect(screen.getByRole("checkbox", { name: /\/api\/orders/ })).toBeInTheDocument();
      expect(screen.getByRole("checkbox", { name: /\/api\/carts/ })).toBeInTheDocument();
      expect(screen.getByText("3")).toBeInTheDocument();
      expect(screen.getByText("7")).toBeInTheDocument();
    });

    it("offers nothing it was not given, rather than inventing a vocabulary", () => {
      // The defect this replaces: the sidebar offered /api/users and claimed 245 of them, whatever
      // transactions were passed.
      render(<TransactionsListPage {...driven} facets={{}} transactions={sampleTransactions} />);
      fireEvent.click(screen.getByText("filters"));

      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
      expect(screen.queryByText("/api/users")).not.toBeInTheDocument();
      expect(screen.getAllByText("No values").length).toBeGreaterThan(0);
    });
  });

  describe("nothing to show", () => {
    it("says the filters matched nothing when filters are active", () => {
      render(<TransactionsListPage {...driven} filters={{ method: ["GET"] }} transactions={[]} />);

      expect(screen.getByText("No transactions match these filters.")).toBeInTheDocument();
      expect(screen.queryByText("No transactions yet.")).not.toBeInTheDocument();
    });

    it("says the filters matched nothing when only a search term is active", () => {
      render(<TransactionsListPage {...driven} search="orders" transactions={[]} />);

      expect(screen.getByText("No transactions match these filters.")).toBeInTheDocument();
    });

    it("says there is no data when nothing is narrowed", () => {
      render(<TransactionsListPage {...driven} transactions={[]} />);

      expect(within(screen.getByRole("grid")).getByText("No transactions yet.")).toBeInTheDocument();
    });

    it("offers a way out of an empty filtered view", () => {
      const onResetFilters = vi.fn();
      render(
        <TransactionsListPage
          {...driven}
          onResetFilters={onResetFilters}
          filters={{ method: ["GET"] }}
          transactions={[]}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: "Reset filters" }));

      expect(onResetFilters).toHaveBeenCalled();
    });

    it("does not treat an empty selection as an active filter", () => {
      // An untouched facet arrives as an empty array. Reading that as "filtered" would tell a
      // consumer with no data that its filters were at fault.
      render(<TransactionsListPage {...driven} filters={{ method: [], tpdex: {} }} transactions={[]} />);

      expect(within(screen.getByRole("grid")).getByText("No transactions yet.")).toBeInTheDocument();
    });
  });

  describe("loading", () => {
    it("says it is loading rather than that there is nothing", () => {
      render(<TransactionsListPage {...driven} isLoading transactions={[]} />);

      expect(screen.getByRole("grid")).toHaveAttribute("aria-busy", "true");
      expect(screen.queryByText("No transactions yet.")).not.toBeInTheDocument();
      expect(screen.queryByText("No transactions match these filters.")).not.toBeInTheDocument();
    });

    it("announces exactly the filtered-empty sentence when a load ends empty, not the Reset button", () => {
      const filters = { method: ["GET"] };
      const onResetFilters = vi.fn();
      const { rerender } = render(
        <TransactionsListPage
          {...driven}
          isLoading
          filters={filters}
          onResetFilters={onResetFilters}
          transactions={[]}
        />,
      );
      expect(screen.getByRole("status").textContent).toBe("Loading");

      rerender(
        <TransactionsListPage {...driven} filters={filters} onResetFilters={onResetFilters} transactions={[]} />,
      );

      expect(screen.getByRole("status").textContent).toBe("No transactions match these filters.");
    });

    it("announces exactly the empty sentence when a load ends empty with no filter", () => {
      const { rerender } = render(<TransactionsListPage {...driven} isLoading transactions={[]} />);

      rerender(<TransactionsListPage {...driven} transactions={[]} />);

      expect(screen.getByRole("status").textContent).toBe("No transactions yet.");
    });

    it("says nothing on mount of an empty page", () => {
      render(<TransactionsListPage {...driven} transactions={[]} />);

      expect(screen.getByRole("status").textContent).toBe("");
    });

    it("says it is loading rather than showing a stale filtered-empty message", () => {
      render(<TransactionsListPage {...driven} isLoading filters={{ method: ["GET"] }} transactions={[]} />);

      expect(screen.getByRole("grid")).toHaveAttribute("aria-busy", "true");
      expect(screen.queryByText("No transactions match these filters.")).not.toBeInTheDocument();
    });
  });

  describe("controls appear only when they lead somewhere", () => {
    it("hides the search field when the consumer cannot receive the term", () => {
      render(<TransactionsListPage transactions={sampleTransactions} />);

      expect(screen.queryByPlaceholderText("Search by endpoint, method, status...")).not.toBeInTheDocument();
    });

    it("hides the filters sidebar when the consumer cannot receive the filters", () => {
      render(<TransactionsListPage transactions={sampleTransactions} />);

      expect(screen.queryByText("filters")).not.toBeInTheDocument();
    });

    it("hides the title, search and filters when embedded", () => {
      render(<TransactionsListPage {...driven} transactions={sampleTransactions} variant="embedded" />);

      expect(screen.queryByText("Transactions")).not.toBeInTheDocument();
      expect(screen.queryByPlaceholderText("Search by endpoint, method, status...")).not.toBeInTheDocument();
      expect(screen.queryByText("filters")).not.toBeInTheDocument();
    });
  });

  it("renders the transaction table with pagination", () => {
    render(<TransactionsListPage {...driven} transactions={sampleTransactions} />);

    expect(screen.getByRole("columnheader", { name: "Request" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Response" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Duration" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Date" })).toBeInTheDocument();

    // Top and bottom pagination, each in a mobile and a desktop view
    expect(screen.getAllByText("Previous")).toHaveLength(4);
    expect(screen.getAllByText("Next")).toHaveLength(4);
  });

  it("can toggle filter visibility", () => {
    render(<TransactionsListPage {...driven} transactions={sampleTransactions} />);

    fireEvent.click(screen.getByText("filters"));

    expect(screen.getByRole("heading", { name: "Status" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Method" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Endpoint" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Time" })).toBeInTheDocument();
    expect(screen.getByText("hide")).toBeInTheDocument();
  });

  it("applies custom className", () => {
    render(
      <TransactionsListPage
        {...driven}
        transactions={sampleTransactions}
        className="custom-class"
        data-testid="transaction-list"
      />,
    );

    const transactionList = screen.getByTestId("transaction-list");
    expect(transactionList).toHaveClass("custom-class");
    expect(transactionList).toHaveClass("space-y-6");
  });

  it("reports the transaction a row belongs to when it is clicked", () => {
    const onRowClick = vi.fn();
    const onTransactionSelect = vi.fn();
    const { container } = render(
      <TransactionsListPage
        {...driven}
        transactions={sampleTransactions}
        onRowClick={onRowClick}
        onTransactionSelect={onTransactionSelect}
      />,
    );

    fireEvent.click(container.querySelectorAll("tbody tr")[0]!);

    expect(onRowClick).toHaveBeenCalledWith(sampleTransactions[0].id);
    expect(onTransactionSelect).toHaveBeenCalledWith(sampleTransactions[0]);
  });

  describe("selection", () => {
    const selectedRows = (container: HTMLElement) => container.querySelectorAll('tbody tr[aria-selected="true"]');

    it("highlights the row a click selects, on its own when uncontrolled", () => {
      const { container } = render(<TransactionsListPage {...driven} transactions={sampleTransactions} />);

      fireEvent.click(container.querySelectorAll("tbody tr")[1]!);

      expect(selectedRows(container)).toHaveLength(1);
      expect(container.querySelectorAll("tbody tr")[1]).toHaveAttribute("aria-selected", "true");
    });

    it("highlights the row of the selectedId it is given, and nothing for null", () => {
      const { container, rerender } = render(
        <TransactionsListPage {...driven} transactions={sampleTransactions} selectedId={sampleTransactions[2]!.id} />,
      );
      expect(container.querySelectorAll("tbody tr")[2]).toHaveAttribute("aria-selected", "true");

      rerender(<TransactionsListPage {...driven} transactions={sampleTransactions} selectedId={null} />);
      expect(selectedRows(container)).toHaveLength(0);
    });

    it("holds no selection of its own when controlled: a click only reports", () => {
      const onTransactionSelect = vi.fn();
      const { container } = render(
        <TransactionsListPage
          {...driven}
          transactions={sampleTransactions}
          selectedId={null}
          onTransactionSelect={onTransactionSelect}
        />,
      );

      fireEvent.click(container.querySelectorAll("tbody tr")[0]!);

      expect(onTransactionSelect).toHaveBeenCalledWith(sampleTransactions[0]);
      expect(selectedRows(container)).toHaveLength(0);
    });

    it("does not deselect on a click outside, and listens to nothing on the document", () => {
      const add = vi.spyOn(document, "addEventListener");
      const windowAdd = vi.spyOn(window, "addEventListener");
      const onTransactionSelect = vi.fn();
      const { container } = render(
        <TransactionsListPage
          {...driven}
          transactions={sampleTransactions}
          onTransactionSelect={onTransactionSelect}
        />,
      );
      fireEvent.click(container.querySelectorAll("tbody tr")[0]!);

      fireEvent.mouseDown(document.body);

      expect(selectedRows(container)).toHaveLength(1);
      expect(onTransactionSelect).not.toHaveBeenCalledWith(null);
      expect([...add.mock.calls, ...windowAdd.mock.calls].filter(([type]) => type === "mousedown")).toHaveLength(0);
    });
  });

  const starName = "Favourite GET /api/users/123/profile";

  it("shows the favourites it is given and reports a toggle, holding no state of its own", () => {
    const onFavoriteChange = vi.fn();
    const favorites = new Set([sampleTransactions[0].id]);
    const { rerender } = render(
      <TransactionsListPage
        {...driven}
        transactions={sampleTransactions}
        favorites={favorites}
        onFavoriteChange={onFavoriteChange}
      />,
    );
    const star = screen.getByRole("button", { name: starName });
    expect(star).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(star);
    expect(onFavoriteChange).toHaveBeenCalledWith(sampleTransactions[0].id, false);
    expect(star).toHaveAttribute("aria-pressed", "true");

    rerender(
      <TransactionsListPage
        {...driven}
        transactions={sampleTransactions}
        favorites={new Set()}
        onFavoriteChange={onFavoriteChange}
      />,
    );
    expect(screen.getByRole("button", { name: starName })).toHaveAttribute("aria-pressed", "false");
  });

  it("has no star column without onFavoriteChange", () => {
    render(<TransactionsListPage {...driven} transactions={sampleTransactions} favorites={new Set(["tx-1"])} />);

    expect(screen.queryByRole("columnheader", { name: "Favourite" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: starName })).not.toBeInTheDocument();
  });

  /**
   * The star was an `svg` with a click handler: a mouse could favourite a row,
   * a keyboard could not reach it, and a screen reader heard nothing. It is a
   * toggle button now, named by the transaction it marks.
   */
  it("favourites a row from the keyboard, without choosing the row", async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    const onFavoriteChange = vi.fn();
    render(
      <TransactionsListPage
        {...driven}
        transactions={sampleTransactions}
        onRowClick={onRowClick}
        onFavoriteChange={onFavoriteChange}
      />,
    );

    const star = screen.getByRole("button", { name: starName });
    expect(star).toHaveAttribute("aria-pressed", "false");

    star.focus();
    await user.keyboard(" ");
    await user.keyboard("{Enter}");
    expect(onFavoriteChange).toHaveBeenCalledTimes(2);
    expect(onFavoriteChange).toHaveBeenCalledWith(sampleTransactions[0].id, true);
    expect(onRowClick).not.toHaveBeenCalled();
  });
});

describe("the transactions table's headers", () => {
  it("names the favourite column, whose header shows no text", () => {
    render(<TransactionsListPage {...driven} transactions={sampleTransactions} onFavoriteChange={vi.fn()} />);

    expect(screen.getByRole("columnheader", { name: "Favourite" })).toBeInTheDocument();
  });

  it("names its two paginators apart, above and below the list", () => {
    render(<TransactionsListPage {...driven} transactions={sampleTransactions} />);

    expect(screen.getByRole("navigation", { name: "Pagination, above the list" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Pagination, below the list" })).toBeInTheDocument();
  });
});

describe("pagination landmarks of a named page", () => {
  it("takes the page's aria-label into the names of its paginators", () => {
    render(<TransactionsListPage {...driven} transactions={sampleTransactions} aria-label="Errors" />);

    expect(screen.getByRole("navigation", { name: "Errors, pagination above the list" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Errors, pagination below the list" })).toBeInTheDocument();
  });

  it("takes the page's aria-labelledby into the names of its paginators", () => {
    render(
      <>
        <h2 id="errors-title">Errors</h2>
        <TransactionsListPage {...driven} transactions={sampleTransactions} aria-labelledby="errors-title" />
      </>,
    );

    expect(screen.getByRole("navigation", { name: "Errors pagination above the list" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Errors pagination below the list" })).toBeInTheDocument();
  });

  it("tells two named pages' landmarks apart", () => {
    render(
      <>
        <TransactionsListPage {...driven} transactions={sampleTransactions} aria-label="Errors" />
        <TransactionsListPage {...driven} transactions={sampleTransactions} aria-label="Slow requests" />
      </>,
    );

    expect(screen.getAllByRole("navigation", { name: /^Errors, / })).toHaveLength(2);
    expect(screen.getAllByRole("navigation", { name: /^Slow requests, / })).toHaveLength(2);
  });
});

describe("TransactionsListPage with a hostile request target", () => {
  it.each(HOSTILE_REQUEST_TARGETS)("renders the row of %j as received", (url) => {
    const transactions = [{ ...sampleTransactions[0], url }, ...sampleTransactions.slice(1)];

    const { container } = render(<TransactionsListPage {...driven} transactions={transactions} />);

    const shown = Array.from(container.querySelectorAll("[title]"))
      .filter((element) => element.getAttribute("title") === url)
      .map((element) => element.textContent)
      .join("");
    expect(shown).toBe(url);
  });
});

describe("TransactionsListPage filters card props", () => {
  it("passes the facet choice and the time options to the sidebar", () => {
    render(
      <TransactionsListPage
        {...driven}
        transactions={sampleTransactions}
        filtersOpen
        onFiltersOpenChange={() => undefined}
        visibleFacets={["time"]}
        timePrecision="hour"
        timePresets={["30d"]}
      />,
    );

    expect(screen.getByRole("button", { name: "30 d" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "24 h" })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /GET/ })).not.toBeInTheDocument();
  });

  it("passes the time precision to the sidebar", () => {
    render(
      <TransactionsListPage
        {...driven}
        transactions={sampleTransactions}
        filtersOpen
        onFiltersOpenChange={() => undefined}
        visibleFacets={["time"]}
        timePrecision="hour"
      />,
    );

    // Hour precision offers the presets by default; day precision offers none.
    expect(screen.getByRole("button", { name: "24 h" })).toBeInTheDocument();
  });
});
