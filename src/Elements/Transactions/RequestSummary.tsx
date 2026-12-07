import { RequestMethodBadge } from "@msqd/lydia/Elements/Http";
import { splitRequestTarget } from "@msqd/lydia/Models/Http/requestTarget";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";

/**
 * A transaction's request on one line: method, API name, path and query. Shared by the list and
 * the detail.
 */
export function RequestSummary({ transaction }: { transaction: Transaction }) {
  const { path, query: queryString } = splitRequestTarget(transaction.url);

  return (
    <span className="font-normal">
      <RequestMethodBadge method={transaction.method} />
      {transaction.apiName && (
        <span className="inline-flex items-center bg-gray-50 px-1 ml-2 py-0.5 text-xs font-medium text-gray-700 ring-1 ring-inset ring-gray-600/20">
          {transaction.apiName}
        </span>
      )}
      <span className="text-gray-500 font-mono text-xs ml-1" title={transaction.url}>
        {path}
      </span>
      {queryString && (
        <span className="text-gray-500 font-mono text-xs" title={transaction.url}>
          {queryString}
        </span>
      )}
    </span>
  );
}
