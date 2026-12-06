import type { DatePresetKey } from "@msqd/lydia/Models/Filters";

export const DEFAULT_DATE_PRESETS: DatePresetKey[] = ["1h", "24h", "7d", "30d"];

export const DATE_PRESET_LABELS: Record<DatePresetKey, string> = {
  "1h": "1 h",
  "24h": "24 h",
  "7d": "7 d",
  "30d": "30 d",
};
