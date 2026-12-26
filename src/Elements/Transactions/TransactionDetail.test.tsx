import { ToastProvider } from "@msqd/lydia/Components/Toast";
import { sampleDetailedTransaction } from "@msqd/lydia/Elements/Transactions/TransactionsDetailPage.samples";
import type { DetailedTransaction } from "@msqd/lydia/Models/Transactions/types";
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

  const detail = (changes: Record<string, unknown>) =>
    render(
      <ToastProvider>
        <TransactionDetail transaction={{ ...sampleDetailedTransaction, ...changes } as DetailedTransaction} />
      </ToastProvider>,
    );

  it.each([
    ["absent", undefined],
    ["null", null],
    ["a string", "gone"],
    ["an empty string", ""],
    ["a number", 0],
    ["a boolean", false],
    ["an array", []],
  ])("keeps the Response section, open, with one line when the response is %s", (_label, response) => {
    detail({ status: "Abandoned", response });

    expect(screen.getByRole("button", { name: "Response" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("No response was recorded.")).toHaveClass("text-gray-500");
    expect(screen.queryByRole("group", { name: "Response headers" })).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Request headers" })).toBeInTheDocument();
  });

  it.each([
    ["Pending", "No response yet."],
    ["Successful", "No response was recorded."],
    ["Failed", "No response was recorded."],
    ["Abandoned", "No response was recorded."],
  ])("words the missing response of a %s transaction", (status, line) => {
    detail({ status, response: undefined });

    expect(screen.getByText(/^No response/)).toHaveTextContent(line);
  });

  it.each([
    ["absent", {}],
    ["null", { headers: null }],
    ["a string", { headers: "ab" }],
    ["an object", { headers: { Server: "nginx" } }],
    ["not an array, with a body and a baseline", { headers: 1, baselineHeaders: 2, body: "kept" }],
  ])("shows No headers when the headers of a response are %s", (_label, response) => {
    detail({ response });

    expect(screen.getByRole("group", { name: "Response headers" })).toHaveTextContent(/^No headers$/);
    expect(screen.queryByText(/^No response/)).not.toBeInTheDocument();
  });

  it("shows a response that is there, whatever the status, with no line about it", () => {
    detail({ status: "Pending" });

    expect(screen.getByRole("group", { name: "Response headers" })).toHaveTextContent("Server:nginx/1.20.1");
    expect(screen.queryByText(/^No response/)).not.toBeInTheDocument();
  });
});
