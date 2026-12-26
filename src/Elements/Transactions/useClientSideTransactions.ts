import type { FilterChangeHandler, Filters } from "@msqd/lydia/Models/Filters";
import { type GroupSegmentOptions, isUnder, type Selection } from "@msqd/lydia/Models/Transactions/endpoints";
import { deriveTransactionFacets, type TransactionFacets } from "@msqd/lydia/Models/Transactions/facets";
import { filterTransactions } from "@msqd/lydia/Models/Transactions/filtering";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import { useCallback, useMemo, useState } from "react";

export interface ClientSideTransactionsOptions extends GroupSegmentOptions {
  /**
   * The node of the explorer's tree to list: only the transactions at or below it are kept, as `isUnder`
   * decides with `groupSegment`, and the facets and totals are theirs. Omitted or `null`, all are kept. Naming
   * another node (its `apiName` or `segments`) goes back to page 1.
   */
  selectedPath?: Selection | null;
  itemsPerPage?: number;
  initialFilters?: Filters;
  initialSearch?: string;
}

export interface ClientSideTransactions {
  transactions: Transaction[];
  facets: TransactionFacets;
  filters: Filters;
  onFiltersChange: FilterChangeHandler;
  onResetFilters: () => void;
  search: string;
  onSearchChange: (search: string) => void;
  page: number;
  pageCount: number;
  total: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
}

/**
 * What `useClientSideTransactions` returns beyond the list props. `ExplorerPage` and `AlertsPage` accept
 * these so that the hook's result can be spread onto them, and drop them: they belong to
 * `TransactionsListPage`, not to the list.
 */
export type ClientSideOnlyProps = Partial<
  Pick<ClientSideTransactions, "facets" | "onFiltersChange" | "onSearchChange">
>;

/**
 * Filters, searches and paginates a list of transactions in memory, and returns the whole prop
 * bundle `TransactionsListPage` expects.
 *
 * **This is the fallback, not the recommended path.** A consumer that fetches transactions from a
 * server filters, searches and paginates there, where the whole dataset is; doing it here narrows
 * only the page already fetched, and the totals are the totals of that page. Reach for this when
 * the whole list is already in memory and small: stories, demos, a fixed list in a drawer.
 *
 * Pass a stable `transactions` array, and stable `selectedPath` and `groupSegment` when given. A fresh value
 * on every render defeats the memo and costs a full filter pass each time; hoist an empty default to a
 * module-level constant.
 *
 * The requested page is clamped for display but remembered, so a list whose data shrinks and grows
 * back underneath returns the reader to where they were.
 */
export function useClientSideTransactions(
  transactions: Transaction[],
  {
    itemsPerPage = 20,
    initialFilters = {},
    initialSearch = "",
    selectedPath,
    groupSegment,
  }: ClientSideTransactionsOptions = {},
): ClientSideTransactions {
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [search, setSearch] = useState(initialSearch);
  // The page is one node's: compared by the API and path, which name it, as `selectedPath` may be a new object.
  const node = selectedPath ? JSON.stringify([selectedPath.apiName, selectedPath.segments]) : null;
  const [paging, setPaging] = useState({ node, page: 1 });
  // Reset while rendering, not in an effect: no render returns the previous node's page for the new one.
  if (paging.node !== node) setPaging({ node, page: 1 });
  const page = paging.node === node ? paging.page : 1;
  // The same page keeps the state, so that setting it again does not render again.
  const setPage = useCallback(
    (next: number) =>
      setPaging((previous) => (Object.is(previous.page, next) ? previous : { ...previous, page: next })),
    [],
  );

  const underPath = useMemo(
    () =>
      selectedPath
        ? transactions.filter((transaction) => isUnder(transaction, selectedPath, { groupSegment }))
        : transactions,
    [transactions, selectedPath, groupSegment],
  );

  const matching = useMemo(() => filterTransactions(underPath, { filters, search }), [underPath, filters, search]);

  // From `underPath`, never from `matching`. Deriving the vocabulary from the filtered set
  // would remove every unselected value from the list the moment one is selected, leaving the
  // user unable to deselect it: the control they need is gone.
  const facets = useMemo(() => deriveTransactionFacets(underPath), [underPath]);

  const pageCount = Math.max(1, Math.ceil(matching.length / itemsPerPage));
  // Bounded both ways. Without the lower bound a negative page slices from the end of the list,
  // rendering a window from the middle while reporting a nonsense page number. A page restored
  // from a URL is exactly where a 0, a negative or a NaN comes from.
  const requestedPage = Number.isFinite(page) ? page : 1;
  const currentPage = Math.max(1, Math.min(requestedPage, pageCount));

  const onFiltersChange = useCallback<FilterChangeHandler>(
    (name, value) => {
      setFilters((previous) => ({ ...previous, [name]: value }));
      setPage(1);
    },
    [setPage],
  );

  const onResetFilters = useCallback(() => {
    setFilters({});
    setSearch("");
    setPage(1);
  }, [setPage]);

  const onSearchChange = useCallback(
    (term: string) => {
      setSearch(term);
      setPage(1);
    },
    [setPage],
  );

  return {
    transactions: matching.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage),
    facets,
    filters,
    onFiltersChange,
    onResetFilters,
    search,
    onSearchChange,
    page: currentPage,
    pageCount,
    total: matching.length,
    itemsPerPage,
    onPageChange: setPage,
  };
}
