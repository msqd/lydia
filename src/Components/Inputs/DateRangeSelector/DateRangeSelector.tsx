import {
  type DatePrecision,
  type DatePresetKey,
  type DateRange,
  formatLocalDateTime,
  localToday,
  parseLocalDateTime,
  parseLocalDay,
  resolveDateRange,
} from "@msqd/lydia/Models/Filters";
import { isPresetKey } from "@msqd/lydia/Models/Filters/dateRange";
import { nextHour, startOfHour } from "@msqd/lydia/Models/Filters/hours";
import { asString, isRecord } from "@msqd/lydia/Models/Filters/read";
import { type ComponentProps, useId } from "react";
import { twMerge } from "tailwind-merge";
import { Button } from "../../Buttons/Button";
import { DatePickerIcon } from "../Input/DatePickerIcon";
import { Input } from "../Input/Input";
import { DATE_PRESET_LABELS, readPrecision, readPresets } from "./presets";

export type { DatePrecision, DatePresetKey, DateRange } from "@msqd/lydia/Models/Filters";

export interface DateRangeSelectorProps extends Omit<ComponentProps<"fieldset">, "onChange"> {
  /**
   * The label for the date range selector
   */
  label?: string;
  /**
   * The date range. With `preset: "custom"`, or dates and no preset key, valid `from` and `to` fill the inputs, in
   * the viewer's time zone; other-precision dates are converted.
   */
  value?: DateRange;
  /**
   * `"day"` (default) picks whole days, inclusive. `"hour"` picks a date and time, rounded down to the
   * hour, and shows presets. With presets or at hour precision, the inputs have visible labels and stack when the
   * component is narrow.
   */
  precision?: DatePrecision;
  /**
   * The relative presets to offer, in order. Defaults to all of them at hour precision and to none at
   * day precision; an empty list hides them.
   */
  presets?: DatePresetKey[];
  /**
   * Placeholder for the start date input, and its visible label where the inputs have one
   */
  startDatePlaceholder?: string;
  /**
   * Placeholder for the end date input, and its visible label where the inputs have one
   */
  endDatePlaceholder?: string;
  /**
   * Callback when date range changes. It gives the whole range: store it in place of the old one, copying over any
   * key of your own, which it may not have. Merged into the old one, a bound that was left out stays, and a year being
   * typed is lost.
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

const floorToHour = (date: Date): string => formatLocalDateTime(startOfHour(date));

/**
 * The latest end of a future-disabled range: the end is exclusive, so it is the next hour, which lets the current
 * hour be picked whole. An input value names the first occurrence of a repeated DST hour, so when the next hour
 * is a second occurrence (`02:00` CET after `02:37` CEST in Europe/Paris), the cap is the next hour mark that
 * reads back as itself (`03:00` CET). The search is bounded: under an offset with seconds (Africa/Abidjan in 1890),
 * no hour mark reads back as itself, and the cap is the next hour.
 */
const endCap = (now: Date): string => {
  let cap = nextHour(now);
  for (let pass = 0; pass < 24; pass++) {
    const readBack = parseLocalDateTime(formatLocalDateTime(cap));
    if (!readBack || readBack.getTime() >= cap.getTime()) {
      return formatLocalDateTime(cap);
    }
    cap = nextHour(cap);
  }
  return formatLocalDateTime(nextHour(now));
};

/** The input values of bounds: floored to the hour, or the days of an inclusive range. An absent bound is empty. */
const restoreInputs = (precision: DatePrecision, from?: string, to?: string) => ({
  startDate: from ? toInputValue(precision, from) : "",
  // A day range ends where the next day starts, so its last day is the one holding the last instant.
  endDate: !to ? "" : precision === "hour" ? toInputValue(precision, to) : localToday(new Date(Date.parse(to) - 1)),
});

/** Dates stored at the other precision, in the form of these inputs; nothing when a date is not of that form. */
const convertInputs = (precision: DatePrecision, startDate: string, endDate: string) => {
  const otherForm = precision === "hour" ? parseLocalDay : parseLocalDateTime;
  const filled = [startDate, endDate].filter(Boolean);
  return filled.length && filled.every((date) => otherForm(date))
    ? restoreInputs(precision, resolveDateRange({ startDate }).from, resolveDateRange({ endDate }).to)
    : undefined;
};

/** A year being typed starts with a zero (`0002`, `0202`). */
const stillTyped = (value: string): boolean => value.startsWith("0");

/** The hour of a typed date and time. What is not one yet stays as typed, so that the input keeps it. */
const floorInputToHour = (value: string): string => {
  const parsed = parseLocalDateTime(value);
  return parsed && !stillTyped(value) ? floorToHour(parsed) : value;
};

const OPTIONAL_FIELDS = ["preset", "from", "to"] as const;
const READ_FIELDS: readonly string[] = ["startDate", "endDate", ...OPTIONAL_FIELDS];

/**
 * A value as the component reads it. It may come from a parsed URL, so any JSON value is accepted: a field that
 * is not a string is read as empty, as `resolveDateRange` does, and a value that is not an object is read as `{}`.
 * Other keys are kept, and the Custom button and a plain day edit emit them; an own `__proto__` is dropped, so a
 * consumer merging that range cannot have its prototype replaced.
 */
const normaliseValue = (raw: unknown): DateRange => {
  const record = isRecord(raw) ? raw : {};
  // The five fields are left out here: each is read once below.
  const others = Object.keys(record).filter((key) => key !== "__proto__" && !READ_FIELDS.includes(key));
  const value: Record<string, unknown> = {
    ...Object.fromEntries(others.map((key) => [key, record[key]])),
    startDate: asString(record.startDate) ?? "",
    endDate: asString(record.endDate) ?? "",
  };
  for (const field of OPTIONAL_FIELDS) {
    // Read once: a getter could answer a string to the check and something else to the copy.
    const read = asString(record[field]);
    if (read === undefined) {
      delete value[field];
    } else {
      value[field] = read;
    }
  }
  return value as unknown as DateRange;
};

/** The default name of an input: its placeholder, and its label where it has one. */
const boundName = (edge: "Start" | "End", precision: DatePrecision): string =>
  precision === "hour" ? `${edge} date and time` : `${edge} date`;

/** A segment of the presets bar. The focused one, then the pressed one, draws its ring over its neighbours. */
const segmentClassName = (pressed: boolean): string =>
  twMerge(
    "relative flex-auto whitespace-nowrap rounded-none px-1.5 py-2 shadow-none -ml-px",
    "first:ml-0 first:rounded-l-sm last:rounded-r-sm focus-visible:z-20",
    pressed && "z-10 bg-primary-600 ring-primary-700 hover:bg-primary-600",
  );

// Firefox draws its own calendar icon in a date input and cannot hide it: Lydia's gives way there.
const ONE_ICON_WRAPPER = "supports-[-moz-appearance:none]:[&>div:last-child]:hidden";
const ONE_ICON_INPUT = "supports-[-moz-appearance:none]:pr-1.5 sm:supports-[-moz-appearance:none]:pr-1.5";

/*
 * A whole date and hour in the 208 px of a 256 px sidebar. Below `sm` the text stays 16 px, under which iOS zooms
 * on focus, so the paddings give way. Firefox, which no iOS browser is built on, does not fit at 16 px at all.
 */
const DATETIME_INPUT = twMerge(
  "calendar-icon-right pl-1 pr-7 sm:pl-1.5 sm:pr-8",
  ONE_ICON_INPUT,
  "supports-[-moz-appearance:none]:px-1 sm:supports-[-moz-appearance:none]:px-1",
  "supports-[-moz-appearance:none]:text-sm",
);

export function DateRangeSelector({
  label,
  value: rawValue,
  precision: rawPrecision,
  presets,
  startDatePlaceholder = boundName("Start", readPrecision(rawPrecision)),
  endDatePlaceholder = boundName("End", readPrecision(rawPrecision)),
  onChange,
  className,
  minDate,
  maxDate,
  disablePastDates = false,
  disableFutureDates = false,
  ...props
}: DateRangeSelectorProps) {
  const labelId = useId();
  const precision = readPrecision(rawPrecision);
  const value = normaliseValue(rawValue);
  const stored = resolveDateRange({ from: value.from, to: value.to });
  const storedInputs = stored.from && stored.to ? restoreInputs(precision, stored.from, stored.to) : undefined;
  // A filter applies `from` and `to` unless a preset key recomputes them: the inputs then show those, in the
  // viewer's zone, whatever the dates stored beside them say.
  const showsBounds =
    storedInputs !== undefined &&
    !isPresetKey(value.preset) &&
    Boolean(value.preset === "custom" || value.startDate || value.endDate);
  const shown = {
    ...value,
    ...(showsBounds ? storedInputs : convertInputs(precision, value.startDate, value.endDate)),
  };
  const errorId = useId();
  const presetKeys = readPresets(presets, precision);
  const hasPresets = presetKeys.length > 0;
  const labelled = precision === "hour" || hasPresets;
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
  const endMaxBound = cappedAtNow ? endCap(now) : maxBound;

  const hasBothDates = Boolean(shown.startDate?.trim() && shown.endDate?.trim());
  // The inputs hold local wall-clock strings, which repeat at a DST fall-back and skip at a spring change:
  // the error follows the instants the range resolves to, not the strings. Stored bounds count only while the
  // inputs show them, so a pair the inputs name otherwise is judged on its own. A value that does not parse
  // resolves to no bound, so it shows the error too.
  const { startDate, endDate } = shown;
  const showsStored =
    storedInputs !== undefined && storedInputs.startDate === startDate && storedInputs.endDate === endDate;
  // Converted dates are judged as stored: reversed ones must not pass for the days they fall on.
  const resolved = resolveDateRange(
    showsStored ? stored : { startDate: value.startDate || startDate, endDate: value.endDate || endDate },
  );
  const error =
    !(showInputs && hasBothDates) || (resolved.from && resolved.to)
      ? null
      : shown.startDate > shown.endDate
        ? "Start date cannot be after end date"
        : precision === "hour" && parseLocalDateTime(shown.startDate) && parseLocalDateTime(shown.endDate)
          ? "End date and time must be after the start"
          : "Enter a valid date range";

  /**
   * The bounds of an edited range. The bound left untouched stays the stored one, which its input shows floored
   * to the hour or to the day: reading it back from the input would move it. A year still typed gives no bounds.
   */
  const editedBounds = (field: "startDate" | "endDate", startDate: string, endDate: string) => {
    if ([startDate, endDate].some(stillTyped)) {
      return {};
    }
    if (!(showsBounds && startDate && endDate)) {
      return resolveDateRange({ startDate, endDate });
    }
    const edited = resolveDateRange(field === "startDate" ? { startDate } : { endDate });
    // A date out of range (year `20265`) resolves to nothing: the stored bound must not bring the old one back.
    return edited.from || edited.to ? resolveDateRange({ ...stored, ...edited }) : {};
  };

  const handleBoundChange = (field: "startDate" | "endDate", typed: string) => {
    // Day precision without presets emits as before `preset`, `from` and `to` existed, unless the value carries one
    // of them: the edit would leave it stale.
    const { preset, from, to } = value;
    if (precision === "day" && !hasPresets && preset === undefined && from === undefined && to === undefined) {
      onChange?.({ ...shown, [field]: typed });
      return;
    }

    const bound = precision === "hour" ? floorInputToHour(typed) : typed;
    const startDate = field === "startDate" ? bound : shown.startDate;
    const endDate = field === "endDate" ? bound : shown.endDate;
    onChange?.({ startDate, endDate, preset: "custom", ...editedBounds(field, startDate, endDate) });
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

  /** What names an input: a visible label where it has one, else its placeholder alone. */
  const naming = (edge: "Start" | "End", placeholder: string) => {
    if (!labelled) {
      return { placeholder, "aria-label": placeholder };
    }
    const label = asString(placeholder)?.trim() ? placeholder : boundName(edge, precision);
    return {
      label,
      placeholder: label,
      wrapperClassName: ONE_ICON_WRAPPER,
      // `Input` draws the icon of a date input, not of a datetime one.
      ...(precision === "hour"
        ? {
            trailingElement: <DatePickerIcon disabled={props.disabled} />,
            inputClassName: DATETIME_INPUT,
          }
        : { inputClassName: ONE_ICON_INPUT }),
    };
  };

  const errorMessage = error && (
    <span id={errorId} className="text-xs text-danger-600">
      {error}
    </span>
  );

  return (
    // The legend is the flex row, so the label and the error shrink together; `aria-labelledby` keeps the error out
    // of the group's name.
    <fieldset aria-labelledby={label ? labelId : undefined} className={twMerge("w-full min-w-0", className)} {...props}>
      {label ? (
        <legend className="mb-1 flex w-full items-center justify-between">
          <span id={labelId} className="block text-sm font-medium leading-6 text-gray-900">
            {label}
          </span>
          {errorMessage}
        </legend>
      ) : (
        error && <div className="mb-1 flex">{errorMessage}</div>
      )}
      {hasPresets && (
        <div className={twMerge("isolate flex rounded-sm shadow-xs", showInputs && "mb-3")}>
          {presetKeys.map((key) => (
            <Button
              key={key}
              size="sm"
              variant={value.preset === key ? "primary" : "secondary"}
              className={segmentClassName(value.preset === key)}
              aria-pressed={value.preset === key}
              onClick={() => selectPreset(key)}
            >
              {DATE_PRESET_LABELS[key]}
            </Button>
          ))}
          <Button
            size="sm"
            variant={isCustom ? "primary" : "secondary"}
            className={segmentClassName(isCustom)}
            aria-pressed={isCustom}
            onClick={() => onChange?.({ ...value, ...storedInputs, preset: "custom" })}
          >
            Custom
          </Button>
        </div>
      )}
      {/* Labelled inputs stack by the width of the component, not of the window: two columns need 13rem each. */}
      {showInputs && (
        <div
          className={
            labelled ? "grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-2" : "grid grid-cols-2 gap-2"
          }
        >
          <Input
            type={inputType}
            {...inputStep}
            value={shown.startDate}
            onChange={(e) => handleBoundChange("startDate", e.target.value)}
            {...naming("Start", startDatePlaceholder)}
            variant={error ? "error" : "default"}
            aria-describedby={error ? errorId : undefined}
            {...(minBound ? { min: minBound } : {})}
            {...(shown.endDate?.trim() ? { max: shown.endDate } : maxBound ? { max: maxBound } : {})}
          />
          <Input
            type={inputType}
            {...inputStep}
            value={shown.endDate}
            onChange={(e) => handleBoundChange("endDate", e.target.value)}
            {...naming("End", endDatePlaceholder)}
            variant={error ? "error" : "default"}
            aria-describedby={error ? errorId : undefined}
            {...(shown.startDate?.trim() ? { min: shown.startDate } : minBound ? { min: minBound } : {})}
            {...(endMaxBound ? { max: endMaxBound } : {})}
          />
        </div>
      )}
    </fieldset>
  );
}
