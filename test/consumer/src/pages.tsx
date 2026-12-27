import { ToastProvider } from "@msqd/lydia/Components/Toast";
import type { DetailedTransaction, Transaction } from "@msqd/lydia/Models";
import { TransactionsDetailPage, TransactionsListPage } from "@msqd/lydia/Pages/Transactions";
import type { ReactElement } from "react";

// Each path is written nowhere else in its page: finding it proves that the row, or the detail, is drawn.
const listPath = "/consumer-check/listed-transaction";
const detailPath = "/consumer-check/detailed-transaction";

const transaction: Transaction = {
  id: "listed",
  url: listPath,
  httpRequestMethod: "GET",
  timestamp: "2025-01-01T00:00:00Z",
  httpResponseStatusCode: 200,
  responseTime: 42,
};

const detailedTransaction: DetailedTransaction = {
  id: "detailed",
  url: detailPath,
  httpRequestMethod: "POST",
  timestamp: "2025-01-01T00:00:00Z",
  httpResponseStatusCode: 201,
  responseTime: 42,
  request: { headers: [{ name: "accept", value: "application/json" }] },
  response: {
    headers: [{ name: "content-type", value: "application/json" }],
    mediaType: "application/json",
    body: { created: true },
  },
};

export const pages: Record<"TransactionsListPage" | "TransactionsDetailPage", { element: ReactElement; path: string }> =
  {
    TransactionsListPage: { element: <TransactionsListPage transactions={[transaction]} />, path: listPath },
    TransactionsDetailPage: {
      element: (
        <ToastProvider>
          <TransactionsDetailPage transaction={detailedTransaction} />
        </ToastProvider>
      ),
      path: detailPath,
    },
  };
