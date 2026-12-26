export interface OverviewTransaction {
  datetime: string;
  count: number;
  errors: number;
  cached: number;
  /** `true` when some of the bucket's traffic was not recorded: the chart marks it as incomplete. */
  partial?: boolean | null;
  /** How many of each kind were dropped from a `partial` bucket, for example `{ transactions: 1240 }`. */
  dropped?: Record<string, number> | null;
}
export interface OverviewTransactionsReport {
  transactions: Array<OverviewTransaction>;
}

export interface OverviewData extends OverviewTransactionsReport {
  errors: {
    count: number;
    rate: number;
  };
  count: number;
  meanDuration: number;
  meanTpdex: number;
  timeRange: string;
}
