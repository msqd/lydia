import { FolderIcon } from "@heroicons/react/24/outline";
import { H2, HeadingLevel, P, Section } from "@msqd/lydia/Components";
import { Drawer } from "@msqd/lydia/Components/Dialog";
import { useSelection } from "@msqd/lydia/Components/Utilities/useSelection";
import {
  type ClientSideOnlyProps,
  TransactionDetail,
  TransactionsExplorerSidebar,
  TransactionsList,
  type TransactionsListDataProps,
} from "@msqd/lydia/Elements/Transactions";
import type { EndpointCount, Selection } from "@msqd/lydia/Models/Transactions/endpoints";
import type { DetailedTransaction, Transaction } from "@msqd/lydia/Models/Transactions/types";
import { twMerge } from "tailwind-merge";

export interface ExplorerPageProps extends TransactionsListDataProps, ClientSideOnlyProps {
  /**
   * The tree's data: how many transactions each API holds at each path. The page never counts them
   * itself; `endpointsOf` derives them from transactions already in memory.
   *
   * Keep the same array between renders: a new one renders every tree row again. With `endpointsOf`, that is
   * `useMemo(() => endpointsOf(allTransactions), [allTransactions])`: the whole dataset (not this page's
   * `transactions`), in an array that is kept too.
   */
  endpoints: EndpointCount[];
  /**
   * The transactions for `selectedPath`, exactly as the list shows them: the page does not filter,
   * sort or paginate them. The list props (`page`, `total`, `onPageChange`, ...) describe them.
   */
  transactions: Transaction[];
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
   * The id of the highlighted transaction; it no longer opens the drawer (`selectedTransaction` does).
   * The mode is fixed at the first render: given (even `null`) the page is controlled for its whole life,
   * and `undefined` or `null` afterwards both mean no highlight; omitted, the page keeps the highlight
   * itself and ignores later values (with a development-only `console.error` the first time). The
   * highlight follows `selectedTransaction` when no id says otherwise.
   *
   * From a router, pass `null`, not `undefined`, for no selection (`param ?? null`): a value that arrives
   * after the first render (the Next.js Pages Router before `isReady`) is ignored, with that warning.
   */
  selectedTransactionId?: string | null;
  /** Called with the id of the transaction the user opens, or `null` when the drawer closes, in both modes. */
  onSelectTransaction?: (transactionId: string | null) => void;
  /**
   * The full transaction shown in the drawer, which opens while it is set. The list holds summaries
   * only: fetch the detail when `onSelectTransaction` reports an id, then pass it here. The mode is fixed
   * at the first render: pass `null` (not `undefined`) from the first render to control the drawer, then
   * the detail once fetched, and `null` again to close it. Left `undefined` at the first render, the page
   * is uncontrolled, ignores later values (with a development-only `console.error` the first time) and
   * never opens the drawer, as it holds no detail to show.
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
  selectedTransaction,
  className,
  searchSlot,
  filtersSlot,
  filters,
  onResetFilters,
  search,
  page,
  total,
  pageCount,
  itemsPerPage,
  onPageChange,
  favorites,
  onFavoriteChange,
  isLoading,
  columnsFrom,
  // Accepted so that `useClientSideTransactions`'s result spreads onto the page, and dropped: only the
  // list props above are passed on, so an extra key never reaches the list's DOM.
  facets: _facets,
  onFiltersChange: _onFiltersChange,
  onSearchChange: _onSearchChange,
}: ExplorerPageProps) {
  const [selected, selectPath] = useSelection(selectedPath, "selectedPath", onSelectPath);
  const [ownTransactionId, selectTransaction] = useSelection(
    selectedTransactionId,
    "selectedTransactionId",
    onSelectTransaction,
  );
  const [detail] = useSelection(selectedTransaction, "selectedTransaction");
  const transactionId = ownTransactionId ?? detail?.id ?? null;
  const isDrawerOpen = detail !== null;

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
        <TransactionsExplorerSidebar className="w-80" endpoints={endpoints} selected={selected} onSelect={selectPath} />

        {/* Right panel - Transaction list */}
        <div className="flex-1 bg-white rounded-lg shadow overflow-hidden">
          {selected ? (
            <TransactionsList
              transactions={transactions}
              searchSlot={searchSlot}
              filtersSlot={filtersSlot}
              filters={filters}
              onResetFilters={onResetFilters}
              search={search}
              page={page}
              total={total}
              pageCount={pageCount}
              itemsPerPage={itemsPerPage}
              onPageChange={onPageChange}
              favorites={favorites}
              onFavoriteChange={onFavoriteChange}
              isLoading={isLoading}
              columnsFrom={columnsFrom}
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
        {detail && (
          // The drawer title is an h2: the detail's own headings go below it.
          <HeadingLevel level={2}>
            <TransactionDetail transaction={detail} />
          </HeadingLevel>
        )}
      </Drawer>
    </div>
  );
}
