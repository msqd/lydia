import {
  type DatePrecision,
  type DatePresetKey,
  type DateRange,
  formatLocalDateTime,
  localToday,
  parseLocalDateTime,
  resolveDateRange,
} from "@msqd/lydia/Models/Filters";
import { type ComponentProps, useId } from "react";
import { twMerge } from "tailwind-merge";
import { Button } from "../../Buttons/Button";
import { Input } from "../Input/Input";
import { DATE_PRESET_LABELS, DEFAULT_DATE_PRESETS } from "./presets";

export type { DatePrecision, DatePresetKey, DateRange } from "@msqd/lydia/Models/Filters";

export interface DateRangeSelectorProps extends Omit<ComponentProps<"div">, "onChange"> {
  /**
   * The label for the date range selector
   */
  label?: string;
  /**
   * The current date range
   */
  value?: DateRange;
  /**
   * `"day"` (default) picks whole days, inclusive. `"hour"` picks a date and time, rounded down to the
   * hour, and shows presets.
   */
  precision?: DatePrecision;
  /**
   * The relative presets to offer, in order. Defaults to all of them at hour precision and to none at
   * day precision; an empty list hides them.
   */
  presets?: DatePresetKey[];
  /**
   * Placeholder for the start date input
   */
  startDatePlaceholder?: string;
  /**
   * Placeholder for the end date input
   */
  endDatePlaceholder?: string;
  /**
   * Callback when date range changes
   */
  onChange?: (range: DateRange) => void;
  /**
   * Additional CSS class for the component
   */
  className?: string;
  /**
   * Minimum allowed date (ISO format: YYYY-MM-DD)
   */
  minDate?: string;
  /**
   * Maximum allowed date (ISO format: YYYY-MM-DD)
   */
  maxDate?: string;
  /**
   * Whether to disable past dates
   */
  disablePastDates?: boolean;
  /**
   * Whether to disable future dates
   */
  disableFutureDates?: boolean;
}

/** The input form of a local ISO bound: it starts with its date, or with its date and hour. */
const toInputValue = (precision: DatePrecision, isoBound: string): string =>
  precision === "hour" ? `${isoBound.slice(0, 13)}:00` : isoBound.slice(0, 10);

const floorToHour = (date: Date): string => {
  const onTheHour = new Date(date);
  onTheHour.setMinutes(0, 0, 0);
  return formatLocalDateTime(onTheHour);
};

/** The end is exclusive, so the next hour is the latest end that still lets the current hour be picked whole. */
const nextHour = (date: Date): string => {
  const onTheHour = new Date(date);
  onTheHour.setMinutes(0, 0, 0);
  return formatLocalDateTime(new Date(onTheHour.getTime() + 3_600_000));
};

const floorInputToHour = (value: string): string => {
  const parsed = parseLocalDateTime(value);
  return parsed ? floorToHour(parsed) : "";
};

