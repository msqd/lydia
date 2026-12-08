import { ToastProvider } from "@msqd/lydia/Components/Toast";
import { sampleDetailedTransaction } from "@msqd/lydia/Pages/Transactions/Detail/TransactionsDetailPage.samples";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TransactionDetail } from "./TransactionDetail";

describe("TransactionDetail", () => {
  it("shows the metadata, the request and the response, with no title of its own", () => {
    render(
      <ToastProvider>
        <TransactionDetail transaction={sampleDetailedTransaction} data-testid="root" className="extra" />
      </ToastProvider>,
    );

    expect(screen.getByTestId("root")).toHaveClass("h-full", "extra");
    expect(screen.getByText("Request")).toBeInTheDocument();
    expect(screen.getByText("Response")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  });
});
