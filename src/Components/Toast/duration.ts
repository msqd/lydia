/** How long a toast stays up when neither it nor its provider says, in milliseconds. */
const DEFAULT_DURATION = 5000;

/** The largest delay a timer holds: a longer one, `Infinity` included, is not respected. */
const MAX_DURATION = 2147483647;

/**
 * The duration of a toast, in milliseconds, 0 keeping it up. Anything but a number from 0 to 2147483647 gives
 * `fallback`: consumer data can hold what the prop type rules out.
 */
export function resolveDuration(duration: unknown, fallback = DEFAULT_DURATION): number {
  return typeof duration === "number" && duration >= 0 && duration <= MAX_DURATION ? duration : fallback;
}