export function DateRangeSelector({
  label,
  value = { startDate: "", endDate: "" },
  precision = "day",
  presets,
  startDatePlaceholder = precision === "hour" ? "Start date and time" : "Start date",
  endDatePlaceholder = precision === "hour" ? "End date and time" : "End date",
  onChange,
  className,
  minDate,
  maxDate,
  disablePastDates = false,
  disableFutureDates = false,
  ...props
}: DateRangeSelectorProps) {
  const labelId = useId();
  const errorId = useId();
  const presetKeys = presets ?? (precision === "hour" ? DEFAULT_DATE_PRESETS : []);
  const hasPresets = presetKeys.length > 0;
  const isCustom = value.preset === "custom" || (!value.preset && Boolean(value.startDate || value.endDate));
  const showInputs = !hasPresets || isCustom;
  // Derived during render rather than mirrored into state. An effect would leave the first paint
  // showing no error and offering past dates, and would freeze "today" at the moment it last ran.
  const now = new Date();
  const today = localToday(now);
  const effectiveMinDate = disablePastDates && !(minDate && minDate > today) ? today : minDate;
  const effectiveMaxDate = disableFutureDates && !(maxDate && maxDate < today) ? today : maxDate;
  const dayBound = (day: string | undefined, edge: "start" | "end") =>
    day && precision === "hour" ? `${day}T${edge === "start" ? "00" : "23"}:00` : day;
  const minBound = dayBound(effectiveMinDate, "start");
  const capsAtNow = disableFutureDates && effectiveMaxDate === today;
  const cappedAtNow = capsAtNow && precision === "hour";
  const maxBound = cappedAtNow ? floorToHour(now) : dayBound(effectiveMaxDate, "end");
  const endMaxBound = cappedAtNow ? nextHour(now) : maxBound;

  const hasBothDates = Boolean(value.startDate?.trim() && value.endDate?.trim());
  // The inputs hold local wall-clock strings, which repeat at a DST fall-back: equal strings can still
  // be a range of real instants, so a range that resolves is never an error.
  const { startDate, endDate, from, to } = value;
  const error =
    !(showInputs && hasBothDates) || resolveDateRange({ startDate, endDate, from, to }).to
      ? null
      : value.startDate > value.endDate
        ? "Start date cannot be after end date"
        : precision === "hour" && value.startDate === value.endDate
          ? "End date and time must be after the start"
          : null;

  const emitCustom = (startDate: string, endDate: string) => {
    onChange?.({ startDate, endDate, preset: "custom", ...resolveDateRange({ startDate, endDate }) });
  };

  const handleBoundChange = (field: "startDate" | "endDate", typed: string) => {
    if (precision === "day" && !hasPresets) {
      onChange?.({ ...value, [field]: typed });
      return;
    }

    const bound = precision === "hour" ? floorInputToHour(typed) : typed;
    emitCustom(field === "startDate" ? bound : value.startDate, field === "endDate" ? bound : value.endDate);
  };

  const selectPreset = (key: DatePresetKey) => {
    const { from = "", to = "" } = resolveDateRange({ preset: key }, new Date());
    onChange?.({
      startDate: toInputValue(precision, from),
      endDate: toInputValue(precision, to),
      preset: key,
      from,
      to,
    });
  };

  const inputType = precision === "hour" ? "datetime-local" : "date";
  const inputStep = precision === "hour" ? { step: 3600 } : {};

  return (
    <div role="group" aria-labelledby={label ? labelId : undefined} className={twMerge("w-full", className)} {...props}>
      {(label || error) && (
        <div className="flex justify-between items-center mb-1">
          {label && (
            <span id={labelId} className="block text-sm font-medium leading-6 text-gray-900">
              {label}
            </span>
          )}
          {error && (
            <span id={errorId} className="text-xs text-danger-600">
              {error}
            </span>
          )}
        </div>
      )}
      {hasPresets && (
        <div className={twMerge("flex flex-wrap gap-2", showInputs && "mb-2")}>
          {presetKeys.map((key) => (
            <Button
              key={key}
              size="sm"
              variant={value.preset === key ? "primary" : "secondary"}
              aria-pressed={value.preset === key}
              onClick={() => selectPreset(key)}
            >
              {DATE_PRESET_LABELS[key]}
            </Button>
          ))}
          <Button
            size="sm"
            variant={isCustom ? "primary" : "secondary"}
            aria-pressed={isCustom}
            onClick={() => onChange?.({ ...value, preset: "custom" })}
          >
            Custom
          </Button>
        </div>
      )}
      {showInputs && (
        <div className={precision === "hour" ? "grid grid-cols-1 sm:grid-cols-2 gap-2" : "grid grid-cols-2 gap-2"}>
          <Input
            type={inputType}
            {...inputStep}
            value={value.startDate}
            onChange={(e) => handleBoundChange("startDate", e.target.value)}
            placeholder={startDatePlaceholder}
            aria-label={startDatePlaceholder}
            variant={error ? "error" : "default"}
            aria-describedby={error ? errorId : undefined}
            {...(minBound ? { min: minBound } : {})}
            {...(value.endDate?.trim() ? { max: value.endDate } : maxBound ? { max: maxBound } : {})}
          />
          <Input
            type={inputType}
            {...inputStep}
            value={value.endDate}
            onChange={(e) => handleBoundChange("endDate", e.target.value)}
            placeholder={endDatePlaceholder}
            aria-label={endDatePlaceholder}
            variant={error ? "error" : "default"}
            aria-describedby={error ? errorId : undefined}
            {...(value.startDate?.trim() ? { min: value.startDate } : minBound ? { min: minBound } : {})}
            {...(endMaxBound ? { max: endMaxBound } : {})}
          />
        </div>
      )}
    </div>
  );
}
