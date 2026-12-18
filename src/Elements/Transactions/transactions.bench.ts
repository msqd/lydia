import { endpointsOf } from "@msqd/lydia/Models/Transactions/endpoints";
import { deriveTransactionFacets } from "@msqd/lydia/Models/Transactions/facets";
import { filterTransactions } from "@msqd/lydia/Models/Transactions/filtering";
import { manyTransactions } from "@msqd/lydia/Models/Transactions/manyTransactions.samples";
import { bench, describe } from "vitest";
import { buildApiTree } from "./TransactionsExplorerSidebar";

const SIZES = [10_000, 100_000];
// Few iterations: the 100k cases take long enough that vitest's default sampling time would dominate a run.
const OPTIONS = { iterations: 5, warmupIterations: 1, time: 0, warmupTime: 0 };

for (const size of SIZES) {
  describe(`${size} transactions`, () => {
    const transactions = manyTransactions(size);
    const endpoints = endpointsOf(transactions);

    bench(
      "filterTransactions: facets, search and time",
      () => {
        filterTransactions(transactions, {
          filters: {
            method: ["GET", "POST"],
            status: ["2"],
            tags: ["env=production"],
            time: { startDate: "2025-05-20", endDate: "2025-06-02" },
          },
          search: "orders",
          now: new Date("2025-06-01T12:00:00Z"),
        });
      },
      OPTIONS,
    );

    bench(
      "deriveTransactionFacets",
      () => {
        deriveTransactionFacets(transactions);
      },
      OPTIONS,
    );

    bench(
      "explorer tree build (buildApiTree)",
      () => {
        buildApiTree(endpoints);
      },
      OPTIONS,
    );

    // The sort a consumer holding every transaction in memory applies to those under the selected node, newest first.
    bench(
      "explorer sort by timestamp",
      () => {
        [...transactions].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      },
      OPTIONS,
    );
  });
}
