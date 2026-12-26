import { NoSymbolIcon } from "@heroicons/react/20/solid";
import { Badge } from "@msqd/lydia/Components/Badges";
import { CacheIndicator } from "@msqd/lydia/Elements/Http";
import { NoValue } from "@msqd/lydia/Elements/NoValue";
import { TpdexBadge } from "@msqd/lydia/Elements/Tpdex/TpdexBadge";
import { formatDuration, isValidAmount } from "@msqd/lydia/Models/Formatting";
import { tpdexOf } from "@msqd/lydia/Models/Transactions/fields";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";

/**
 * How long a transaction took, in milliseconds. `undefined` when it has no duration to show or to reckon from: an
 * abandoned transaction never finished, whatever its `responseTime`.
 */
export function recordedDuration({ status, responseTime }: Transaction) {
  return status !== "Abandoned" && isValidAmount(responseTime) ? responseTime : undefined;
}

/**
 * What a transaction's `TpdexBadge` is given: its measured score, and the duration an estimate can be made from.
 * `null` when there is neither, so that no grade is made up: an abandoned transaction never finished, so nothing
 * is estimated for it.
 */
export function tpdexReading(transaction: Transaction) {
  const score = tpdexOf(transaction.tpdex);
  const estimableFrom = recordedDuration(transaction);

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

  const duration = recordedDuration(transaction);

  if (duration === undefined) {
    return <NoValue label="No duration" />;
  }

  return <span className="text-sm">{formatDuration(duration)}</span>;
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
