import { type Ref, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";

const noSubscription = () => () => {};

/**
 * `isOpen`, but false on the server and while hydrating. Headless UI portals an open dialog, which a server render
 * refuses wherever `window` is defined; a client render that is not a hydration opens at once.
 *
 * A Headless UI `Transition` with no `as` passes its ref, a function, to the dialog, and throws if nothing filled it
 * in the commit that ends the hydration. The dialog only mounts in the next one: a detached element fills the ref
 * until then.
 */
export function useOpenOnceHydrated(isOpen: boolean, ref?: Ref<HTMLElement>): boolean {
  const canPortal = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  const isHydrating = useRef(!canPortal);
  const emptyRef = useRef<() => void>(undefined);

  // Before the layout effect of the Transition around, which reads the ref.
  useLayoutEffect(() => {
    if (!isHydrating.current || !canPortal) return;
    isHydrating.current = false;
    if (isOpen && typeof ref === "function") {
      const cleanup = ref(document.createElement("div"));
      emptyRef.current = () => (typeof cleanup === "function" ? cleanup() : ref(null));
    }
  });

  // After it, and before the dialog mounts: the Transition would otherwise start entering on the detached element.
  useEffect(() => {
    emptyRef.current?.();
    emptyRef.current = undefined;
  });

  return isOpen && canPortal;
}
