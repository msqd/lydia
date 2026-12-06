import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import type { ComponentProps, FunctionComponent } from "react";
import { twMerge } from "tailwind-merge";
import { Button } from "../Buttons";
import { Card } from "../Cards";
import { DefaultLink, type LinkComponentType } from "../Navigation";
import { H1, P } from "../Typography";

export interface ErrorFallbackProps extends Omit<ComponentProps<"div">, "children"> {
  /**
   * What the boundary caught. Anything can be thrown, so it is not assumed to be an `Error`.
   */
  error: unknown;

  /**
   * Clears the boundary so it renders its children again. Same name and role as in `react-error-boundary`'s
   * `FallbackProps`, so this component is a drop-in `FallbackComponent`.
   */
  resetErrorBoundary: (...args: unknown[]) => void;

  /**
   * Renders the "Home" link, so that it goes through the consumer's router.
   */
  linkComponent?: LinkComponentType;

  /**
   * Where the "Home" link goes.
   */
  homeHref?: string;

  /**
   * Adds a "Report" button calling this with the error. Without it, no such button.
   */
  onReport?: (error: unknown) => void;

  /**
   * Shows the stack trace, which is not for every audience.
   */
  showDetails?: boolean;
}

const homeLinkClassName =
  "rounded-sm px-2.5 py-1.5 text-sm font-semibold shadow-xs bg-white text-gray-900 hover:bg-gray-50 ring-1 ring-inset ring-gray-300 " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900";

const describeError = (error: unknown): string =>
  error instanceof Error ? (error.stack ?? `${error.name}: ${error.message}`) : String(error);

/**
 * The fallback of an error boundary: says that something failed and offers to try again, go home or report it.
 */
export const ErrorFallback: FunctionComponent<ErrorFallbackProps> = ({
  error,
  resetErrorBoundary,
  linkComponent: Link = DefaultLink,
  homeHref = "/",
  onReport,
  showDetails = false,
  className,
  ...moreProps
}) => (
  <div className={twMerge("flex min-h-full items-center justify-center bg-gray-50 p-4", className)} {...moreProps}>
    <Card className="w-full max-w-lg" role="alert">
      <div className="flex flex-col items-center gap-2 text-center">
        <ExclamationTriangleIcon className="size-10 text-amber-600" aria-hidden="true" />
        <H1 className="pb-0 text-xl">Something went wrong</H1>
        <P className="text-gray-700">An unexpected error stopped this page from displaying. You can try again.</P>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Button onClick={() => resetErrorBoundary()}>Try again</Button>
          <Link href={homeHref} className={homeLinkClassName}>
            Home
          </Link>
          {onReport && (
            <Button variant="secondary" onClick={() => onReport(error)}>
              Report
            </Button>
          )}
        </div>
      </div>
      {showDetails && (
        // Focusable so that keyboard users can scroll it (axe scrollable-region-focusable).
        <pre
          tabIndex={0}
          aria-label="Error details"
          className="mt-6 max-h-48 overflow-auto rounded-sm bg-gray-100 p-3 text-left font-mono text-xs text-gray-800"
        >
          {describeError(error)}
        </pre>
      )}
    </Card>
  </div>
);
