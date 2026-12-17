import { FolderIcon } from "@heroicons/react/24/outline";
import { H2, HeadingLevel, P, Section } from "@msqd/lydia/Components";
import { Drawer } from "@msqd/lydia/Components/Dialog";
import {
  TransactionDetail,
  TransactionsExplorerSidebar,
  TransactionsList,
  type TransactionsListDataProps,
} from "@msqd/lydia/Elements/Transactions";
import type { EndpointCount, Selection } from "@msqd/lydia/Models/Transactions/endpoints";
import type { DetailedTransaction, Transaction } from "@msqd/lydia/Models/Transactions/types";
import { useState } from "react";
import { twMerge } from "tailwind-merge";

export interface ExplorerPageProps extends TransactionsListDataProps {
  /**
   * The tree's data: how many transactions each API holds at each path. The page never counts them
   * itself; `endpointsOf` derives them from transactions already in memory.
   */
  endpoints: EndpointCount[];
  /**
   * The transactions for `selectedPath`, exactly as the list shows them: the page does not filter,
   * sort or paginate them. The list props (`page`, `total`, `onPageChange`, ...) describe them.
   */
  transactions: Transaction[];
  /** The selected tree node. Omit it and the page keeps the selection itself; `null` is no selection. */
  selectedPath?: Selection | null;
  /** Called with the node the user selects. */
  onSelectPath?: (path: Selection) => void;
  /**
   * The id of the highlighted transaction. Omit it and the page keeps the selection itself; `null` is
   * none. The highlight follows `selectedTransaction` when no id says otherwise.
   */
  selectedTransactionId?: string | null;
  /** Called with the id of the transaction the user opens, or `null` when the drawer closes. */
  onSelectTransaction?: (transactionId: string | null) => void;
  /**
   * The full transaction shown in the drawer, which opens while it is set. The list holds summaries
   * only: fetch the detail when `onSelectTransaction` reports an id, then pass it here.
   */
  selectedTransaction?: DetailedTransaction | null;
  className?: string;
}

export function ExplorerPage({
  endpoints,
  transactions,
  selectedPath,
  onSelectPath,
  selectedTransactionId,
  onSelectTransaction,
  selectedTransaction = null,
  className,
  ...list
}: ExplorerPageProps) {
  const [ownPath, setOwnPath] = useState<Selection | null>(null);
  const [ownTransactionId, setOwnTransactionId] = useState<string | null>(null);
  const selected = selectedPath === undefined ? ownPath : selectedPath;
  const transactionId =
    (selectedTransactionId === undefined ? ownTransactionId : selectedTransactionId) ?? selectedTransaction?.id ?? null;
  const isDrawerOpen = selectedTransaction !== null;

  const handleSelectPath = (path: Selection) => {
    setOwnPath(path);
    onSelectPath?.(path);
  };

  const selectTransaction = (id: string | null) => {
    setOwnTransactionId(id);
    onSelectTransaction?.(id);
  };

  const handleTransactionSelect = (transaction: Transaction) => selectTransaction(transaction.id);

  const handleCloseDrawer = () => selectTransaction(null);

  return (
    <div className={twMerge("h-full", className)}>
      <Section className="mb-6">
        <H2>API Explorer</H2>
        <P className="text-gray-500 mt-2">
          Browse and explore API endpoints hierarchically. Select an API or endpoint to view related transactions.
        </P>
      </Section>

      <div className="flex gap-4 h-[calc(100%-8rem)]">
        {/* Left panel - Tree view */}
        <TransactionsExplorerSidebar
          className="w-80"
          endpoints={endpoints}
          selected={selected}
          onSelect={handleSelectPath}
        />

        {/* Right panel - Transaction list */}
        <div className="flex-1 bg-white rounded-lg shadow overflow-hidden">
          {selected ? (
            <TransactionsList
              {...list}
              transactions={transactions}
              onTransactionSelect={handleTransactionSelect}
              selectedId={transactionId}
              className="h-full"
            />
          ) : (
            <div className="h-full flex items-center justify-center">
              <div className="text-center">
                <FolderIcon className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="text-sm text-gray-500">Select an API or endpoint to view transactions</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Transaction Detail Drawer */}
      <Drawer isOpen={isDrawerOpen} onClose={handleCloseDrawer} title="Transaction Details">
        {selectedTransaction && (
          // The drawer title is an h2: the detail's own headings go below it.
          <HeadingLevel level={2}>
            <TransactionDetail transaction={selectedTransaction} />
          </HeadingLevel>
        )}
      </Drawer>
    </div>
  );
}
