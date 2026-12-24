import {
  TransactionsList,
  TransactionsListFilters,
  type TransactionsListFiltersProps,
  TransactionsListHeader,
  type TransactionsListProps,
} from "@msqd/lydia/Elements/Transactions";
import type { FilterChangeHandler } from "@msqd/lydia/Models/Filters";
import type { TransactionFacets } from "@msqd/lydia/Models/Transactions/facets";
import { useState } from "react";

interface TransactionsListPageBaseProps
  extends Omit<TransactionsListProps, "searchSlot" | "filtersSlot">,
    Pick<TransactionsListFiltersProps, "visibleFacets" | "timePrecision" | "timePresets"> {
  /** True while a drawer shows the selected transaction: the filters sidebar then steps aside. */
  isDrawerOpen?: boolean;
  /**
   * Layout variant. "embedded" hides the title, the search and the filters (for use inside
   * another component).
   *
   * @deprecated Render `TransactionsList` from `@msqd/lydia/Elements/Transactions`, which is the
   * embedded form.
   */
  variant?: "page" | "embedded";

  /** Called when a facet changes. The filters sidebar renders only when this is provided. */
  onFiltersChange?: FilterChangeHandler;
  /**
   * Values each facet can offer, with their counts. Only the consumer knows what exists in the
   * whole result set, so a facet with no entry offers nothing rather than something invented.
   */
  facets?: TransactionFacets;

  /** Called when the search term changes. The search field renders only when this is provided. */
  onSearchChange?: (search: string) => void;
}

/**
 * Sidebar state. `filtersOpen` and `onFiltersOpenChange` go together to control the sidebar, and
 * you persist it yourself if you want it remembered: `filtersOpen` alone would leave the toggle
 * dead, so it does not compile. Leave `filtersOpen` out and the page keeps its own state, closed at
 * first, forgotten on unmount; `onFiltersOpenChange` alone then just reports the changes.
 */
type FiltersOpenProps =
  | { filtersOpen: boolean; onFiltersOpenChange: (open: boolean) => void }
  | { filtersOpen?: undefined; onFiltersOpenChange?: (open: boolean) => void };

export type TransactionsListPageProps = TransactionsListPageBaseProps & FiltersOpenProps;

export function TransactionsListPage({
  isDrawerOpen = false,
  filtersOpen: filtersOpenProp,
  onFiltersOpenChange,
  variant = "page",
  onFiltersChange,
  facets,
  visibleFacets,
  timePrecision,
  timePresets,
  onSearchChange,
  ...list
}: TransactionsListPageProps) {
  const isEmbedded = variant === "embedded";
  const showFilters = !isEmbedded && !isDrawerOpen && Boolean(onFiltersChange);

  const [ownFiltersOpen, setOwnFiltersOpen] = useState(false);
  const filtersOpen = filtersOpenProp ?? ownFiltersOpen;
  const setFiltersOpen = (open: boolean) => {
    if (filtersOpenProp === undefined) setOwnFiltersOpen(open);
    onFiltersOpenChange?.(open);
  };

  return (
    <TransactionsList
      {...list}
      searchSlot={!isEmbedded && <TransactionsListHeader search={list.search} onSearchChange={onSearchChange} />}
      filtersSlot={
        showFilters &&
        onFiltersChange && (
          <TransactionsListFilters
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
            filters={list.filters}
            onFiltersChange={onFiltersChange}
            onResetFilters={list.onResetFilters}
            facets={facets}
            visibleFacets={visibleFacets}
            timePrecision={timePrecision}
            timePresets={timePresets}
          />
        )
      }
    />
  );
}
