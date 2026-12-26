/**
 * Reads a status a backend sent. `config` is the entry of `map` for one of its own names, and missing for any other
 * value; `text` is then what to show in its place: the received text, or "Unknown" when there is none.
 */
export function lookupStatus<Config>(map: Record<string, Config>, status: unknown) {
  return {
    config: typeof status === "string" && Object.hasOwn(map, status) ? map[status] : undefined,
    text: typeof status === "string" && status.trim() !== "" ? status : "Unknown",
  };
}

/** Whether a backend sent a failure rate to show: a finite number. A numeric text is none. */
export const isFailureRate = (rate: unknown): rate is number => Number.isFinite(rate);
