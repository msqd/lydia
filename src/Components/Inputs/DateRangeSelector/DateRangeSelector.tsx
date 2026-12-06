import {
  formatLocalDateTime,
  formatLocalISO,
  localToday,
  parseLocalDateTime,
  parseLocalDay,
} from "@msqd/lydia/Models/Filters";
import { type ComponentProps, useId } from "react";
import { twMerge } from "tailwind-merge";
import { Button } from "../../Buttons/Button";
import { Input } from "../Input/Input";
import { DATE_PRESET_LABELS, DEFAULT_DATE_PRESETS, type DatePresetKey, presetBounds } from "./presets";

export type { DatePresetKey } from "./presets";

export type DatePrecision = "day" | "hour";

export interface DateRange {
  /**
   * The start as the input shows it: `YYYY-MM-DD` at day precision, `YYYY-MM-DDTHH:mm` (local, on the hour)
   * at hour precision.
   */
  startDate: string;
  /** The end as the input shows it, in the same form as `startDate`. */
  endDate: string;
  /**
   * What the range was picked with: a preset key, or `"custom"` for typed bounds. Store it with the
   * range to restore the selection.
   */
  preset?: DatePresetKey | "custom";
  /** Start of the range, ISO 8601 with the local offset. Set when presets are shown or at hour precision. */
  from?: string;
  /** End of the range, exclusive: the range is `[from, to)`. Same form as `from`. */
  to?: string;
}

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

const toInputValue = (precision: DatePrecision, date: Date): string => {
  if (precision === "day") {
    return localToday(date);
  }

  const onTheHour = new Date(date);
  onTheHour.setMinutes(0, 0, 0);
  return formatLocalDateTime(onTheHour);
};

const floorToHour = (value: string): string => {
  const parsed = parseLocalDateTime(value);
  return parsed ? toInputValue("hour", parsed) : "";
};

/** ISO bounds of typed inputs. A day range is inclusive, so its `to` is the start of the next day. */
const isoBounds = (precision: DatePrecision, startDate: string, endDate: string): Pick<DateRange, "from" | "to"> => {
  const parse = precision === "hour" ? parseLocalDateTime : parseLocalDay;
  const start = parse(startDate);
  const end = parse(endDate);
  if (end && precision === "day") {
    end.setDate(end.getDate() + 1);
  }

  return {
    ...(start ? { from: formatLocalISO(start) } : {}),
    ...(end ? { to: formatLocalISO(end) } : {}),
  };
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
  const today = localToday();
  const effectiveMinDate = disablePastDates && !(minDate && minDate > today) ? today : minDate;
  const effectiveMaxDate = disableFutureDates && !(maxDate && maxDate < today) ? today : maxDate;
  const dayBound = (day: string | undefined, edge: "start" | "end") =>
    day && precision === "hour" ? `${day}T${edge === "start" ? "00" : "23"}:00` : day;
  const minBound = dayBound(effectiveMinDate, "start");
  const maxBound = dayBound(effectiveMaxDate, "end");

  const hasBothDates = Boolean(value.startDate?.trim() && value.endDate?.trim());
  const error =
    showInputs && hasBothDates && value.startDate > value.endDate ? "Start date cannot be after end date" : null;

  const emitCustom = (startDate: string, endDate: string) => {
    onChange?.({ startDate, endDate, preset: "custom", ...isoBounds(precision, startDate, endDate) });
  };

  const handleBoundChange = (field: "startDate" | "endDate", typed: string) => {
    if (precision === "day" && !hasPresets) {
      onChange?.({ ...value, [field]: typed });
      return;
    }

    const bound = precision === "hour" ? floorToHour(typed) : typed;
    emitCustom(field === "startDate" ? bound : value.startDate, field === "endDate" ? bound : value.endDate);
  };

  const selectPreset = (key: DatePresetKey) => {
    const { from, to } = presetBounds(key, new Date());
    onChange?.({
      startDate: toInputValue(precision, from),
      endDate: toInputValue(precision, to),
      preset: key,
      from: formatLocalISO(from),
      to: formatLocalISO(to),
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
            onClick={() => emitCustom(value.startDate, value.endDate)}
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
            {...(maxBound ? { max: maxBound } : {})}
          />
        </div>
      )}
    </div>
  );
}
