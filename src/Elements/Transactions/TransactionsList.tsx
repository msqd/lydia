import { StarIcon } from "@heroicons/react/24/outline";
import { Paginator, type TypedColumn } from "@msqd/lydia/Components/DataTable";
import { LayoutDataTable } from "@msqd/lydia/Components/DataTable/DataTable";
import { ResponseStatusBadge } from "@msqd/lydia/Elements/Http";
import { type Filters, hasActiveFilters } from "@msqd/lydia/Models/Filters";
import { formatDateTime } from "@msqd/lydia/Models/Formatting";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import { formatDistanceToNow } from "date-fns";
import { type ComponentProps, type ReactNode, useState } from "react";
import { twMerge } from "tailwind-merge";
import { columnsLayout, type TransactionsListColumnsFrom } from "./columnsFrom";
import { DurationDisplay } from "./DurationDisplay";
import { RequestSummary } from "./RequestSummary";

/** The props that describe the list's data and its controls, as a page passes them through to the list. */
export type TransactionsListDataProps = Pick<
  TransactionsListProps,
  | "searchSlot"
  | "filtersSlot"
  | "filters"
  | "onResetFilters"
  | "search"
  | "page"
  | "total"
  | "pageCount"
  | "itemsPerPage"
  | "onPageChange"
  | "favorites"
  | "onFavoriteChange"
  | "isLoading"
  | "columnsFrom"
>;

export interface TransactionsListProps extends ComponentProps<"div"> {
  className?: string;
  onRowClick?: (id: string) => void;
  /** Called when the user chooses a row. */
  onTransactionSelect?: (transaction: Transaction) => void;
  /**
   * Id of the highlighted row, `null` for none. The list then holds no selection of its own and
   * never clears one: whoever shows the selected transaction (a drawer, say) clears it when it
   * closes. Leave it out and the list keeps its own, which nothing but another row click changes.
   */
  selectedId?: string | null;
  /**
   * The transactions to render, exactly as given. This list does not filter, search or paginate
   * them: the consumer does, wherever the whole dataset lives.
   */
  transactions: Transaction[];

  /**
   * Rendered above the list: the place for a heading and a search field. The list renders the
   * search term it is given in its empty state, never a field.
   */
  searchSlot?: ReactNode;
  /** Rendered beside the list, before it: the place for a filters sidebar and its toggle. */
  filtersSlot?: ReactNode;

  /** Current facet selections. Reported by the empty state, never applied here. */
  filters?: Filters;
  /**
   * Called when the user asks to start over. Expected to clear the facets **and** the search
   * term, since the control that triggers it is labelled as resetting everything.
   */
  onResetFilters?: () => void;

  /** Current search term. Reported by the empty state, never applied here. */
  search?: string;

  /** Current page, 1-based. */
  page?: number;
  /** Total matching transactions. Only the consumer knows this; a page of results cannot infer it. */
  total?: number;
  /** Number of pages. Derived from `total` and `itemsPerPage` when omitted. */
  pageCount?: number;
  /** Page size, used for the pagination summary. This list never slices the transactions itself. */
  itemsPerPage?: number;
  /** Called when the user asks for another page. */
  onPageChange?: (page: number) => void;

  /**
   * Ids of the favourite transactions. Favourites are per-user state only the consumer holds; the
   * list shows them and never keeps any.
   */
  favorites?: ReadonlySet<string>;
  /** Called when the user toggles a star. The star column renders only when this is provided. */
  onFavoriteChange?: (id: string, favorite: boolean) => void;

  /** True while the consumer is fetching, so an empty list reads as "not yet" rather than "none". */
  isLoading?: boolean;

