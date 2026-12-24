import { useSyncExternalStore } from "react";

const noSubscription = () => () => {};

/**
 * False on the server and while hydrating, true otherwise: a client render that is not a hydration reads true at once.
 *
 * - Headless UI portals an open dialog, which a server render refuses wherever `window` is defined.
 * - React keeps the server's text where `suppressHydrationWarning` hides a difference: key such an element on this, so
 *   that it is written again.
 */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}
