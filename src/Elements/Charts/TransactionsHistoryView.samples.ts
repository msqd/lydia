import type { OverviewData } from "@msqd/lydia/Models";

/** One endpoint's history, as the history card takes it. */
type EndpointSample = { name: string; data: OverviewData };

/** Sample data for the history card's stories and tests. Excluded from the build and the published exports. */

/** Deterministic history for one endpoint: its request count, error rate and TPDEX are the only things that vary. */
export const sampleEndpointHealth = (
  name: string,
  { count, errorRate, tpdex }: { count: number; errorRate: number; tpdex: number },
): EndpointSample => {
  const errors = Math.round(count * errorRate);
  return {
    name,
    data: {
      meanDuration: count === 0 ? 0 : 250,
      meanTpdex: tpdex,
      timeRange: "7d",
      count,
      errors: { count: errors, rate: count === 0 ? 0 : errors / count },
      transactions: [{ datetime: "2026-12-01T00:00:00.000Z", count, errors, cached: 0 }],
    },
  };
};

const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);

/** The aggregate of endpoints: what the "Transactions" card reports when it adds up from the cards below it. */
export const sampleAggregate = (endpoints: EndpointSample[]): OverviewData => {
  const all = endpoints.map(({ data }) => data);
  const count = sum(all.map((data) => data.count));
  const errors = sum(all.map((data) => data.errors.count));
  const weightedMean = (pick: (data: OverviewData) => number) =>
    count === 0 ? 0 : sum(all.map((data) => pick(data) * data.count)) / count;

  const byDatetime = new Map<string, OverviewData["transactions"][number]>();
  for (const transaction of all.flatMap((data) => data.transactions)) {
    const known = byDatetime.get(transaction.datetime);
    byDatetime.set(
      transaction.datetime,
      known
        ? {
            datetime: known.datetime,
            count: known.count + transaction.count,
            errors: known.errors + transaction.errors,
            cached: known.cached + transaction.cached,
          }
        : transaction,
    );
  }

  return {
    meanDuration: weightedMean((data) => data.meanDuration),
    meanTpdex: weightedMean((data) => data.meanTpdex),
    timeRange: all[0]?.timeRange ?? "7d",
    count,
    errors: { count: errors, rate: count === 0 ? 0 : errors / count },
    transactions: [...byDatetime.values()],
  };
};

/** One endpoint per health state. The failing one fails fast, so its TPDEX is the best grade. */
export const sampleEndpointsByHealth: EndpointSample[] = [
  sampleEndpointHealth("orders-api", { count: 1000, errorRate: 0, tpdex: 92 }),
  sampleEndpointHealth("billing-api", { count: 1000, errorRate: 0.05, tpdex: 70 }),
  sampleEndpointHealth("legacy-api", { count: 1000, errorRate: 1, tpdex: 100 }),
  sampleEndpointHealth("staging-api", { count: 0, errorRate: 0, tpdex: 0 }),
];
