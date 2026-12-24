import { Badge } from "@msqd/lydia/Components/Badges";
import { Select, type SelectOption } from "@msqd/lydia/Components/Inputs/Select";
import { formatPercent } from "@msqd/lydia/Models/Formatting";
import {
  type CircuitBreakerState,
  type CircuitBreakerStatusConfig,
  circuitBreakerStatusMap,
  isCircuitBreakerStatus,
  type StatusTone,
} from "@msqd/lydia/Models/System";

export interface CircuitBreakerStatusProps {
  circuitBreaker: {
    status: CircuitBreakerState;
    failureRate: number;
  };
  compact?: boolean;
  editable?: boolean;
  onChange?: (status: CircuitBreakerState) => void;
}

const iconColours: Record<StatusTone, string> = {
  success: "text-success-600",
  warning: "text-warning-600",
  danger: "text-danger-600",
  default: "text-gray-500",
};

const stateOptions: SelectOption[] = Object.entries(circuitBreakerStatusMap).map(
  ([status, { color, icon, label }]) => ({
    value: status,
    label,
    icon: <span className={iconColours[color]}>{icon}</span>,
  }),
);

const unknownState: CircuitBreakerStatusConfig = {
  color: "default",
  icon: "?",
  label: "Unknown",
  description: "State not reported",
};

/** How a state is shown. The data is the consumer's: a state that is not one of the three reads as unknown. */
export const circuitBreakerConfig = (status: CircuitBreakerState) =>
  isCircuitBreakerStatus(status) ? circuitBreakerStatusMap[status] : unknownState;

function CompactSummary({ circuitBreaker }: Pick<CircuitBreakerStatusProps, "circuitBreaker">) {
  const config = circuitBreakerConfig(circuitBreaker.status);
  return (
    <span className="flex items-center space-x-1">
      <Badge color={config.color} className="text-xs px-1 py-0">
        {config.icon}
      </Badge>
      <span className="text-xs font-normal text-gray-600">{formatPercent(circuitBreaker.failureRate / 100)}</span>
    </span>
  );
}

export function CircuitBreakerStatus({
  circuitBreaker,
  compact = false,
  editable = false,
  onChange,
}: CircuitBreakerStatusProps) {
  const config = circuitBreakerConfig(circuitBreaker.status);
  const picker = (
    <Select
      label=""
      aria-label="Circuit breaker state"
      options={stateOptions}
      value={circuitBreaker.status}
      onChange={(status) => onChange?.(status as CircuitBreakerState)}
      className={compact ? "w-fit" : "w-40"}
      triggerClassName={compact ? "w-auto gap-1 px-1.5 py-0.5 text-xs" : undefined}
      renderValue={compact ? () => <CompactSummary circuitBreaker={circuitBreaker} /> : undefined}
    />
  );

  // Compact mode (used on edges)
  if (compact) {
    return editable ? picker : <CompactSummary circuitBreaker={circuitBreaker} />;
  }

  // Full mode
  return (
    <div className="space-y-1">
      <div className="flex items-center space-x-2">
        <span className="text-sm font-medium text-gray-700">Circuit Breaker</span>
        {editable ? (
          picker
        ) : (
          <Badge color={config.color}>
            {config.icon} {config.label}
          </Badge>
        )}
      </div>

      <div className="text-xs text-gray-500">
        <div>{config.description}</div>
        <div>Failure rate: {formatPercent(circuitBreaker.failureRate / 100)}</div>
      </div>
    </div>
  );
}
