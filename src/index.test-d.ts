import type { HeadersDisplayProps } from "./Components/Formatter";
import {
  AlertsPage,
  type AlertsPageProps,
  CacheBadge,
  type CacheBadgeProps,
  CacheIndicator,
  type CacheIndicatorProps,
  type CircuitBreakerState,
  CircuitBreakerStatus,
  type CircuitBreakerStatusProps,
  type ClientSideTransactions,
  type ClientSideTransactionsOptions,
  type Conforms,
  calculateTpdexScore,
  canonicalStatusToken,
  countActiveFilters,
  ExplorerPage,
  type ExplorerPageProps,
  type FilterChangeHandler,
  type Filters,
  filterTransactions,
  findHeader,
  getTpdexRating,
  hasActiveFilters,
  NetworkMap,
  type NetworkMapProps,
  OverviewPage,
  type OverviewPageProps,
  parseStatusSelection,
  RequestMethodBadge,
  type RequestMethodBadgeProps,
  ResponseStatusBadge,
  type ResponseStatusBadgeProps,
  readArray,
  SystemPage,
  type SystemPageProps,
  splitRequestTarget,
  TpdexBadge,
  type TpdexBadgeProps,
  type Transaction,
  TransactionFiltersCard,
  type TransactionFiltersCardProps,
  TransactionsDetailPage,
  type TransactionsDetailPageProps,
  TransactionsExplorerSidebar,
  type TransactionsExplorerSidebarProps,
  TransactionsFiltersSidebar,
  type TransactionsFiltersSidebarProps,
  TransactionsListPage,
  type TransactionsListPageProps,
  useClientSideTransactions,
} from "./index";
import type { Conforms as ModelsConforms } from "./Models";
import {
  type ClientSideTransactions as OldClientSideTransactions,
  type ClientSideTransactionsOptions as OldClientSideTransactionsOptions,
  useClientSideTransactions as oldUseClientSideTransactions,
} from "./Pages/Transactions/List";

/**
 * What the root entry promises: every Page and Element comes with its Props, and the Models are
 * reachable from the same import. Checked by the compiler (`pnpm types`).
 */
type Component<P> = (props: P) => unknown;

AlertsPage satisfies Component<AlertsPageProps>;
CacheBadge satisfies Component<CacheBadgeProps>;
CacheIndicator satisfies Component<CacheIndicatorProps>;
CircuitBreakerStatus satisfies Component<CircuitBreakerStatusProps>;
ExplorerPage satisfies Component<ExplorerPageProps>;
NetworkMap satisfies Component<NetworkMapProps>;
OverviewPage satisfies Component<OverviewPageProps>;
RequestMethodBadge satisfies Component<RequestMethodBadgeProps>;
ResponseStatusBadge satisfies Component<ResponseStatusBadgeProps>;
SystemPage satisfies Component<SystemPageProps>;
TpdexBadge satisfies Component<TpdexBadgeProps>;
TransactionFiltersCard satisfies Component<TransactionFiltersCardProps>;
TransactionsDetailPage satisfies Component<TransactionsDetailPageProps>;
TransactionsExplorerSidebar satisfies Component<TransactionsExplorerSidebarProps>;
TransactionsFiltersSidebar satisfies Component<TransactionsFiltersSidebarProps>;
TransactionsListPage satisfies Component<TransactionsListPageProps>;

splitRequestTarget("/a?b=1") satisfies { path: string; query: string };
canonicalStatusToken("2xx") satisfies string;
getTpdexRating(calculateTpdexScore(120)).label satisfies string;
parseStatusSelection(["2xx"]) satisfies ReturnType<typeof parseStatusSelection>;
findHeader([], "accept") satisfies string | undefined;
countActiveFilters(undefined) satisfies number;
hasActiveFilters(undefined, "") satisfies boolean;
readArray(undefined, "status") satisfies string[];
filterTransactions([], {}) satisfies readonly unknown[];

declare const filters: Filters;
declare const change: FilterChangeHandler;
declare const state: CircuitBreakerState;
change("status", filters.status);
state satisfies "open" | "closed" | "half-open";

type ClientSideHook = (transactions: never[], options?: ClientSideTransactionsOptions) => ClientSideTransactions;
useClientSideTransactions satisfies ClientSideHook;

/** The deprecated old path keeps resolving to the same hook and types until a major. */
oldUseClientSideTransactions satisfies typeof useClientSideTransactions;
useClientSideTransactions satisfies typeof oldUseClientSideTransactions;
declare const options: ClientSideTransactionsOptions;
declare const oldOptions: OldClientSideTransactionsOptions;
declare const result: ClientSideTransactions;
declare const oldResult: OldClientSideTransactions;
options satisfies OldClientSideTransactionsOptions;
oldOptions satisfies ClientSideTransactionsOptions;
result satisfies OldClientSideTransactions;
oldResult satisfies ClientSideTransactions;

/** A generated type writes `string | null`: these props take `null`, read as omitted. */
({ score: null, responseTime: null }) satisfies TpdexBadgeProps;
({ headers: [], baseline: null }) satisfies HeadersDisplayProps;

/** A consumer checks its type in one line, from the root or from `Models`. */
declare const checked: Conforms<Transaction, Transaction & { shard: number }>;
checked satisfies ModelsConforms<Transaction, Transaction & { shard: number }>;
