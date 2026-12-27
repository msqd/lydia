import { ButtonGroup } from "@msqd/lydia/Components/Buttons/ButtonGroup";
import { Card } from "@msqd/lydia/Components/Cards";
import { H2 } from "@msqd/lydia/Components/Typography/Titles";
import { TransactionsHistoryFrame } from "@msqd/lydia/Elements/Charts/TransactionsHistoryView";
import type { OverviewData } from "@msqd/lydia/Models";
import { DeferredTransactionsChart } from "./DeferredTransactionsChart";

const buttonProps = [
  { key: "1h", title: "1 hour" },
  { key: "24h", title: "24 hours" },
  { key: "7d", title: "7 days" },
  { key: "1m", title: "1 month" },
];

/** One endpoint's history block. */
export interface HistoryEndpoint {
  name: string;
  data: OverviewData;
}

/** Props for the HistorySection component. */
export interface HistorySectionProps {
  /** Currently selected time range (one of the selector keys, e.g. "7d"). */
  timeRange: string;
  /** Called when the user picks a different time range; the consumer loads and passes new data. */
  onTimeRangeChange: (timeRange: string) => void;
  /** Aggregated transactions history for the selected range. */
  transactions: OverviewData;
  /** Per-endpoint history for the selected range. */
  endpoints: HistoryEndpoint[];
  /**
   * Labels the day and month buckets (`7d`, `1m`, `1y`) in UTC, for data whose days start at midnight UTC;
   * a `datetime` with a time needs `Z` or an offset.
   */
  utcDays?: boolean;
  /**
   * Mounts every chart at once. Without it, a chart mounts by the time it is visible, ahead of that where the
   * browser allows, and stays. Set it for a page that is printed or captured whole: a chart that never mounted prints
   * blank.
   */
  eagerCharts?: boolean;
}

interface HistoryViewProps {
  title: string;
  data: OverviewData;
  utcDays: boolean | undefined;
  eager: boolean;
}

/** A card's view, its chart mounted when near unless `eager`. */
const HistoryView = ({ title, data, utcDays, eager }: HistoryViewProps) => (
  <TransactionsHistoryFrame
    title={title}
    data={data}
    chart={
      <DeferredTransactionsChart data={data.transactions} timeRange={data.timeRange} utcDays={utcDays} eager={eager} />
    }
  />
);

export const HistorySection = ({
  timeRange,
  onTimeRangeChange,
  transactions,
  endpoints,
  utcDays,
  eagerCharts,
}: HistorySectionProps) => {
  const eager = eagerCharts === true;

  return (
    <>
      <div className="flex justify-end my-2">
        <H2 className="grow">History</H2>
        <ButtonGroup label="Time range" buttonProps={buttonProps} current={timeRange} setCurrent={onTimeRangeChange} />
      </div>

      <Card className="mb-4">
        <HistoryView title="Transactions" data={transactions} utcDays={utcDays} eager={eager} />
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {endpoints.map((endpoint) => (
          <Card key={endpoint.name}>
            <HistoryView title={endpoint.name} data={endpoint.data} utcDays={utcDays} eager={eager} />
          </Card>
        ))}
      </div>
    </>
  );
};
