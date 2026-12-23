import { useSyncExternalStore } from "react";

const noSubscription = () => () => {};

/**
 * False on the server and while hydrating, true otherwise. Headless UI portals an open dialog, which a server
 * render refuses wherever `window` is defined; a client render that is not a hydration reads true at once.
 */
export function useCanPortal(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}
