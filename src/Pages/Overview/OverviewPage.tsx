import { HistorySection, type HistorySectionProps } from "./Sections/HistorySection";
import { SummarySection, type SummarySectionProps } from "./Sections/SummarySection";

export type { HistoryEndpoint, HistorySectionProps } from "./Sections/HistorySection";
export type {
  ChartDataPoint,
  PerformanceData,
  RateData,
  SummaryLinks,
  SummarySectionProps,
} from "./Sections/SummarySection";

export interface OverviewPageProps {
  /** Summary section: data (performance, transactions and errors rates), links, link component and window label. */
  summary: SummarySectionProps;
  /** History section: selected time range, its change handler, and the data for that range. */
  history: HistorySectionProps;
}

export const OverviewPage = ({ summary, history }: OverviewPageProps) => {
  return (
    <div className="space-y-8">
      <SummarySection {...summary} />
      <HistorySection {...history} />
    </div>
  );
};