  /**
   * The width from which each column shows: `{ date: 640 }` leaves the date out of a list narrower than 640 px. Given
   * it, even `{}`, a list narrower than 1024 px also stacks each row on three lines (method and API name; the path, on
   * two lines at most; status, duration and date), a fourth when a shown date does not fit, and no longer draws the
   * column titles. Widths are those of the list itself, beside its filters, not the window's, so the list needs a width
   * from its parent: it takes none from its content. Left out or `null`, the list is the same table at every width.
   */
  columnsFrom?: TransactionsListColumnsFrom | null;
}

const formatDate = (timestamp: string) => {
  const date = new Date(timestamp);
  const now = new Date();
  const diffInHours = Math.abs(now.getTime() - date.getTime()) / (1000 * 60 * 60);

  if (diffInHours < 1) {
    return formatDistanceToNow(date, { addSuffix: true });
  } else {
    return formatDateTime(date);
  }
};

// Star/favorite component
/**
 * A toggle button, named by the transaction it marks. It was an `svg` with a
 * click handler, which a keyboard could not reach and a screen reader did not
 * announce. Its keys stop at the button, since the row's own Enter and Space
 * choose the row.
 */
const FavoriteAction = ({
  transaction,
  isFavorite,
  onChange,
}: {
  transaction: Transaction;
  isFavorite: boolean;
  onChange: (id: string, favorite: boolean) => void;
}) => {
  return (
    <button
      type="button"
      aria-pressed={isFavorite}
      aria-label={`Favourite ${transaction.httpRequestMethod} ${transaction.url}`}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onChange(transaction.id, !isFavorite);
      }}
      onKeyDown={(event) => event.stopPropagation()}
      className="rounded cursor-pointer focus-visible:outline-2 focus-visible:outline-primary-600"
    >
      {/* gray-500 rather than gray-300: the outline is the control's only
          visible edge, and gray-300 is 1.47:1 on white, gray-500 4.84:1 (WCAG 1.4.11). */}
      <StarIcon
        className={isFavorite ? "h-5 w-5 fill-current text-yellow-500" : "h-5 w-5 text-gray-500 hover:text-yellow-500"}
        aria-hidden="true"
      />
    </button>
  );
};

// DataTable configuration
const columns = ["request", "response", "duration", "date"];
const favoriteColumn = (
  favorites: ReadonlySet<string>,
  onChange: (id: string, favorite: boolean) => void,
): TypedColumn<Transaction, Transaction> => ({
  label: "Favourite",
  labelHidden: true,
  get: (transaction: Transaction) => transaction,
  format: (transaction: Transaction) => (
    <FavoriteAction transaction={transaction} isFavorite={favorites.has(transaction.id)} onChange={onChange} />
  ),
  headerClassName: "w-1",
  className: "w-8",
});
const types = {
  request: {
    label: "Request",
    get: (transaction: Transaction) => transaction,
    format: (transaction: Transaction) => <RequestSummary transaction={transaction} />,
    className: "truncate max-w-0 w-full",
  } satisfies TypedColumn<Transaction, Transaction>,
  response: {
    label: "Response",
    get: (transaction: Transaction) => transaction,
    format: (transaction: Transaction) => (
      <span className="font-normal">
        <ResponseStatusBadge statusCode={transaction.httpResponseStatusCode} />
      </span>
    ),
  } satisfies TypedColumn<Transaction, Transaction>,
  duration: {
    label: "Duration",
    get: (transaction: Transaction) => transaction,
    format: (transaction: Transaction) => <DurationDisplay transaction={transaction} />,
  } satisfies TypedColumn<Transaction, Transaction>,
  date: {
    label: "Date",
    get: (transaction: Transaction) => transaction,
    format: (transaction: Transaction) => (
      <div title={formatDateTime(transaction.timestamp)}>{formatDate(transaction.timestamp)}</div>
    ),
  } satisfies TypedColumn<Transaction, Transaction>,
};

/** The request column of a list that can stack: its path then has lines of its own. */
const stackedRequest: TypedColumn<Transaction, Transaction> = {
  ...types.request,
  format: (transaction: Transaction) => <RequestSummary transaction={transaction} stackable />,
};

