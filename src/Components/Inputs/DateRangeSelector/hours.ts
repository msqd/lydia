const MINUTE = 60_000;

/**
 * The latest instant at or before `date` whose local wall clock reads `HH:00`.
 *
 * Subtracting the elapsed minutes instead assumes the clock moves by a whole hour: in Australia/Lord_Howe,
 * whose clock moves by half an hour, it lands on `01:30`. An invalid date answers an invalid date.
 */
export const startOfHour = (date: Date): Date => {
  if (Number.isNaN(date.getTime())) {
    return new Date(Number.NaN);
  }
  const instant = new Date(Math.floor(date.getTime() / MINUTE) * MINUTE);
  while (instant.getMinutes() !== 0) {
    instant.setTime(instant.getTime() - MINUTE);
  }
  return instant;
};

/**
 * The earliest instant after `startOfHour(date)` whose local wall clock reads `HH:00`.
 *
 * Adding an hour to the wall clock instead skips an hour mark when the clock goes back: in Pacific/Chatham at
 * 2026-04-04T14:02:25Z, it gives `04:00` where the second `03:00` comes first. An invalid date answers an
 * invalid date.
 */
export const nextHour = (date: Date): Date => {
  const instant = startOfHour(date);
  if (Number.isNaN(instant.getTime())) {
    return instant;
  }
  do {
    instant.setTime(instant.getTime() + MINUTE);
  } while (instant.getMinutes() !== 0);
  return instant;
};
