import { CheckCircleIcon, ExclamationTriangleIcon, MinusCircleIcon, XCircleIcon } from "@heroicons/react/20/solid";
import { Badge, type BadgeColor } from "@msqd/lydia/Components/Badges";
import { H3 } from "@msqd/lydia/Components/Typography/Titles";
import { TpdexBadge } from "@msqd/lydia/Elements/Tpdex/TpdexBadge";
import { type EndpointHealth, effectiveErrorRate, endpointHealth, type OverviewData } from "@msqd/lydia/Models";
import { formatDuration, formatPercent } from "@msqd/lydia/Models/Formatting";
import { healthStatusMap } from "@msqd/lydia/Models/System";
import type { ComponentType, ReactNode } from "react";
import { TransactionsChart } from "./TransactionsChart";

export interface TransactionsHistoryViewProps {
  data: OverviewData;
  title?: string;
  className?: string;
  /**
   * Labels the day and month buckets (`7d`, `1m`, `1y`) in UTC, for data whose days start at midnight UTC;
   * a `datetime` with a time needs `Z` or an offset.
   */
  utcDays?: boolean;
}

// The icon, next to the label, is what tells states apart without colour.
const healthBadges: Record<
  EndpointHealth,
  { color: BadgeColor; label: string; Icon: ComponentType<{ className?: string }> }
> = {
  healthy: { ...healthStatusMap.healthy, Icon: CheckCircleIcon },
  degraded: { ...healthStatusMap.degraded, Icon: ExclamationTriangleIcon },
  unhealthy: { ...healthStatusMap.unhealthy, Icon: XCircleIcon },
  "no-traffic": { color: "default", label: "No traffic", Icon: MinusCircleIcon },
};

/**
 * One decimal, rounded away from the nearest threshold: an unhealthy rate always reads above the
 * unhealthy limit and a healthy one below the degraded limit, so the figure never contradicts the badge.
 */
const formatErrorRate = (rate: number, health: EndpointHealth): string => {
  const tenthsOfAPercent = Number((rate * 1000).toPrecision(12));
  const rounded = health === "unhealthy" ? Math.ceil(tenthsOfAPercent) : Math.floor(tenthsOfAPercent);
  return formatPercent(rounded / 1000);
};

const NOT_AVAILABLE = "n/a";

/** The view around its chart, which `HistorySection` mounts later. The package does not export it. */
export const TransactionsHistoryFrame = ({
  data,
  title,
  className,
  chart,
}: Omit<TransactionsHistoryViewProps, "utcDays"> & { chart: ReactNode }) => {
  const health = endpointHealth(data);
  const hasTraffic = health !== "no-traffic";
  const meanTpdex = Math.trunc(data.meanTpdex);
  const meanDuration = hasTraffic ? formatDuration(data.meanDuration) : NOT_AVAILABLE;
  const errorsRate = hasTraffic ? formatErrorRate(effectiveErrorRate(data), health) : NOT_AVAILABLE;
  const { color, label, Icon } = healthBadges[health];

  return (
    <div className={className}>
      <div className="flex items-start justify-between gap-2">
        <H3 className="min-w-0 break-words">{title}</H3>
        <Badge color={color} className="gap-1 shrink-0">
          <Icon className="size-4" aria-hidden="true" />
          {label}
        </Badge>
      </div>
      <div className="flex flex-col sm:flex-row">
        <div className="flex flex-col sm:max-w-60">
          {hasTraffic && (
            <div className="flex flex-col items-center gap-2 self-center">
              <span
                className="text-xs font-normal text-gray-600"
                title="TPDEX grades how fast the endpoint answers, from A++ (fastest) to G. It does not say whether the answers succeeded."
              >
                Speed (TPDEX)
              </span>
              <TpdexBadge score={meanTpdex} />
              <div className="text-xs font-normal text-center text-gray-600">{data.timeRange} average</div>
            </div>
          )}
          <dl className="mt-6 flex gap-6 self-center text-center">
            {[
              ["Mean duration", meanDuration],
              ["Errors", errorsRate],
            ].map(([name, value]) => (
              <div key={name}>
                <dt className="text-xs text-gray-600">{name}</dt>
                <dd className="text-sm font-bold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="grow h-full min-w-0">{chart}</div>
      </div>
    </div>
  );
};

export const TransactionsHistoryView = ({ utcDays, ...props }: TransactionsHistoryViewProps) => (
  <TransactionsHistoryFrame
    {...props}
    chart={<TransactionsChart data={props.data.transactions} timeRange={props.data.timeRange} utcDays={utcDays} />}
  />
);