/**
 * Landmark names must be unique in a document, and two lists can share one: the list's own name
 * leads. A named list reads "Errors, pagination above the list"; an unnamed one keeps "Pagination,
 * above the list". With `aria-labelledby` only, the Paginator prefixes the referenced text itself.
 */
const paginatorLabel = (where: string, ariaLabel?: string, ariaLabelledby?: string) => {
  if (ariaLabel) return `${ariaLabel}, pagination ${where} the list`;
  if (ariaLabelledby) return `pagination ${where} the list`;
  return `Pagination, ${where} the list`;
};

const EMPTY_FAVORITES: ReadonlySet<string> = new Set();

/**
 * The transactions table with its pagination above and below, selection, favourites and an empty
 * state. Pages put their heading, search field and filters sidebar around it through the two slots.
 */
export function TransactionsList({
  className,
  onRowClick,
  onTransactionSelect,
  selectedId,
  itemsPerPage = 20,
  transactions,
  searchSlot,
  filtersSlot,
  filters,
  onResetFilters,
  search = "",
  page = 1,
  total,
  pageCount,
  onPageChange,
  isLoading = false,
  favorites = EMPTY_FAVORITES,
  onFavoriteChange,
  columnsFrom,
  ...props
}: TransactionsListProps) {
  const layout = columnsLayout(columnsFrom, onFavoriteChange !== undefined);
  const [ownSelectedId, setOwnSelectedId] = useState<string | null>(null);
  const currentSelectedId = selectedId === undefined ? ownSelectedId : selectedId;
  const selectedTransaction = transactions.find((transaction) => transaction.id === currentSelectedId);

  const totalTransactions = total ?? transactions.length;
  const pages = pageCount ?? Math.max(1, Math.ceil(totalTransactions / itemsPerPage));
  const isNarrowed = hasActiveFilters(filters, search);

  const emptyMessage = isNarrowed ? "No transactions match these filters." : "No transactions yet.";

  const emptyState = isNarrowed ? (
    <>
      <p>{emptyMessage}</p>
      {onResetFilters && (
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-2 text-sm text-primary-600 hover:text-primary-500 cursor-pointer"
        >
          Reset filters
        </button>
      )}
    </>
  ) : (
    emptyMessage
  );

  const paginator = (where: string) => (
    <Paginator
      current={page}
      pages={pages}
      perPage={itemsPerPage}
      total={totalTransactions}
      setPage={onPageChange}
      label={paginatorLabel(where, props["aria-label"], props["aria-labelledby"])}
      labelledBy={props["aria-label"] ? undefined : props["aria-labelledby"]}
    />
  );

  return (
    <div className={twMerge("space-y-6", className)} {...props}>
      {searchSlot}

      {/* Filters and content layout */}
      <div className="flex gap-6">
        {filtersSlot}

        {/* Main area */}
        <div className="flex-1 min-w-0">
          {/* Transactions table with pagination above and below */}
          <div className={twMerge("rounded-none border-0 overflow-hidden bg-white", layout?.container)}>
            <div className="border-b border-gray-200">{paginator("above")}</div>

            <div className="overflow-x-auto">
              <LayoutDataTable<Transaction>
                layout={layout}
                types={{
                  ...(onFavoriteChange && { flags: favoriteColumn(favorites, onFavoriteChange) }),
                  ...types,
                  ...(layout && { request: stackedRequest }),
                }}
                columns={onFavoriteChange ? ["flags", ...columns] : columns}
                rows={transactions}
                onRowClick={(row) => {
                  setOwnSelectedId(row.id);
                  onTransactionSelect?.(row);
                  onRowClick?.(row.id);
                }}
                selected={selectedTransaction}
                rowKey="id"
                isLoading={isLoading}
                emptyState={emptyState}
                emptyAnnouncement={emptyMessage}
              />
            </div>

            <div className="border-t border-gray-200">{paginator("below")}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
