const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * A `YYYY-MM-DD` calendar day as local midnight. `new Date("YYYY-MM-DD")` reads UTC midnight instead,
 * which shifts the day for anyone west or far east of Greenwich. A string that is not a real day
 * answers undefined, so the caller treats it as no bound.
 */
export function parseLocalDay(day: string): Date | undefined {
  const match = DAY_PATTERN.exec(day);
  if (!match) {
    return undefined;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = Number(match[3]);
  const parsed = new Date(year, month - 1, date);

  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === date
    ? parsed
    : undefined;
}

const pad = (value: number) => String(value).padStart(2, "0");

/** The local calendar day of `now` as `YYYY-MM-DD`; `toISOString()` would give the UTC one. */
export function localToday(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const DATETIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;

/**
 * A `YYYY-MM-DDTHH:mm` local date and time, the value of a `datetime-local` input, as a `Date`.
 * A string that is not a real day and hour answers undefined. A wall-clock time skipped by a DST
 * change is moved forward by the platform, as `new Date` does.
 */
export function parseLocalDateTime(value: string): Date | undefined {
  const match = DATETIME_PATTERN.exec(value);
  if (!match) {
    return undefined;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = Number(match[3]);
  const hours = Number(match[4]);
  const minutes = Number(match[5]);
  const parsed = new Date(year, month - 1, date, hours, minutes);

  return parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === date &&
    hours < 24 &&
    minutes < 60
    ? parsed
    : undefined;
}

/** `date` as `YYYY-MM-DDTHH:mm` in local time, the form a `datetime-local` input takes. */
export function formatLocalDateTime(date: Date): string {
  return `${localToday(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** `date` as ISO 8601 in local time, with its UTC offset: `2026-12-05T14:00:00+01:00`. */
export function formatLocalISO(date: Date): string {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes < 0 ? "-" : "+";
  const absolute = Math.abs(offsetMinutes);

  return `${formatLocalDateTime(date)}:${pad(date.getSeconds())}${sign}${pad(Math.floor(absolute / 60))}:${pad(absolute % 60)}`;
}
