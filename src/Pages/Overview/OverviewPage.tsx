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
  /**
   * Mounts every chart at once. Without it, a history chart mounts by the time it is visible, ahead of that where the
   * browser allows, and stays. Set it for a page that is printed or captured whole: a chart that never mounted prints
   * blank.
   */
  eagerCharts?: boolean;
}

export const OverviewPage = ({ summary, history, eagerCharts }: OverviewPageProps) => {
  return (
    <div className="space-y-8">
      <SummarySection {...summary} />
      <HistorySection {...history} eagerCharts={eagerCharts === true || history.eagerCharts === true} />
    </div>
  );
};
