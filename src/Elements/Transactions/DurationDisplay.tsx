import { CacheIndicator } from "@msqd/lydia/Elements/Http";
import { TpdexBadge } from "@msqd/lydia/Elements/Tpdex/TpdexBadge";
import { formatDuration } from "@msqd/lydia/Models/Formatting";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";

/**
 * A transaction's duration with its TPDEX badge and cache indicator, the duration written by `formatDuration`.
 * Shared by the list and the detail.
 */
export function DurationDisplay({ transaction }: { transaction: Transaction }) {
  return (
    <div className="flex gap-x-1 items-center font-normal">
      <TpdexBadge score={transaction.tpdex} responseTime={transaction.responseTime} />
      <span className="text-sm">{formatDuration(transaction.responseTime)}</span>
      <CacheIndicator cacheStatus={transaction.cacheStatus} cached={transaction.cached} size="sm" />
    </div>
  );
}
