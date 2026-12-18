import { FolderIcon } from "@heroicons/react/24/outline";
import { H2, HeadingLevel, P, Section } from "@msqd/lydia/Components";
import { Drawer } from "@msqd/lydia/Components/Dialog";
import { useSelection } from "@msqd/lydia/Components/Utilities/useSelection";
import {
  TransactionDetail,
  TransactionsExplorerSidebar,
  TransactionsList,
  useClientSideTransactions,
} from "@msqd/lydia/Elements/Transactions";
import { isUnder, type Selection } from "@msqd/lydia/Models/Transactions/endpoints";
import type { DetailedTransaction, Transaction } from "@msqd/lydia/Models/Transactions/types";
import { useMemo } from "react";
import { twMerge } from "tailwind-merge";

export interface ExplorerPageProps {
  transactions: DetailedTransaction[];
  /**
   * The selected tree node. The mode is fixed at the first render: given (even `null`) the page is
   * controlled for its whole life, and `undefined` or `null` afterwards both mean no selection; omitted,
   * the page keeps the selection itself and ignores later values (with a development-only
   * `console.error` the first time).
   *
   * From a router, pass `null`, not `undefined`, for no selection (`param ?? null`): a value that arrives
   * after the first render (the Next.js Pages Router before `isReady`) is ignored, with that warning.
   */
  selectedPath?: Selection | null;
  /** Called with the node the user selects, in both modes. */
  onSelectPath?: (path: Selection) => void;
  /**
   * The id of the transaction shown in the drawer. The mode is fixed at the first render: given (even
   * `null`) the page is controlled for its whole life, and `undefined` or `null` afterwards both mean no
   * selection; omitted, the page keeps the selection itself and ignores later values (with a
   * development-only `console.error` the first time). An id unknown to `transactions` leaves the drawer closed.
   *
   * From a router, pass `null`, not `undefined`, for no selection (`param ?? null`): a value that arrives
   * after the first render (the Next.js Pages Router before `isReady`) is ignored, with that warning.
   */
  selectedTransactionId?: string | null;
  /** Called with the id of the transaction the user opens, or `null` when the drawer closes, in both modes. */
  onSelectTransaction?: (transactionId: string | null) => void;
  className?: string;
}

export function ExplorerPage({
  transactions,
  selectedPath,
  onSelectPath,
  selectedTransactionId,
  onSelectTransaction,
  className,
}: ExplorerPageProps) {
  const [selected, setOwnPath] = useSelection(selectedPath, "selectedPath");
  const [transactionId, setOwnTransactionId] = useSelection(selectedTransactionId, "selectedTransactionId");
  // Resolve the full detailed transaction from the data we were given.
  const selectedTransaction =
    transactionId === null ? null : (transactions.find((t) => t.id === transactionId) ?? null);

  const handleSelectPath = (path: Selection) => {
    setOwnPath(path);
    onSelectPath?.(path);
  };

  const selectTransaction = (id: string | null) => {
    setOwnTransactionId(id);
    onSelectTransaction?.(id);
  };
  const isDrawerOpen = selectedTransaction !== null;

  const filteredTransactions = useMemo(() => {
    if (!selected) return [];
    return transactions
      .filter((t) => isUnder(t, selected))
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [selected, transactions]);

  // The tree selection is the only filtering here, and it happens above: the list still paginates,
  // so it is driven by the client-side fallback. It shows neither search nor filters, so their
  // handlers stay out of it.
  const { facets, onFiltersChange, onSearchChange, ...listedTransactions } =
    useClientSideTransactions(filteredTransactions);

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
          transactions={transactions}
          selected={selected}
          onSelect={handleSelectPath}
        />

        {/* Right panel - Transaction list */}
        <div className="flex-1 bg-white rounded-lg shadow overflow-hidden">
          {selected ? (
            <TransactionsList
              {...listedTransactions}
              onTransactionSelect={handleTransactionSelect}
              selectedId={selectedTransaction?.id ?? null}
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
