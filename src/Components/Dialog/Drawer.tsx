import { DialogDescription, DialogPanel, DialogTitle, Dialog as HeadlessDialog } from "@headlessui/react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import type { ComponentProps, ElementType } from "react";
import { twMerge } from "tailwind-merge";
import { type BaseModalProps, type DrawerPosition, type ModalSize, modalSizeClasses } from "./modal.types";
import { useCanPortal } from "./useCanPortal";

export type DrawerSize = ModalSize;

export interface DrawerProps extends BaseModalProps {
  size?: DrawerSize;
  position?: DrawerPosition;
}

const positionClasses: Record<DrawerPosition, { container: string; panel: string }> = {
  right: {
    container: "inset-y-0 right-0",
    panel: "pointer-events-auto w-screen transform transition duration-100 ease-in-out data-[closed]:translate-x-full",
  },
  left: {
    container: "inset-y-0 left-0",
    panel: "pointer-events-auto w-screen transform transition duration-100 ease-in-out data-[closed]:-translate-x-full",
  },
};

/**
 * Drawer component for displaying slide-out panels from the side of the screen.
 * Shares similar props interface with Dialog component for consistency.
 *
 * With its backdrop, open at its first render, it is left out of the server render and opens once hydrated; directly
 * inside a Headless UI `Transition` with no `as`, it throws while hydrating instead. `unmount={false}`, `static` and
 * `open={true}` are not supported in a server render, open or closed: they fail on the server where `window` is
 * defined, while hydrating elsewhere (#504). With `backdrop={false}` the server renders it when open, and those three
 * props are ignored.
 *
 * @example
 * ```tsx
 * const [isOpen, setIsOpen] = useState(false);
 *
 * <Button onClick={() => setIsOpen(true)}>Open Drawer</Button>
 *
 * <Drawer
 *   isOpen={isOpen}
 *   onClose={() => setIsOpen(false)}
 *   title="Settings"
 *   description="Configure your application settings"
 *   position="right"
 *   size="lg"
 * >
 *   <div className="space-y-4">
 *     Your content goes here
 *   </div>
 * </Drawer>
 * ```
 */

export function Drawer({
  isOpen,
  onClose,
  title,
  description,
  children,
  size = "lg",
  position = "right",
  className,
  contentClassName,
  titleClassName,
  descriptionClassName,
  showCloseButton = true,
  initialFocus = true,
  backdrop = true,
  ...props
}: DrawerProps) {
  const canPortal = useCanPortal();
  const positionConfig = positionClasses[position];
  const panelClassName = twMerge(positionConfig.panel, modalSizeClasses[size], contentClassName);

  if (!backdrop) {
    // When backdrop is false, render without HeadlessDialog to avoid focus trapping and interaction blocking
    return isOpen ? (
      <div className={twMerge("relative z-10", className)}>
        {/* Drawer container - positioned only where needed */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none">
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className={twMerge("pointer-events-none fixed flex max-w-full", positionConfig.container)}>
              <div className={panelClassName}>
                <DrawerPanelBody
                  Title="h3"
                  Description="p"
                  title={title}
                  description={description}
                  titleClassName={titleClassName}
                  descriptionClassName={descriptionClassName}
                  showCloseButton={showCloseButton}
                  onClose={onClose}
                >
                  {children}
                </DrawerPanelBody>
              </div>
            </div>
          </div>
        </div>
      </div>
    ) : null;
  }

  // When backdrop is true, use HeadlessDialog for proper modal behavior
  return (
    <HeadlessDialog
      // Opened at the first render (a deep link), it opens once hydrated.
      open={isOpen && canPortal}
      onClose={onClose}
      className={twMerge("relative z-10", className)}
      initialFocus={typeof initialFocus === "boolean" ? undefined : initialFocus}
      {...props}
    >
      <div className="fixed inset-0 bg-black/25 backdrop-blur-sm" />

      {/* Drawer container */}
      <div className="fixed inset-0 overflow-hidden">
        <div className="absolute inset-0 overflow-hidden">
          <div className={twMerge("pointer-events-none fixed flex max-w-full", positionConfig.container)}>
            <DialogPanel transition className={panelClassName}>
              <DrawerPanelBody
                Title={DialogTitle}
                Description={DialogDescription}
                title={title}
                description={description}
                titleClassName={titleClassName}
                descriptionClassName={descriptionClassName}
                showCloseButton={showCloseButton}
                onClose={onClose}
              >
                {children}
              </DrawerPanelBody>
            </DialogPanel>
          </div>
        </div>
      </div>
    </HeadlessDialog>
  );
}

interface DrawerPanelBodyProps
  extends Pick<DrawerProps, "title" | "description" | "titleClassName" | "descriptionClassName" | "children"> {
  /** Heading element: Headless UI's title inside a dialog, a plain heading outside of one. */
  Title: ElementType<{ className: string }>;
  /** Description element: Headless UI's description inside a dialog, a plain paragraph outside of one. */
  Description: ElementType<{ className: string }>;
  showCloseButton: boolean;
  onClose: () => void;
}

function DrawerPanelBody({
  Title,
  Description,
  title,
  description,
  titleClassName,
  descriptionClassName,
  showCloseButton,
  onClose,
  children,
}: DrawerPanelBodyProps) {
  return (
    <div className="flex h-full flex-col bg-white shadow-xl relative" data-drawer-content>
      {/* Scrollable content area */}
      <div className="flex-1 overflow-y-auto py-6">
        {/* Header with title and close button */}
        <div className="px-4 sm:px-6">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              {title && (
                <Title className={twMerge("text-base font-semibold text-gray-900", titleClassName)}>{title}</Title>
              )}

              {description && (
                <Description className={twMerge("mt-1 text-sm text-gray-500", descriptionClassName)}>
                  {description}
                </Description>
              )}
            </div>

            {showCloseButton && (
              <div className="ml-3 flex h-7 items-center">
                <button
                  type="button"
                  onClick={onClose}
                  className="relative rounded-md bg-white text-gray-400 hover:text-gray-500 focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 focus:outline-none cursor-pointer"
                  aria-label="Close drawer"
                >
                  <span className="absolute -inset-2.5" />
                  <span className="sr-only">Close panel</span>
                  <XMarkIcon aria-hidden="true" className="h-6 w-6" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="relative mt-6 flex-1 px-4 sm:px-6">{children}</div>
      </div>
    </div>
  );
}

/**
 * Drawer.Title component for creating accessible drawer titles.
 * Use this when you need more customization than the basic title prop.
 */
export type DrawerTitleProps = ComponentProps<typeof DialogTitle>;

export function DrawerTitle({ className, ...props }: DrawerTitleProps) {
  return <DialogTitle className={twMerge("text-base font-semibold text-gray-900", className)} {...props} />;
}

/**
 * Drawer.Description component for creating accessible drawer descriptions.
 * Use this when you need more customization than the basic description prop.
 */
export type DrawerDescriptionProps = ComponentProps<typeof DialogDescription>;

export function DrawerDescription({ className, ...props }: DrawerDescriptionProps) {
  return <DialogDescription className={twMerge("mt-1 text-sm text-gray-500", className)} {...props} />;
}
