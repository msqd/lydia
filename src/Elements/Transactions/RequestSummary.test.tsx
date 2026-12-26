import { BLANK_NAMES } from "@msqd/lydia/hostileInputs.test-utils";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import { NOT_TEXTS } from "@msqd/lydia/oddFields.test-utils";
import { describe, expect, it } from "vitest";
import { customRender, screen } from "@/Components/Utilities/Testing";
import { RequestSummary } from "./RequestSummary";

const transaction: Transaction = {
  id: "tx001",
  url: "/api/users?page=2",
  httpRequestMethod: "GET",
  status: "Successful",
  httpResponseStatusCode: 200,
  timestamp: "2024-03-20T10:30:00Z",
  responseTime: 120,
  client: "Test Client",
  apiName: "Users API",
};

describe("RequestSummary", () => {
  it("shows the method, the API name, the path and the query", () => {
    customRender(<RequestSummary transaction={transaction} />);

    expect(screen.getByText("GET")).toBeInTheDocument();
    expect(screen.getByText("Users API")).toBeInTheDocument();
    expect(screen.getByText("/api/users")).toHaveAttribute("title", "/api/users?page=2");
    expect(screen.getByText("?page=2")).toBeInTheDocument();
  });
});

describe("RequestSummary with an odd API name", () => {
  it.each([...NOT_TEXTS, ...BLANK_NAMES.map((name): [string, unknown] => [JSON.stringify(name), name])])(
    "shows no tag for %s",
    (_label, apiName) => {
      const { container } = customRender(<RequestSummary transaction={{ ...transaction, apiName } as Transaction} />);

      // The method badge, the path and the query, with nothing between the first two.
      expect(container.querySelector("span.font-normal")?.children).toHaveLength(3);
    },
  );
});
