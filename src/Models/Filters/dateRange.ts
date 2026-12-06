import { formatLocalISO, parseLocalDateTime, parseLocalDay } from "./dates";

/** The relative ranges a date range can be picked with, each ending now. */
export type DatePresetKey = "1h" | "24h" | "7d" | "30d";

/** `"day"` picks whole days, inclusive; `"hour"` picks a date and time on the hour. */
export type DatePrecision = "day" | "hour";

/**
 * A picked date range, as a date range input emits it.
 *
 * To keep a selection (in a URL, in storage), store `preset` when it is a preset key (`"24h"`: the range
 * is relative to now, so it must be recomputed, never frozen), else `from` and `to` (they are exact, where
 * `startDate` and `endDate` are floored to the hour). To get the bounds back, pass what was stored to
 * `resolveDateRange`, which falls back to `startDate` and `endDate` when `from` and `to` are not stored.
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
   * Start of the range, ISO 8601 with the local offset. Set when presets are shown or at hour precision,
   * and left out when the range is empty or reversed.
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

const isPresetKey = (preset: string | undefined): preset is DatePresetKey =>
  preset !== undefined && Object.keys(PRESET_SIZES).includes(preset);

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

const storedBounds = (from: string | undefined, to: string | undefined): { from?: Date; to?: Date } => {
  const stored = { from: from ? new Date(from) : undefined, to: to ? new Date(to) : undefined };
  const valid = (date: Date | undefined): date is Date => date !== undefined && !Number.isNaN(date.getTime());

  return valid(stored.from) && valid(stored.to) && stored.from.getTime() < stored.to.getTime() ? stored : {};
};

const typedBounds = (startDate: string, endDate: string): { from?: Date; to?: Date } => {
  const hourly = startDate.includes("T") || endDate.includes("T");
  const parse = hourly ? parseLocalDateTime : parseLocalDay;
  const from = parse(startDate);
  const to = parse(endDate);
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
 * `from` and `to` when both are valid dates with `from` before `to`, and else `startDate` and `endDate`
 * (`YYYY-MM-DD` for inclusive days, `YYYY-MM-DDTHH:mm` for hours). A bound that
 * is missing or not a real date is left out, and so are both when the range is empty or reversed.
 */
export function resolveDateRange(
  range: Partial<Pick<DateRange, "preset" | "startDate" | "endDate" | "from" | "to">>,
  now: Date = new Date(),
): Partial<Pick<DateRange, "from" | "to">> {
  const stored = storedBounds(range.from, range.to);
  const { from, to } = isPresetKey(range.preset)
    ? presetBounds(range.preset, now)
    : stored.from && stored.to
      ? stored
      : typedBounds(range.startDate ?? "", range.endDate ?? "");

  if (from && to && from.getTime() >= to.getTime()) {
    return {};
  }

  return {
    ...(from ? { from: formatLocalISO(from) } : {}),
    ...(to ? { to: formatLocalISO(to) } : {}),
  };
}
