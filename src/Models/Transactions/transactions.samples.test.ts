import { sampleDetailedTransactions as synthesized } from "@msqd/lydia/Elements/Transactions/TransactionsDetailPage.samples";
import { describe, expect, it } from "vitest";
import { sampleDetailedTransaction, sampleXmlTransaction } from "./transactions.samples";
import type { DetailedTransaction } from "./types";

const forwardedFor = ({ request }: DetailedTransaction) =>
  request.headers.find((header) => header.name === "X-Forwarded-For")?.value;

describe("the sample transactions", () => {
  // `X-Forwarded-For` names the original client, the peer address the machine that connected to the proxy.
  it.each(
    [sampleDetailedTransaction, sampleXmlTransaction, ...synthesized]
      .filter((transaction) => forwardedFor(transaction) !== undefined)
      .map((transaction) => [transaction.id, transaction] as const),
  )("forwards for an address other than the peer of %s", (_id, transaction) => {
    expect(transaction.networkPeerAddress).toBeTruthy();
    expect(forwardedFor(transaction)).not.toBe(transaction.networkPeerAddress);
  });
});
