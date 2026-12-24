import { ToastProvider } from "@msqd/lydia/Components/Toast";
import { sampleDetailedTransaction } from "@msqd/lydia/Elements/Transactions/TransactionsDetailPage.samples";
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

  it.each(["request", "response"] as const)("shows what changed in the %s headers from their baseline", (side) => {
    const message = {
      headers: [{ name: "Via", value: "1.1 harp" }],
      baselineHeaders: [{ name: "Proxy-Connection", value: "keep-alive" }],
    };
    render(
      <ToastProvider>
        <TransactionDetail transaction={{ ...sampleDetailedTransaction, [side]: message }} />
      </ToastProvider>,
    );

    expect(screen.getByRole("img", { name: "added" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "removed" })).toBeInTheDocument();
  });
});
