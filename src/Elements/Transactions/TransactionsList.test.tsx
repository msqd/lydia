import { TransactionFiltersCard } from "@msqd/lydia/Elements/Transactions/TransactionFiltersCard";
import { deriveTransactionFacets } from "@msqd/lydia/Models/Transactions/facets";
import { sampleTransactions } from "@msqd/lydia/Models/Transactions/transactions.samples";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import { OBJECTS } from "@msqd/lydia/oddFields.test-utils";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { TransactionsList, type TransactionsListProps } from "./TransactionsList";

describe("TransactionsList", () => {
  it("renders the transactions it is given, with no title, search or filters of its own", () => {
    render(<TransactionsList transactions={sampleTransactions} />);

    expect(screen.getAllByRole("row").length).toBeGreaterThan(sampleTransactions.length - 1);
    expect(screen.queryByRole("heading", { name: "Transactions" })).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Search by endpoint, method, status...")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show filters sidebar" })).not.toBeInTheDocument();
  });

  it.each([
    ["absent", undefined],
    ["null", null],
    ["empty", {}],
    ["one tag", { env: "prod" }],
    ["a string", "ab"],
    ["an array", ["env=prod"]],
  ])("renders a row whatever its tags hold, %s", (_label, tags) => {
    const transaction = { ...sampleTransactions[0]!, tags: tags as Record<string, string> };
    render(<TransactionsList transactions={[transaction]} />);

    expect(screen.getByText(transaction.httpRequestMethod)).toBeInTheDocument();
  });

  it("renders its slots around the table: the search slot above it, the filters slot before it", () => {
    render(
      <TransactionsList
        transactions={sampleTransactions}
        searchSlot={<div data-testid="search-slot" />}
        filtersSlot={<div data-testid="filters-slot" />}
      />,
    );

    const table = screen.getAllByRole("row")[0]!;
    const search = screen.getByTestId("search-slot");
    const filters = screen.getByTestId("filters-slot");
    expect(search.compareDocumentPosition(filters) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(filters.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("names its pagination after its own accessible name and passes the rest to its root", () => {
    render(<TransactionsList transactions={sampleTransactions} aria-label="Errors" data-testid="root" />);

    expect(screen.getByTestId("root")).toHaveAttribute("aria-label", "Errors");
    expect(screen.getByRole("navigation", { name: "Errors, pagination above the list" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Errors, pagination below the list" })).toBeInTheDocument();
  });

  it("reports the chosen row, and highlights it on its own until told otherwise", async () => {
    const user = userEvent.setup();
    const onTransactionSelect = vi.fn();
    render(<TransactionsList transactions={sampleTransactions} onTransactionSelect={onTransactionSelect} />);

    const row = screen.getAllByRole("row")[1]!;
    await user.click(row);

    expect(onTransactionSelect).toHaveBeenCalledWith(sampleTransactions[0]);
    expect(row).toHaveAttribute("aria-selected", "true");
  });

  it("holds no selection of its own when selectedId is given", async () => {
    const user = userEvent.setup();
    render(<TransactionsList transactions={sampleTransactions} selectedId={null} />);

    await user.click(screen.getAllByRole("row")[1]!);

    expect(screen.getAllByRole("row")[1]).not.toHaveAttribute("aria-selected", "true");
  });

  it("offers to reset when the empty list is narrowed, and says it is empty otherwise", async () => {
    const user = userEvent.setup();
    const onResetFilters = vi.fn();
    const { rerender } = render(
      <TransactionsList transactions={[]} search="payments" onResetFilters={onResetFilters} />,
    );

    const empty = screen.getByText("No transactions match these filters.");
    await user.click(within(empty.parentElement as HTMLElement).getByRole("button", { name: "Reset filters" }));
    expect(onResetFilters).toHaveBeenCalledOnce();

    rerender(<TransactionsList transactions={[]} />);
    expect(screen.getByText("No transactions yet.")).toBeInTheDocument();
  });
});

describe("TransactionsList, a transaction with nothing recorded", () => {
  const [finished] = sampleTransactions;

  it("shows the abandoned badge in place of the duration", () => {
    render(
      <TransactionsList
        transactions={[{ ...finished, status: "Abandoned", responseTime: undefined, tpdex: undefined }]}
      />,
    );

    const row = screen.getAllByRole("row")[1]!;
    expect(within(row).getByText("Abandoned")).toBeInTheDocument();
    expect(within(row).queryByRole("img", { name: /TPDEX/ })).not.toBeInTheDocument();
  });

  it.each([undefined, null])("shows a status code of %s as a dash, announced as none", (httpResponseStatusCode) => {
    render(<TransactionsList transactions={[{ ...finished, httpResponseStatusCode }]} />);

    const row = screen.getAllByRole("row")[1]!;
    expect(within(row).getByRole("img", { name: "No status code" })).toHaveTextContent("—");
    expect(within(row).queryByTestId(/status-badge/)).not.toBeInTheDocument();
  });
});

describe("TransactionsList, columns chosen per width", () => {
  const markup = (columnsFrom?: unknown) => {
    const { container, unmount } = render(
      <TransactionsList
        transactions={sampleTransactions}
        favorites={new Set([sampleTransactions[0]?.id ?? ""])}
        onFavoriteChange={() => undefined}
        columnsFrom={columnsFrom as TransactionsListProps["columnsFrom"]}
      />,
    );
    const html = container.innerHTML;
    unmount();
    return html;
  };

  it.each([
    ["missing", undefined],
    ["null", null],
    ["a string", "date"],
    ["a number", 640],
    ["a boolean", true],
    ["an array", ["date"]],
  ])("leaves the list's markup unchanged when the prop is %s", (_, value) => {
    const unchanged = markup();

    expect(markup(value)).toBe(unchanged);
    expect(unchanged).not.toMatch(/@max-|@container|role="row"|role="gridcell"/);
  });

  it.each([
    ["an unknown column", { flags: 640, bogus: 768 }],
    ["an inherited key", Object.create({ date: 640 })],
    ["a width as a string", { date: "640" }],
    ["a width outside the set", { date: 800 }],
    ["a null width", { date: null }],
    ["a missing width", { date: undefined }],
  ])("shows every column, as an empty object does, for %s", (_, value) => {
    expect(markup(value)).toBe(markup({}));
  });

  it("states each column's width in CSS alone, so a server render holds it", () => {
    const html = renderToStaticMarkup(
      <TransactionsList
        transactions={sampleTransactions}
        columnsFrom={{ request: 640, response: 768, duration: 1024, date: 640 }}
      />,
    );
    const table = new DOMParser().parseFromString(html, "text/html");
    const classesOf = (cells: Iterable<Element>) => [...cells].map((cell) => cell.getAttribute("class") ?? "");

    for (const cells of [table.querySelectorAll("thead th"), table.querySelectorAll("tbody tr:first-child td")]) {
      const [request, response, duration, date] = classesOf(cells);
      expect(request).toContain("@max-[640px]/transactions:hidden");
      expect(response).toContain("@max-[768px]/transactions:hidden");
      expect(duration).toContain("@max-[1024px]/transactions:hidden");
      expect(date).toContain("@max-[640px]/transactions:hidden");
    }
  });

  it("gives its placeholders the same columns as its rows", () => {
    const { container } = render(<TransactionsList transactions={[]} isLoading columnsFrom={{ date: 768 }} />);

    for (const row of container.querySelectorAll("tbody tr")) {
      expect(row).toHaveAttribute("role", "row");
      const cells = row.querySelectorAll("td");
      expect(cells).toHaveLength(4);
      expect(cells[3]?.getAttribute("class")).toContain("@max-[768px]/transactions:hidden");
    }
  });

  it("adds the stacked form's classes to the API name and the path", () => {
    render(<TransactionsList transactions={sampleTransactions.slice(0, 1)} columnsFrom={{}} />);

    expect(screen.getByText("users-api").getAttribute("class")).toContain("@max-[1024px]/transactions:break-all");
    expect(screen.getByTitle(sampleTransactions[0]?.url ?? "").getAttribute("class")).toContain(
      "@max-[1024px]/transactions:ml-0",
    );
  });

  it("keeps a table's roles when its rows are given explicit ones", () => {
    render(<TransactionsList transactions={sampleTransactions} columnsFrom={{}} />);

    const grid = screen.getByRole("grid");
    expect(within(grid).getAllByRole("rowgroup")).toHaveLength(2);
    expect(within(grid).getAllByRole("columnheader")).toHaveLength(4);
    expect(within(grid).getAllByRole("row")).toHaveLength(sampleTransactions.length + 1);
    for (const cell of grid.querySelectorAll("tbody td")) expect(cell).toHaveAttribute("role", "gridcell");
  });
});

describe("TransactionsList with an odd optional field", () => {
  it.each(OBJECTS)("renders its row and the facets derived from it for %s", (_label, value) => {
    const transactions = [
      { ...sampleTransactions[0]!, httpResponseStatusCode: value, apiName: value, tpdex: value } as Transaction,
    ];

    render(
      <TransactionsList
        transactions={transactions}
        filtersSlot={
          <TransactionFiltersCard
            filters={{}}
            onFiltersChange={() => {}}
            onResetFilters={() => {}}
            facets={deriveTransactionFacets(transactions)}
          />
        }
      />,
    );

    expect(screen.getByRole("img", { name: "No status code" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /^Estimated TPDEX/ })).toBeInTheDocument();
  });
});
