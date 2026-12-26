import { useClientSideTransactions } from "@msqd/lydia/Elements/Transactions";
import { endpointsOf, type GroupSegmentOptions, type Selection } from "@msqd/lydia/Models/Transactions/endpoints";
import type { DetailedTransaction } from "@msqd/lydia/Models/Transactions/types";
import { useMemo, useState } from "react";
import { ExplorerPage } from "./ExplorerPage";

const NONE: DetailedTransaction[] = [];

export interface ClientSideExplorerPageProps extends GroupSegmentOptions {
  /** Every transaction there is: this stands in for the whole dataset a server would hold. */
  transactions: DetailedTransaction[];
  /** The tree node selected at first render. */
  initialPath?: Selection | null;
  /** The transaction opened at first render. */
  initialTransactionId?: string | null;
}

/**
 * Drives `ExplorerPage` the way a consumer backed by a server would, with everything in memory: the
 * counts, the transactions of the selected node and their pagination come from the client-side
 * hook, and the detail from a lookup. For stories and tests; a real consumer asks its API.
 */
export function ClientSideExplorerPage({
  transactions,
  initialPath = null,
  initialTransactionId = null,
  groupSegment,
}: ClientSideExplorerPageProps) {
  const [path, setPath] = useState<Selection | null>(initialPath);
  const [transactionId, setTransactionId] = useState<string | null>(initialTransactionId);
  const endpoints = useMemo(() => endpointsOf(transactions, { groupSegment }), [transactions, groupSegment]);
  const newestFirst = useMemo(
    () => [...transactions].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
    [transactions],
  );
  // No node selected lists nothing, where the hook reads no path as every transaction.
  const list = useClientSideTransactions(path === null ? NONE : newestFirst, { selectedPath: path, groupSegment });

  return (
    <ExplorerPage
      {...list}
      endpoints={endpoints}
      selectedPath={path}
      onSelectPath={setPath}
      selectedTransactionId={transactionId}
      onSelectTransaction={setTransactionId}
      selectedTransaction={transactions.find((transaction) => transaction.id === transactionId) ?? null}
    />
  );
}
