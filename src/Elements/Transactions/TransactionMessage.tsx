import { contentPaddingClassName } from "@msqd/lydia/Components/Cards";
import { HeadersDisplay } from "@msqd/lydia/Components/Formatter";
import { Subheading } from "@msqd/lydia/Components/Typography/HeadingLevel";
import { Foldable } from "@msqd/lydia/Components/Utilities/Foldable";
import { formatFileSize } from "@msqd/lydia/Models/Formatting";
import type { HttpHeader } from "@msqd/lydia/Models/Http/headers";
import type { HttpMessage } from "@msqd/lydia/Models/Transactions/types";
import type { ComponentProps } from "react";
import { twMerge } from "tailwind-merge";
import { useResolvedBody } from "./Utils/bodyKind";
import { ResolvedContent } from "./Utils/ContentRenderer";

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

/** The entries a diff can read: those with a string name. A value that is not a string reads as empty. */
function diffableHeaders(headers: HttpHeader[]): HttpHeader[] {
  return headers.flatMap((header) =>
    typeof header?.name === "string"
      ? [{ name: header.name, value: typeof header.value === "string" ? header.value : "" }]
      : [],
  );
}

/** What `HeadersDisplay` shows: a diff when the message carries a baseline, its headers as given otherwise. */
function headersDisplayProps({ headers, baselineHeaders }: HttpMessage) {
  if (!Array.isArray(headers) || !Array.isArray(baselineHeaders)) return { headers };
  return { headers: diffableHeaders(headers), baseline: diffableHeaders(baselineHeaders) };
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
  const body = useResolvedBody({
    content: message.body,
    contentType: message.contentType,
    mediaType: message.mediaType,
    source: message.source,
    headers: message.headers,
    size: message.size,
  });

  return (
    <div className={twMerge(contentPaddingClassName, className)} {...props}>
      <Foldable title={title} defaultOpen={defaultOpen && !body.previewed}>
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
              <HeadersDisplay {...headersDisplayProps(message)} />
            </div>
          </div>

          {(message.body || message.source) && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <Subheading className="text-sm font-medium text-gray-900">Body</Subheading>
                {body.size !== undefined && <span className="text-xs text-gray-500">{formatFileSize(body.size)}</span>}
              </div>
              <ResolvedContent
                body={body}
                content={message.body}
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
