import { NoSymbolIcon } from "@heroicons/react/20/solid";
import { Badge } from "@msqd/lydia/Components/Badges";
import { CacheIndicator } from "@msqd/lydia/Elements/Http";
import { TpdexBadge } from "@msqd/lydia/Elements/Tpdex/TpdexBadge";
import { formatDuration, isValidAmount } from "@msqd/lydia/Models/Formatting";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";

/**
 * What a transaction's `TpdexBadge` is given: its measured score, and the duration an estimate can be made from.
 * `null` when there is neither, so that no grade is made up: an abandoned transaction never finished, so nothing
 * is estimated for it.
 */
export function tpdexReading({ status, responseTime, tpdex }: Transaction) {
  const score = tpdex ?? undefined;
  const estimableFrom = status !== "Abandoned" && isValidAmount(responseTime) ? responseTime : undefined;

  return score === undefined && estimableFrom === undefined ? null : { score, responseTime: estimableFrom };
}

/**
 * What stands for a transaction's duration: the "Abandoned" badge for one that never finished, else the duration
 * written by `formatDuration`, else a dash announced as "No duration".
 */
export function DurationValue({ transaction }: { transaction: Transaction }) {
  if (transaction.status === "Abandoned") {
    return (
      <Badge className="gap-1">
        <NoSymbolIcon className="size-4 text-gray-500" aria-hidden="true" />
        Abandoned
      </Badge>
    );
  }

  if (!isValidAmount(transaction.responseTime)) {
    return (
      <span className="text-sm" role="img" aria-label="No duration">
        —
      </span>
    );
  }

  return <span className="text-sm">{formatDuration(transaction.responseTime)}</span>;
}

/**
 * A transaction's duration with its TPDEX badge and cache indicator. Shared by the list and the detail.
 */
export function DurationDisplay({ transaction }: { transaction: Transaction }) {
  const reading = tpdexReading(transaction);

  return (
    <div className="flex gap-x-1 items-center font-normal">
      {reading && <TpdexBadge {...reading} />}
      <DurationValue transaction={transaction} />
      <CacheIndicator cacheStatus={transaction.cacheStatus} cached={transaction.cached} size="sm" />
    </div>
  );
}
