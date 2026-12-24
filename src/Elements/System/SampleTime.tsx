import { ClockIcon } from "@heroicons/react/24/solid";
import { formatDateTime } from "@msqd/lydia/Models/Formatting";
import { formatDistance, parseISO } from "date-fns";
import { useEffect, useState, useSyncExternalStore } from "react";

/** A date and a time of day in ISO 8601: `Date` and `parseISO` alone read `"0"` or `"12"` as a date. */
const DATE_AND_TIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;

/** How far ahead of the browser's clock a time still reads as just taken, for the skew with the server's. */
const CLOCK_SKEW = 60_000;

const REFRESH_INTERVAL = 30_000;

/** The time a sample was taken, or `undefined` for anything but a valid ISO 8601 date and time. */
export function parseSampleTime(value: unknown): Date | undefined {
  if (typeof value !== "string" || !DATE_AND_TIME.test(value)) return undefined;
  const date = parseISO(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** Renders the caller again every half minute while `enabled`, so that it reads the clock again. */
export function useClockTick(enabled: boolean) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => setTick((tick) => tick + 1), REFRESH_INTERVAL);
    return () => clearInterval(timer);
  }, [enabled]);
}

const subscribeToNothing = () => () => {};

/**
 * False while server rendering and hydrating, then true. React keeps the server's text where
 * `suppressHydrationWarning` hides a difference: key such an element on this, so that it is written again.
 */
export function useIsHydrated() {
  return useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
}

/** The age of a sample, with the exact date and time on hover and for a screen reader. */
export function SampleAge({ time, now }: { time: Date; now: number }) {
  const exact = formatDateTime(time);
  const isAhead = time.getTime() - now > CLOCK_SKEW;
  return (
    <time
      dateTime={time.toISOString()}
      title={exact}
      className="flex items-center gap-1 text-xs text-gray-500"
      suppressHydrationWarning
    >
      <ClockIcon className="size-4 shrink-0" aria-hidden="true" />
      <span suppressHydrationWarning>
        {isAhead ? exact : formatDistance(Math.min(time.getTime(), now), now, { addSuffix: true })}
      </span>
      <span className="sr-only" suppressHydrationWarning>
        {isAhead ? "" : `, ${exact}`}
      </span>
    </time>
  );
}

/** What stands for a count of zero: nothing had been recorded when the sample was taken. */
export function NoneRecorded({ time, now }: { time: Date; now: number }) {
  const isToday = time.toDateString() === new Date(now).toDateString();
  const asOf = formatDateTime(time, undefined, { dateStyle: isToday ? undefined : "medium", timeStyle: "short" });
  return (
    <span className="block py-1 text-base leading-6" suppressHydrationWarning>
      {`None recorded as of ${asOf}`}
    </span>
  );
}
