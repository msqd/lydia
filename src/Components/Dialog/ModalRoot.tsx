import { Dialog as HeadlessDialog, Popover } from "@headlessui/react";
import { useIsHydrated } from "@msqd/lydia/Components/Utilities/useIsHydrated";
import { type ComponentProps, type ReactNode, useEffect, useState } from "react";

interface ModalRootProps extends ComponentProps<typeof HeadlessDialog> {
  isOpen: boolean;
}

/**
 * Headless UI's dialog, left out of the server render: open at its first render, it opens once hydrated.
 *
 * A Headless UI `Transition` with no `as` passes its ref, a function, to the dialog, and throws if the commit that
 * ends the hydration leaves it empty. A dialog whose `open` turns true mounts one commit too late: with a function
 * ref, it is the whole dialog that waits for the hydration, then mounts at once.
 */
export function ModalRoot({ isOpen, ...props }: ModalRootProps) {
  const canPortal = useIsHydrated();
  const [mountsOnceHydrated] = useState(!canPortal && isOpen && typeof props.ref === "function");

  if (!mountsOnceHydrated) return <HeadlessDialog open={isOpen && canPortal} {...props} />;

  return (
    // A dialog mounted open looks for the page to make inert too early, before it is known: `Popover`, which shows
    // nothing here, finds it first. `PopoverGroup` would too, but it changes how the popovers inside the dialog close.
    <Popover as={Children}>{canPortal && <HydratedDialog isOpen={isOpen} {...props} />}</Popover>
  );
}

/** Takes the ref of `Popover`, which a Fragment refuses. */
const Children = ({ children }: { children?: ReactNode }) => children;

/** How long a `Transition` takes to leave when nothing animates, plus one frame. */
const LEAVE_FRAMES = 4;

/**
 * Closed by an effect before it mounts, the dialog still has a ref to fill: it mounts hidden, and stays long enough for
 * a `Transition` closed with it to leave and call `afterLeave`. A `Transition` closed later may not call it; nor does
 * it at its next leave, if the dialog is reopened while it is still hidden.
 */
function HydratedDialog({ isOpen, ...props }: ModalRootProps) {
  const [isDismissed, setIsDismissed] = useState(!isOpen);

  useEffect(() => {
    if (!isDismissed) return;
    let framesLeft = LEAVE_FRAMES;
    let request = requestAnimationFrame(function wait() {
      framesLeft -= 1;
      if (framesLeft > 0) request = requestAnimationFrame(wait);
      else setIsDismissed(false);
    });
    return () => cancelAnimationFrame(request);
  }, [isDismissed]);

  return <HeadlessDialog open={isOpen} {...props} {...(isDismissed && { unmount: false })} />;
}
