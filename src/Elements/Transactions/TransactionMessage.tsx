import { contentPaddingClassName } from "@msqd/lydia/Components/Cards";
import { HeadersDisplay } from "@msqd/lydia/Components/Formatter";
import { Subheading } from "@msqd/lydia/Components/Typography/HeadingLevel";
import { Foldable } from "@msqd/lydia/Components/Utilities/Foldable";
import { formatFileSize } from "@msqd/lydia/Models/Formatting";
import { bodySize } from "@msqd/lydia/Models/Http/bodySize";
import type { HttpMessage } from "@msqd/lydia/Models/Transactions/types";
import { type ComponentProps, useMemo } from "react";
import { twMerge } from "tailwind-merge";
import { resolveBody } from "./Utils/bodyKind";
import { ContentRenderer } from "./Utils/ContentRenderer";

export interface TransactionMessageProps extends ComponentProps<"div"> {
  /** Section title, e.g. "Request" or "Response". */
  title: string;
  /** The HTTP message (headers + body) to display. */
  message: HttpMessage;
  /** Default open state for the foldable. */
  defaultOpen?: boolean;
  /** Maximum height for content display. */
  maxContentHeight?: number;
}

/**
 * Displays one HTTP message (request or response) — its headers and body — in a foldable section.
 */
export function TransactionMessage({
  title,
  message,
  defaultOpen = true,
  maxContentHeight = 384,
  className,
  ...props
}: TransactionMessageProps) {
  const { previewed } = useMemo(
    () =>
      resolveBody({
        content: message.body,
        contentType: message.contentType,
        mediaType: message.mediaType,
        source: message.source,
        headers: message.headers,
      }),
    [message],
  );

  const size = bodySize(message.size, undefined);

  return (
    <div className={twMerge(contentPaddingClassName, className)} {...props}>
      <Foldable title={title} defaultOpen={defaultOpen && !previewed}>
        <div className="space-y-4">
          <div>
            <Subheading className="text-sm font-medium text-gray-900 mb-2">Headers</Subheading>
            {/* A tab stop, so that a keyboard can scroll the box (WCAG 2.1.1). A group, not a region:
                two landmarks named alike would share a page. */}
            {/* biome-ignore lint/a11y/useSemanticElements: a named group on a scroll box, not a fieldset */}
            <div
              className="max-h-64 overflow-auto"
              aria-label={`${title} headers`}
              role="group"
              // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable-region-focusable (axe) needs the tab stop
              tabIndex={0}
            >
              <HeadersDisplay headers={message.headers} />
            </div>
          </div>

          {(message.body || message.source) && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <Subheading className="text-sm font-medium text-gray-900">Body</Subheading>
                {size !== undefined && <span className="text-xs text-gray-500">{formatFileSize(size)}</span>}
              </div>
              <ContentRenderer
                content={message.body}
                contentType={message.contentType}
                mediaType={message.mediaType}
                source={message.source}
                size={message.size}
                headers={message.headers}
                maxHeight={maxContentHeight}
              />
            </div>
          )}
        </div>
      </Foldable>
    </div>
  );
}
