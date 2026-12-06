import { CheckCircleIcon, ExclamationTriangleIcon, MinusCircleIcon, XCircleIcon } from "@heroicons/react/20/solid";
import { Badge, type BadgeColor } from "@msqd/lydia/Components/Badges";
import { TransactionsChart } from "@msqd/lydia/Components/Charts";
import { H3 } from "@msqd/lydia/Components/Typography/Titles";
import { TpdexBadge } from "@msqd/lydia/Elements/Tpdex/TpdexBadge";
import type { OverviewData } from "@msqd/lydia/Models";
import { healthStatusMap } from "@msqd/lydia/Models/System";
import type { ComponentType } from "react";
import { type EndpointHealth, endpointHealth } from "./endpointHealth";

export interface TransactionsHistoryViewProps {
  data: OverviewData;
  title?: string;
  className?: string;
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

export const TransactionsHistoryView = ({ data, title, className }: TransactionsHistoryViewProps) => {
  const meanDurationSeconds = Math.trunc(data.meanDuration) / 1000;
  const meanTpdex = Math.trunc(data.meanTpdex);
  const errorsRate = data.errors.rate.toLocaleString(undefined, { style: "percent", minimumFractionDigits: 1 });
  const health = endpointHealth(data);
  const { color, label, Icon } = healthBadges[health];

  return (
    <div className={className}>
      <div className="flex items-start justify-between gap-2">
        <H3>{title}</H3>
        <Badge color={color} className="gap-1 shrink-0">
          <Icon className="size-4" aria-hidden="true" />
          {label}
        </Badge>
      </div>
      <div className="flex flex-col sm:flex-row">
        <div className="flex flex-col sm:max-w-60">
          {health !== "no-traffic" && (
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
          <div className="grid grid-cols-2 text-xs text-left align-text-bottom items-center self-center ml-10 mt-10">
            <span className="font-bold">Mean duration:</span>
            <span>{meanDurationSeconds} s</span>
            <span className="font-bold">Errors:</span>
            <span>{errorsRate}</span>
          </div>
        </div>
        <div className="grow h-full">
          <TransactionsChart data={data.transactions} timeRange={data.timeRange} />
        </div>
      </div>
    </div>
  );
};
