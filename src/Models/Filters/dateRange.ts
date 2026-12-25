import { formatLocalISO, parseLocalDateTime, parseLocalDay } from "./dates";

/**
 * The relative ranges a date range can be picked with, each ending now, in display order. Not part of the public
 * surface: `DatePresetKey` and the component's default presets derive from it.
 */
export const DATE_PRESET_KEYS = ["1h", "24h", "7d", "30d"] as const;

/** The relative ranges a date range can be picked with, each ending now. */
export type DatePresetKey = (typeof DATE_PRESET_KEYS)[number];

/** The fields of a date range. A filter value holding one of them is a time range. Not part of the public surface. */
export const DATE_RANGE_FIELDS = [
  "startDate",
  "endDate",
  "preset",
  "from",
  "to",
] as const satisfies readonly (keyof DateRange)[];

/** `"day"` picks whole days, inclusive; `"hour"` picks a date and time on the hour. */
export type DatePrecision = "day" | "hour";

/**
 * A picked date range, as a date range input emits it.
 *
 * To keep a selection (in a URL, in storage), store `preset` alone when it is a preset key (`"24h"`: the range
 * is relative to now, so it must be recomputed, never frozen). Else store `preset: "custom"` with `from` and
 * `to`, exact where the dates are floored, or with the dates while a bound is absent. With `preset: "custom"`, or
 * dates and no preset key, the component fills its inputs from `from` and `to`, in the viewer's time zone (and
 * presses Custom, when presets are shown). While the range stays valid, an edit keeps the other instant. To get
 * the bounds back without the component, pass what was stored to `resolveDateRange`.
 */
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
  /**
   * Start of the range, ISO 8601 with the local offset. Set when presets are shown, at hour precision, or
   * when the edited value carried `preset`, `from` or `to`. Left out when the range is empty or reversed, and
   * while a year is half typed (`0202`).
   */
  from?: string;
  /** End of the range, exclusive: the range is `[from, to)`. Same form as `from`. */
  to?: string;
}

const PRESET_SIZES: Record<DatePresetKey, { unit: "hours" | "days"; amount: number }> = {
  "1h": { unit: "hours", amount: 1 },
  "24h": { unit: "hours", amount: 24 },
  "7d": { unit: "days", amount: 7 },
  "30d": { unit: "days", amount: 30 },
};

export const isPresetKey = (preset: string | undefined): preset is DatePresetKey =>
  preset !== undefined && (DATE_PRESET_KEYS as readonly string[]).includes(preset);

/** Hours are elapsed hours; days are calendar days, so "7 d" keeps its wall-clock time across a DST change. */
const presetBounds = (key: DatePresetKey, now: Date): { from: Date; to: Date } => {
  const { unit, amount } = PRESET_SIZES[key];
  const from = new Date(now);

  if (unit === "hours") {
    from.setTime(now.getTime() - amount * 3_600_000);
  } else {
    from.setDate(from.getDate() - amount);
  }

  return { from, to: now };
};

/** The shape the component emits: an ISO 8601 date-time with an offset (`Z` or `±HH:mm`). */
const ISO_WITH_OFFSET = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|([+-])(\d{2}):(\d{2}))$/;

/**
 * A stored bound as a date, if it has the emitted shape, its fields name that very date and time (not
 * `2026-02-30` nor `T24:00`, which `new Date` rolls over) and its local year has four digits, as `formatLocalISO`
 * writes it.
 */
const storedBound = (bound: string | undefined): Date | undefined => {
  const match = bound === undefined ? null : ISO_WITH_OFFSET.exec(bound);
  if (bound === undefined || !match) {
    return undefined;
  }

  const [year, month, day, hours, minutes, seconds = "0", sign, offsetHours, offsetMinutes] = match.slice(1);
  const offset = sign ? (sign === "-" ? -1 : 1) * (Number(offsetHours) * 60 + Number(offsetMinutes)) : 0;
  const date = new Date(bound);
  // The date as the wall clock of its own offset, read through the UTC getters.
  const wall = new Date(date.getTime() + offset * 60_000);
  const fields = [year, month, day, hours, minutes, seconds].map(Number);
  const read = [
    wall.getUTCFullYear(),
    wall.getUTCMonth() + 1,
    wall.getUTCDate(),
    wall.getUTCHours(),
    wall.getUTCMinutes(),
    wall.getUTCSeconds(),
  ];

  return fields.every((field, index) => field === read[index]) &&
    date.getFullYear() >= 1000 &&
    date.getFullYear() <= 9999
    ? date
    : undefined;
};

/** The instant a bound denotes once written as returned: `formatLocalISO` keeps whole seconds. */
const asReturned = (date: Date): number => new Date(formatLocalISO(date)).getTime();

const storedBounds = (from: string | undefined, to: string | undefined): { from?: Date; to?: Date } => {
  const stored = { from: storedBound(from), to: storedBound(to) };

  return stored.from && stored.to && asReturned(stored.from) < asReturned(stored.to) ? stored : {};
};

/** A typed bound as a string: a value that is not one (parsed from a URL, say) is an empty bound. */
const asBound = (bound: unknown): string => (typeof bound === "string" ? bound : "");

const typedBounds = (startDate: unknown, endDate: unknown): { from?: Date; to?: Date } => {
  const [start, end] = [asBound(startDate), asBound(endDate)];
  const hourly = start.includes("T") || end.includes("T");
  const parse = hourly ? parseLocalDateTime : parseLocalDay;
  const from = parse(start);
  const to = parse(end);
  if (to && !hourly) {
    // A day range is inclusive: it ends where the next day starts.
    to.setDate(to.getDate() + 1);
  }

  return { from, to };
};

/**
 * The bounds of a stored date range, ISO 8601 with the local offset, as `[from, to)`.
 *
 * A preset key gives the range ending at `now`, with the rules the input applies. Anything else reads a stored
 * `from` and `to` when both are ISO 8601 date-times with an offset (`2026-12-05T14:37:00+01:00`, `Z` too) and
 * `from` is before `to` once both are written to the second, and else `startDate` and `endDate` (`YYYY-MM-DD`
 * for inclusive days, `YYYY-MM-DDTHH:mm` for hours). A bound that is missing or not a real date is left out, and
 * so are both when the range is empty or reversed. The resolver does not cap a range in the future: that is the
 * input's `disableFutureDates` bound.
 */
export function resolveDateRange(
  range: Partial<Pick<DateRange, "startDate" | "endDate" | "from" | "to">> & { preset?: string },
  now: Date = new Date(),
): Partial<Pick<DateRange, "from" | "to">> {
  const stored = storedBounds(range.from, range.to);
  const { from, to } = isPresetKey(range.preset)
    ? presetBounds(range.preset, now)
    : stored.from && stored.to
      ? stored
      : typedBounds(range.startDate, range.endDate);

  if (from && to && from.getTime() >= to.getTime()) {
    return {};
  }

  return {
    ...(from ? { from: formatLocalISO(from) } : {}),
    ...(to ? { to: formatLocalISO(to) } : {}),
  };
}
