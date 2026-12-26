import { Badge } from "@msqd/lydia/Components/Badges";
import { Select, type SelectOption } from "@msqd/lydia/Components/Inputs/Select";
import { formatPercent } from "@msqd/lydia/Models/Formatting";
import { type CircuitBreakerState, circuitBreakerStatusMap, type StatusTone } from "@msqd/lydia/Models/System";
import { isFailureRate, lookupStatus } from "./lookupStatus";

export interface CircuitBreakerStatusProps {
  circuitBreaker: {
    status: CircuitBreakerState;
    /** In percent. Anything but a finite number: no rate, and the compact mode names the state in its place. */
    failureRate?: number | null;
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

function CompactSummary({ circuitBreaker }: Pick<CircuitBreakerStatusProps, "circuitBreaker">) {
  const { config, text } = lookupStatus(circuitBreakerStatusMap, circuitBreaker.status);
  const { failureRate } = circuitBreaker;
  return (
    <span className="flex items-center space-x-1">
      <Badge color={config?.color ?? "default"} className="text-xs px-1 py-0">
        {config ? config.icon : <span aria-hidden="true">?</span>}
      </Badge>
      {config && isFailureRate(failureRate) ? (
        <span className="text-xs font-normal text-gray-600">{formatPercent(failureRate / 100)}</span>
      ) : config ? (
        // A name is never cut nor wrapped: with the longest, "Half-Open", the picker grows past the room the map gives it.
        <span className="whitespace-nowrap text-xs font-normal text-gray-600">{config.label}</span>
      ) : (
        // The state's text in place of the rate, cut to the room the map gives a picker: "Unknown" just fits.
        <span className="max-w-13 truncate text-xs font-normal text-gray-600" title={text}>
          {text}
        </span>
      )}
    </span>
  );
}

export function CircuitBreakerStatus({
  circuitBreaker,
  compact = false,
  editable = false,
  onChange,
}: CircuitBreakerStatusProps) {
  const { config, text } = lookupStatus(circuitBreakerStatusMap, circuitBreaker.status);
  const unknownBadge = (
    <Badge color="default" className="min-w-0 max-w-48 gap-1" title={text}>
      <span aria-hidden="true">?</span>
      <span className="truncate">{text}</span>
    </Badge>
  );
  // An unknown state is none of the options: the trigger shows it in place of the placeholder.
  const renderFullValue = config ? undefined : () => unknownBadge;
  const picker = (
    <Select
      label=""
      aria-label="Circuit breaker state"
      options={stateOptions}
      value={circuitBreaker.status}
      onChange={(status) => onChange?.(status as CircuitBreakerState)}
      className={compact ? "w-fit" : "w-40"}
      triggerClassName={compact ? "w-auto gap-1 px-1.5 py-0.5 text-xs" : undefined}
      renderValue={compact ? () => <CompactSummary circuitBreaker={circuitBreaker} /> : renderFullValue}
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
        ) : config ? (
          <Badge color={config.color}>
            {config.icon} {config.label}
          </Badge>
        ) : (
          unknownBadge
        )}
      </div>

      <div className="text-xs text-gray-500">
        {config && <div>{config.description}</div>}
        {isFailureRate(circuitBreaker.failureRate) && (
          <div>Failure rate: {formatPercent(circuitBreaker.failureRate / 100)}</div>
        )}
      </div>
    </div>
  );
}
