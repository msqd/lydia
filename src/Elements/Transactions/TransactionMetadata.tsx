import { ArrowRightIcon, ClipboardDocumentIcon } from "@heroicons/react/24/outline";
import { Badge } from "@msqd/lydia/Components/Badges";
import { Button } from "@msqd/lydia/Components/Buttons";
import { contentPaddingClassName } from "@msqd/lydia/Components/Cards";
import { ProportionBar } from "@msqd/lydia/Components/DataTable/ProportionBar";
import { useCopyToClipboard } from "@msqd/lydia/Components/Toast/useCopyToClipboard";
import { Foldable } from "@msqd/lydia/Components/Utilities/Foldable";
import { CacheBadge, RequestMethodBadge, ResponseStatusBadge } from "@msqd/lydia/Elements/Http";
import { TpdexBadge } from "@msqd/lydia/Elements/Tpdex/TpdexBadge";
import {
  DurationDisplay,
  DurationValue,
  recordedDuration,
  tpdexReading,
} from "@msqd/lydia/Elements/Transactions/DurationDisplay";
import { RequestSummary } from "@msqd/lydia/Elements/Transactions/RequestSummary";
import { formatDateTime, formatDuration, isValidAmount } from "@msqd/lydia/Models/Formatting";
import { nonBlank } from "@msqd/lydia/Models/Http/nonBlank";
import { effectiveCacheStatus, tagEntriesOf } from "@msqd/lydia/Models/Transactions/encoding";
import { statusCodeOf } from "@msqd/lydia/Models/Transactions/fields";
import type { DetailedTransaction } from "@msqd/lydia/Models/Transactions/types";
import type { ComponentProps } from "react";
import { twMerge } from "tailwind-merge";

const copyMessages = {
  copied: () => ({ title: "Copied", message: "Transaction URL copied to clipboard" }),
  notCopied: (text: string) => ({ title: "Transaction URL not copied", message: `Copy it by hand: ${text}` }),
};

/**
 * The time to first byte, under the duration it is a part of: its share of it as a bar, then in words. Nothing when none
 * was recorded, and no bar when there is no share to draw.
 */
function TimeToFirstByte({ transaction }: { transaction: DetailedTransaction }) {
  const { ttfb } = transaction;
  if (!isValidAmount(ttfb)) return null;

  const duration = recordedDuration(transaction);

  return (
    <div className="mt-1">
      {duration !== undefined && duration > 0 && ttfb <= duration && (
        // A `max` of 0 draws an empty bar, where a value of 0 would draw the bar's smallest mark.
        <ProportionBar className="h-1 w-48 max-w-full" value={ttfb} max={ttfb === 0 ? 0 : duration} />
      )}
      <div className="mt-1 text-sm text-gray-500">{formatDuration(ttfb)} to first byte</div>
    </div>
  );
}

export interface TransactionMetadataProps extends ComponentProps<"div"> {
  /**
   * Transaction data
   */
  transaction: DetailedTransaction;
  /**
   * Tags to display
   */
  tags?: Record<string, string> | null;
  /**
   * Default open state for the foldable
   */
  defaultOpen?: boolean;
}

/**
 * Component that displays transaction metadata in a foldable section
 * Includes URL, status, timing, client info, and tags
 */
export function TransactionMetadata({
  transaction,
  tags,
  defaultOpen = false,
  className,
  ...props
}: TransactionMetadataProps) {
  const copy = useCopyToClipboard(copyMessages);
  const formattedDate = formatDateTime(transaction.timestamp);
  const reading = tpdexReading(transaction);
  const tagEntries = tagEntriesOf(tags);
  const statusCode = statusCodeOf(transaction.httpResponseStatusCode);
  const client = nonBlank(transaction.client);
  const userAgent = nonBlank(transaction.userAgentOriginal);
  const peerAddress = nonBlank(transaction.networkPeerAddress);

  return (
    <div className={twMerge(contentPaddingClassName, className)} {...props}>
      <Foldable
        title={
          // On a phone the request takes the first line, its path cut to fit, and the outcome wraps below it.
          <div className="flex gap-x-1 items-center max-sm:flex-wrap max-sm:gap-y-2">
            <span className="contents max-sm:block max-sm:w-full max-sm:truncate">
              <RequestSummary transaction={transaction} />
            </span>
            {statusCode !== undefined && (
              <>
                <ArrowRightIcon data-testid="status-arrow" className="h-4 w-4 text-gray-400 mx-1 max-sm:hidden" />
                <span className="font-normal">
                  <ResponseStatusBadge statusCode={statusCode} />
                </span>
              </>
            )}
            <div className="flex-1 max-sm:hidden" />
            <DurationDisplay transaction={transaction} />
          </div>
        }
        defaultOpen={defaultOpen}
      >
        <div className="space-y-4">
          {/* URL and Copy Button */}
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-md">
            <div className="flex items-center space-x-3">
              <RequestMethodBadge method={transaction.httpRequestMethod} />
              <span className="font-mono text-sm text-gray-900 break-all">{transaction.url}</span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => copy(`${transaction.httpRequestMethod} ${transaction.url}`)}
              className="flex items-center space-x-1 flex-shrink-0"
            >
              <ClipboardDocumentIcon className="h-4 w-4" />
              <span>Copy</span>
            </Button>
          </div>

          {/* Transaction Details Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <div className="text-sm font-medium text-gray-500">Status</div>
              <div className="mt-1">
                <ResponseStatusBadge statusCode={transaction.httpResponseStatusCode} />
              </div>
            </div>
            <div>
              <div className="text-sm font-medium text-gray-500">Duration</div>
              <div className="mt-1 text-sm text-gray-900">
                <DurationValue transaction={transaction} />
              </div>
              {transaction.status === "Abandoned" && (
                <div className="mt-1 text-sm text-gray-500">No end was recorded for this transaction.</div>
              )}
              <TimeToFirstByte transaction={transaction} />
            </div>
            {reading && (
              <div>
                <div className="text-sm font-medium text-gray-500">TPDEX</div>
                <div className="mt-1">
                  <TpdexBadge {...reading} showScore={true} />
                </div>
              </div>
            )}
            {effectiveCacheStatus(transaction) !== "unknown" && (
              <div>
                <div className="text-sm font-medium text-gray-500">Cache Status</div>
                <div className="mt-1">
                  <CacheBadge cacheStatus={transaction.cacheStatus} cached={transaction.cached} />
                </div>
              </div>
            )}
            {client && (
              <div>
                <div className="text-sm font-medium text-gray-500">Client</div>
                <div className="mt-1 text-sm text-gray-900">{client}</div>
              </div>
            )}
            <div>
              <div className="text-sm font-medium text-gray-500">Created</div>
              <div className="mt-1 text-sm text-gray-900">{formattedDate}</div>
            </div>
            {userAgent && (
              <div>
                <div className="text-sm font-medium text-gray-500">User Agent</div>
                <div className="mt-1 text-sm text-gray-900 font-mono truncate" title={userAgent}>
                  {userAgent}
                </div>
              </div>
            )}
          </div>

          {peerAddress && (
            <div>
              <div className="text-sm font-medium text-gray-500">Peer Address</div>
              <div className="mt-1 text-sm text-gray-900 font-mono">{peerAddress}</div>
            </div>
          )}

          {/* Tags */}
          {tagEntries.length > 0 && (
            <div>
              <div className="text-sm font-medium text-gray-500 mb-2">Tags</div>
              <div className="flex flex-wrap gap-2">
                {tagEntries.map(([tag, value]) => (
                  <Badge key={tag} color="blue">
                    {tag}={value}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </Foldable>
    </div>
  );
}
