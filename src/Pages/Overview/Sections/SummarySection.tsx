import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";
import { Card } from "@msqd/lydia/Components/Cards";
import { SummaryRateChart } from "@msqd/lydia/Components/Charts";
import { DefaultLink, type LinkComponentType } from "@msqd/lydia/Components/Navigation";
import { H2, H3 } from "@msqd/lydia/Components/Typography/Titles";
import { SummaryPerformancesChart } from "@msqd/lydia/Elements/Charts";
import { TpdexBadge } from "@msqd/lydia/Elements/Tpdex/TpdexBadge";
import { type ComponentProps, useSyncExternalStore } from "react";
import { twMerge } from "tailwind-merge";

/** Data point for time-series charts. */
export interface ChartDataPoint {
  datetime: string;
  value: number;
}

/** Performance (TPDEX) summary data. */
export interface PerformanceData {
  /** Mean TPDEX score (0-100). */
  mean: number;
  /** Hourly data points for the chart. */
  data: ChartDataPoint[];
}

/** Rate-based metric data (transactions or errors). */
export interface RateData {
  /** Rate value (count per period). */
  rate: number;
  /** Period label (e.g., "h" for hourly). */
  period: string;
  /** Hourly data points for the chart. */
  data: ChartDataPoint[];
}

/** Props for the SummarySection component. */
export interface SummarySectionProps {
  /** Performance/TPDEX data. */
  performance: PerformanceData;
  /** Transaction rate data. */
  transactions: RateData;
  /** Error rate data. */
  errors: RateData;
  /** Target of each pane's "details" link. A pane without a target renders no link. */
  links?: SummaryLinks;
  /** Component rendering the links, to go through the consumer's router. Defaults to a plain `<a>`. */
  linkComponent?: LinkComponentType;
  /** Period the data covers (e.g. "24h"), shown in the pane titles and the average labels. Shown nowhere when absent. */
  windowLabel?: string;
}

/** Targets of the "details" links of the summary panes. */
export interface SummaryLinks {
  performance?: string;
  transactions?: string;
  errors?: string;
}

interface PaneLinkProps {
  to?: string;
  linkComponent: LinkComponentType;
}

interface WindowProps {
  windowLabel?: string;
}

// Tailwind's `max-md`, which lays the cards out: the charts take their size from their options, out of CSS's reach.
const compactQuery = () => window.matchMedia?.("(width < 48rem)");

const subscribeCompact = (onChange: () => void) => {
  const query = compactQuery();
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
};

const useCompact = () =>
  useSyncExternalStore(
    subscribeCompact,
    () => compactQuery()?.matches ?? false,
    () => false,
  );

const withWindow = (title: string, windowLabel?: string) => (windowLabel ? `${title} (${windowLabel})` : title);

function AverageLabel({ windowLabel, className }: WindowProps & { className: string }) {
  return windowLabel ? <div className={className}>{windowLabel} average</div> : null;
}

interface PaneProps extends ComponentProps<"div"> {
  className?: string;
}

const Pane = Object.assign(
  ({ className, children, ...props }: PaneProps) => {
    return (
      // Under `md`, a grid: the title over both columns, then the figure left of its chart.
      <Card
        className={twMerge("overflow-hidden relative h-60 max-md:h-40", className)}
        contentClassName="max-md:relative max-md:grid max-md:h-full max-md:grid-cols-[minmax(--spacing(26.5),max-content)_minmax(0,1fr)] max-md:grid-rows-[auto_1fr]"
        {...props}
      >
        {children}
      </Card>
    );
  },
  {
    Title: ({ children }: { children: React.ReactNode }) => (
      <div className="flex items-start relative z-10 max-md:col-span-2 max-md:[&>h3]:pb-0">{children}</div>
    ),
    Link: ({ to, linkComponent: Link, children }: PaneLinkProps & { children: React.ReactNode }) =>
      to === undefined ? null : (
        <Link
          href={to}
          className="leading-7 text-gray-400 mx-1 font-medium text-xs px-2 whitespace-nowrap z-10 flex items-center gap-1"
        >
          <ArrowTopRightOnSquareIcon className="h-3 w-3" />
          {children}
        </Link>
      ),
    Badge: ({ children }: { children: React.ReactNode }) => (
      <div className="inline-flex flex-col self-center relative z-10 items-start max-md:mt-4 max-md:self-start">
        {children}
      </div>
    ),
    AbsoluteChart: ({ children }: { children: React.ReactNode }) => (
      <div className="absolute w-full h-full left-0 top-0 max-md:col-start-2">{children}</div>
    ),
  },
);

