import type { DatePresetKey } from "@msqd/lydia/Models/Filters";
import { DATE_PRESET_KEYS } from "@msqd/lydia/Models/Filters/dateRange";

export const DEFAULT_DATE_PRESETS: DatePresetKey[] = [...DATE_PRESET_KEYS];

export const DATE_PRESET_LABELS: Record<DatePresetKey, string> = {
  "1h": "1 h",
  "24h": "24 h",
  "7d": "7 d",
  "30d": "30 d",
};
