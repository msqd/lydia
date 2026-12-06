export type DatePresetKey = "1h" | "24h" | "7d" | "30d";

export const DEFAULT_DATE_PRESETS: DatePresetKey[] = ["1h", "24h", "7d", "30d"];

export const DATE_PRESET_LABELS: Record<DatePresetKey, string> = {
  "1h": "1 h",
  "24h": "24 h",
  "7d": "7 d",
  "30d": "30 d",
};

const PRESET_SIZES: Record<DatePresetKey, { unit: "hours" | "days"; amount: number }> = {
  "1h": { unit: "hours", amount: 1 },
  "24h": { unit: "hours", amount: 24 },
  "7d": { unit: "days", amount: 7 },
  "30d": { unit: "days", amount: 30 },
};

/**
 * The range a preset covers, ending at `now`. Hours are elapsed hours; days are calendar days, so
 * "7 d" keeps the same wall-clock time across a DST change instead of drifting by an hour.
 */
export function presetBounds(key: DatePresetKey, now: Date): { from: Date; to: Date } {
  const { unit, amount } = PRESET_SIZES[key];
  const from = new Date(now);

  if (unit === "hours") {
    from.setTime(now.getTime() - amount * 3_600_000);
  } else {
    from.setDate(from.getDate() - amount);
  }

  return { from, to: now };
}
