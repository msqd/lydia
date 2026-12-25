import type { DatePrecision, DatePresetKey } from "@msqd/lydia/Models/Filters";
import { DATE_PRESET_KEYS, isPresetKey } from "@msqd/lydia/Models/Filters/dateRange";
import { asString } from "@msqd/lydia/Models/Filters/read";

export const DEFAULT_DATE_PRESETS: DatePresetKey[] = [...DATE_PRESET_KEYS];

export const DATE_PRESET_LABELS: Record<DatePresetKey, string> = {
  "1h": "1 h",
  "24h": "24 h",
  "7d": "7 d",
  "30d": "30 d",
};

/** `"hour"` when asked for, else `"day"`: the value may come from an untyped consumer. */
export const readPrecision = (precision: unknown): DatePrecision => (precision === "hour" ? "hour" : "day");

/**
 * The presets to offer: the known keys of an array, once each. Anything that is not an array gives the default of
 * the precision: all of them at hour precision, none at day precision.
 */
export const readPresets = (presets: unknown, precision: DatePrecision): DatePresetKey[] => {
  if (!Array.isArray(presets)) {
    return precision === "hour" ? DEFAULT_DATE_PRESETS : [];
  }
  return [...new Set(presets.filter((preset): preset is DatePresetKey => isPresetKey(asString(preset))))];
};

/** With presets or at hour precision, the inputs are labelled and a range keeps `preset`, `from` and `to`. */
export const hasPresetsOrHours = (precision: unknown, presets: unknown): boolean => {
  const read = readPrecision(precision);
  return read === "hour" || readPresets(presets, read).length > 0;
};
