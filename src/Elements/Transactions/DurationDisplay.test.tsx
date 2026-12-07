import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import { describe, expect, it } from "vitest";
import { customRender, screen } from "@/Components/Utilities/Testing";
import { DurationDisplay } from "./DurationDisplay";

const transaction: Transaction = {
  id: "tx001",
  url: "/api/users",
  method: "GET",
  status: "Successful",
  statusCode: 200,
  timestamp: "2024-03-20T10:30:00Z",
  responseTime: 120,
  client: "Test Client",
};

describe("DurationDisplay", () => {
  it.each([
    [0, "0ms"],
    [999, "999ms"],
    [1000, "1.0s"],
    [1234, "1.2s"],
  ])("prints %i ms as %s", (responseTime, expected) => {
    customRender(<DurationDisplay transaction={{ ...transaction, responseTime }} />);

    expect(screen.getByText(expected)).toBeInTheDocument();
  });
});
