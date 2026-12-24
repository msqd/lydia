/**
 * Locale-aware formatting of dates, counts, percents, durations and file sizes.
 *
 * Internal: neither the `Models` barrel nor the package root exports it. Every function is pure and takes an optional
 * `locale`; without it, the browser default applies. Dates use the viewer's time zone unless `options` set
 * `timeZone`.
 */
import { formatDistance } from "date-fns";

/** Shown in place of a value that cannot be formatted. */
const INVALID_VALUE = "—";

/** A finite, non-negative number: what a duration or a size can be. */
export const isValidAmount = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

/** `-0` (a backend's `-0.0` through `JSON.parse`) reads as `0`, never signed. */
const unsigned = (value: number): number => (value === 0 ? 0 : value);

const NO_BREAK_SPACE = "\u00a0";

/** The number in the locale, a no-break space, then the literal symbol. */
const symbolized = (locale: string | undefined, symbol: string, value: number, fractionDigits = 0): string =>
  `${new Intl.NumberFormat(locale, { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }).format(value)}${NO_BREAK_SPACE}${symbol}`;

const unit = (locale: string | undefined, name: string, value: number, fractionDigits?: number): string =>
  new Intl.NumberFormat(locale, {
    style: "unit",
    unit: name,
    unitDisplay: "short",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits ?? 1,
  }).format(value);

const DEFAULT_DATE_OPTIONS: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "medium" };

/**
 * A date and time, `medium` style, in the viewer's time zone unless `options` set `timeZone`; the locale sets 12 h or
 * 24 h. `options` replace the style (chart axes). An unparsable date gives `—`.
 */
export function formatDateTime(
  value: Date | string | number,
  locale?: string,
  options: Intl.DateTimeFormatOptions = DEFAULT_DATE_OPTIONS,
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return INVALID_VALUE;
  return new Intl.DateTimeFormat(locale, options).format(date);
}

/** A `Date` whose local fields are the UTC ones: its time zone offset is always 0. */
class UtcFieldsDate extends Date {
  override getFullYear = () => this.getUTCFullYear();
  override getMonth = () => this.getUTCMonth();
  override getDate = () => this.getUTCDate();
  override getHours = () => this.getUTCHours();
  override getMinutes = () => this.getUTCMinutes();
  override getSeconds = () => this.getUTCSeconds();
  override getMilliseconds = () => this.getUTCMilliseconds();
}

const inUtcFields = (value: Date | number | string) => new UtcFieldsDate(value);

/** Under this age, `formatDistance` words minutes alone and reads no calendar. */
const CALENDAR_FREE_AGE = 60 * 24 * 60 * 60 * 1000;

/**
 * The age of `time` at `now` in English words, `7 minutes ago`, as `formatDistance` of date-fns words it, but right
 * across a clock change. `formatDistance` takes the change of the zone's offset between the two dates off the time
 * elapsed, so just after a change an age is an hour off: an age under two months is measured between dates with no
 * offset. A longer one keeps the viewer's calendar.
 */
export function formatAge(time: Date | number, now: Date | number): string {
  const isCalendarFree = Math.abs(Number(now) - Number(time)) < CALENDAR_FREE_AGE;
  return formatDistance(time, now, { addSuffix: true, in: isCalendarFree ? inUtcFields : undefined });
}

/** A whole number with the locale's grouping. */
export function formatCount(count: number | undefined, locale?: string): string {
  if (count === undefined || !Number.isFinite(count)) return INVALID_VALUE;
  return new Intl.NumberFormat(locale).format(unsigned(count));
}

/** A ratio (`0.1234`) as a percent with one decimal. */
export function formatPercent(ratio: number | undefined, locale?: string): string {
  if (ratio === undefined || !Number.isFinite(ratio)) return INVALID_VALUE;
  return new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(
    unsigned(ratio),
  );
}

/**
 * A duration in milliseconds, with the literal symbols `ms`, `s`, `min` and `h` (not `Intl` units, which give `sec` and
 * `hr` in en-US): tenths of a millisecond below 1 ms, whole milliseconds up to 999.5 ms, seconds with one
 * decimal up to a minute, then minutes and seconds, then hours and minutes. Not a finite non-negative number: `—`.
 */
export function formatDuration(milliseconds: number | undefined, locale?: string): string {
  if (!isValidAmount(milliseconds)) return INVALID_VALUE;
  milliseconds = unsigned(milliseconds);
  if (milliseconds < 1) return symbolized(locale, "ms", milliseconds, 1);
  if (milliseconds < 999.5) return symbolized(locale, "ms", milliseconds, 0);
  if (Math.round(milliseconds / 100) < 600) return symbolized(locale, "s", milliseconds / 1000, 1);

  const totalSeconds = Math.round(milliseconds / 1000);
  if (totalSeconds < 3600) {
    return `${symbolized(locale, "min", Math.floor(totalSeconds / 60), 0)} ${symbolized(locale, "s", totalSeconds % 60, 0)}`;
  }
  const totalMinutes = Math.round(totalSeconds / 60);
  return `${symbolized(locale, "h", Math.floor(totalMinutes / 60), 0)} ${symbolized(locale, "min", totalMinutes % 60, 0)}`;
}

const FILE_SIZE_UNITS = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"];

/** A size in bytes, in powers of 1024, with at most one decimal. Not a finite non-negative number: `—`. */
export function formatFileSize(bytes: number | undefined, locale?: string): string {
  if (!isValidAmount(bytes)) return INVALID_VALUE;
  bytes = unsigned(bytes);
  const power = bytes < 1 ? 0 : Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), FILE_SIZE_UNITS.length - 1);
  const sizeUnit = FILE_SIZE_UNITS[power];
  return sizeUnit === undefined ? INVALID_VALUE : unit(locale, sizeUnit, bytes / 1024 ** power);
}