function RateBadge({
  rate,
  period,
  windowLabel,
  className,
}: WindowProps & { rate: number; period: string; className?: string }) {
  return (
    <Pane.Badge>
      <div className={twMerge("bg-white ring-1 text-lg px-4 py-2 rounded", className)}>
        {rate} <span className="font-light">/{period}</span>
        <AverageLabel windowLabel={windowLabel} className="text-xs font-normal text-gray-500 text-right" />
      </div>
    </Pane.Badge>
  );
}

function SummaryPerformancesPane({
  data,
  to,
  linkComponent,
  windowLabel,
}: PaneLinkProps & WindowProps & { data: PerformanceData }) {
  const compact = useCompact();

  return (
    <Pane>
      <Pane.Title>
        <H3>{withWindow("Performances", windowLabel)}</H3>
        <Pane.Link to={to} linkComponent={linkComponent}>
          details
        </Pane.Link>
      </Pane.Title>

      <Pane.Badge>
        <div className="flex flex-col items-center gap-1 max-md:pt-1">
          <TpdexBadge score={data.mean} className="ring-1 ring-white" />
          <AverageLabel windowLabel={windowLabel} className="text-xs font-normal text-right" />
        </div>
      </Pane.Badge>

      <Pane.AbsoluteChart>
        <SummaryPerformancesChart data={data.data} compact={compact} />
      </Pane.AbsoluteChart>
    </Pane>
  );
}

function SummaryTransactionsPane({
  data,
  to,
  linkComponent,
  windowLabel,
}: PaneLinkProps & WindowProps & { data: RateData }) {
  const compact = useCompact();

  return (
    <Pane>
      <Pane.Title>
        <H3>{withWindow("Transactions", windowLabel)}</H3>
        <Pane.Link to={to} linkComponent={linkComponent}>
          details
        </Pane.Link>
      </Pane.Title>

      <RateBadge className="ring-info-200" rate={data.rate} period={data.period} windowLabel={windowLabel} />

      <Pane.AbsoluteChart>
        <SummaryRateChart data={data.data} color="--color-chart-transactions" compact={compact} />
      </Pane.AbsoluteChart>
    </Pane>
  );
}

function SummaryErrorsPane({ data, to, linkComponent, windowLabel }: PaneLinkProps & WindowProps & { data: RateData }) {
  const compact = useCompact();

  return (
    <Pane>
      <Pane.Title>
        <H3>{withWindow("Errors", windowLabel)}</H3>
        <Pane.Link to={to} linkComponent={linkComponent}>
          details
        </Pane.Link>
      </Pane.Title>

      <RateBadge className="ring-danger-200" rate={data.rate} period={data.period} windowLabel={windowLabel} />
      <Pane.AbsoluteChart>
        <SummaryRateChart data={data.data} color="--color-danger-200" compact={compact} />
      </Pane.AbsoluteChart>
    </Pane>
  );
}

export const SummarySection = ({
  performance,
  transactions,
  errors,
  links = {},
  linkComponent = DefaultLink,
  windowLabel,
}: SummarySectionProps) => {
  return (
    <>
      <div className="flex justify-end my-2">
        <H2 className="grow">Summary</H2>
      </div>
      <div className="grid grid-cols-3 gap-4 mb-8 max-md:grid-cols-1">
        <SummaryPerformancesPane
          data={performance}
          to={links.performance}
          linkComponent={linkComponent}
          windowLabel={windowLabel}
        />
        <SummaryTransactionsPane
          data={transactions}
          to={links.transactions}
          linkComponent={linkComponent}
          windowLabel={windowLabel}
        />
        <SummaryErrorsPane data={errors} to={links.errors} linkComponent={linkComponent} windowLabel={windowLabel} />
      </div>
    </>
  );
};
