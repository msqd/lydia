import { ToastProvider } from "@msqd/lydia/Components/Toast";
import { sampleDetailedTransaction } from "@msqd/lydia/Elements/Transactions/TransactionsDetailPage.samples";
import { fireEvent, render, screen } from "@testing-library/react";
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

  it.each([
    ["absent", undefined, []],
    ["null", null, []],
    ["empty", {}, []],
    ["one tag", { env: "prod" }, ["env=prod"]],
    ["a string", "ab", []],
    ["an array", ["env=prod"], []],
  ])("shows the tags, %s", (_label, tags, shown) => {
    const transaction = { ...sampleDetailedTransaction, tags: tags as Record<string, string> };
    render(
      <ToastProvider>
        <TransactionDetail transaction={transaction} />
      </ToastProvider>,
    );
    // The metadata is closed at first; its toggle is the first button of the detail.
    fireEvent.click(screen.getAllByRole("button")[0] as HTMLElement);

    expect(screen.getByText("Client")).toBeInTheDocument();
    expect(screen.queryByText("Tags") !== null).toBe(shown.length > 0);
    expect(screen.queryAllByText(/^[^=\s]+=[^=\s]+$/).map((tag) => tag.textContent)).toEqual(shown);
  });
});
