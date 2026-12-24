import { sampleTransactions } from "@msqd/lydia/Models/Transactions/transactions.samples";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TransactionsList } from "./TransactionsList";

describe("TransactionsList", () => {
  it("renders the transactions it is given, with no title, search or filters of its own", () => {
    render(<TransactionsList transactions={sampleTransactions} />);

    expect(screen.getAllByRole("row").length).toBeGreaterThan(sampleTransactions.length - 1);
    expect(screen.queryByRole("heading", { name: "Transactions" })).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Search by endpoint, method, status...")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show filters sidebar" })).not.toBeInTheDocument();
  });

  it("renders its slots around the table: the search slot above it, the filters slot before it", () => {
    render(
      <TransactionsList
        transactions={sampleTransactions}
        searchSlot={<div data-testid="search-slot" />}
        filtersSlot={<div data-testid="filters-slot" />}
      />,
    );

    const table = screen.getAllByRole("row")[0];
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

    const row = screen.getAllByRole("row")[1];
    await user.click(row);

    expect(onTransactionSelect).toHaveBeenCalledWith(sampleTransactions[0]);
    expect(row).toHaveAttribute("aria-selected", "true");
  });

  it("holds no selection of its own when selectedId is given", async () => {
    const user = userEvent.setup();
    render(<TransactionsList transactions={sampleTransactions} selectedId={null} />);

    await user.click(screen.getAllByRole("row")[1]);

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

    const [, row] = screen.getAllByRole("row");
    expect(within(row).getByText("Abandoned")).toBeInTheDocument();
    expect(within(row).queryByRole("img", { name: /TPDEX/ })).not.toBeInTheDocument();
  });

  it.each([undefined, null])("shows a status code of %s as a dash, announced as none", (statusCode) => {
    render(<TransactionsList transactions={[{ ...finished, statusCode }]} />);

    const [, row] = screen.getAllByRole("row");
    expect(within(row).getByRole("img", { name: "No status code" })).toHaveTextContent("—");
    expect(within(row).queryByTestId(/status-badge/)).not.toBeInTheDocument();
  });
});
