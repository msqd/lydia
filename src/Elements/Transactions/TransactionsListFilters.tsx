import { ChevronDoubleLeftIcon, ChevronDoubleRightIcon } from "@heroicons/react/16/solid";
import type { FilterChangeHandler, Filters } from "@msqd/lydia/Models/Filters";
import type { TransactionFacets } from "@msqd/lydia/Models/Transactions/facets";
import type { TransactionFiltersCardProps } from "./TransactionFiltersCard";
import { TransactionsFiltersSidebar } from "./TransactionsFiltersSidebar";

export interface TransactionsListFiltersProps
  extends Pick<TransactionFiltersCardProps, "visibleFacets" | "timePrecision" | "timePresets"> {
  /** Whether the sidebar is open. The consumer holds it: a closed one shows only a "filters" toggle. */
  open: boolean;
  /** Called with the state the toggle asks for. */
  onOpenChange: (open: boolean) => void;
  /** Current facet selections. */
  filters?: Filters;
  /** Called when a facet changes. */
  onFiltersChange: FilterChangeHandler;
  /** Called when the user asks to start over. */
  onResetFilters?: () => void;
  /** Values each facet can offer, with their counts. */
  facets?: TransactionFacets;
}

/** The filters sidebar of a transactions list and its toggle. Goes in `filtersSlot`. */
export function TransactionsListFilters({
  open,
  onOpenChange,
  filters,
  onFiltersChange,
  onResetFilters,
  facets,
  visibleFacets,
  timePrecision,
  timePresets,
}: TransactionsListFiltersProps) {
  if (!open) {
    return (
      <div className="flex-shrink-0">
        <button
          onClick={() => onOpenChange(true)}
          className="text-gray-500 mx-1 font-normal text-xs hover:text-gray-600 transition-colors flex flex-col items-center cursor-pointer"
          aria-label="Show filters sidebar"
          type="button"
        >
          <ChevronDoubleRightIcon className="h-3 w-3" />
          <div className="w-4">
            <div className="rotate-90 whitespace-nowrap">filters</div>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div className="w-64 flex-shrink-0">
      <div className="text-right mb-4">
        <button
          onClick={() => onOpenChange(false)}
          className="text-gray-500 mx-1 font-normal text-xs hover:text-gray-600 transition-colors cursor-pointer"
          aria-label="Hide filters sidebar"
          type="button"
        >
          <ChevronDoubleLeftIcon className="h-3 w-3 inline-block mr-1" />
          hide
        </button>
      </div>
      <TransactionsFiltersSidebar
        filters={filters ?? {}}
        onFiltersChange={onFiltersChange}
        onResetFilters={onResetFilters ?? (() => undefined)}
        facets={facets}
        visibleFacets={visibleFacets}
        timePrecision={timePrecision}
        timePresets={timePresets}
      />
    </div>
  );
}
