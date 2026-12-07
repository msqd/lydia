import { CacheIndicator } from "@msqd/lydia/Elements/Http";
import { TpdexBadge } from "@msqd/lydia/Elements/Tpdex/TpdexBadge";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";

export const formatDuration = (milliseconds: number) =>
  milliseconds < 1000 ? `${milliseconds}ms` : `${(milliseconds / 1000).toFixed(1)}s`;

/**
 * A transaction's duration with its TPDEX badge and cache indicator: `120ms` below a second,
 * `1.2s` from there. Shared by the list and the detail.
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
