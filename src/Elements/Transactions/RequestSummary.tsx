import { RequestMethodBadge } from "@msqd/lydia/Elements/Http";
import { splitRequestTarget } from "@msqd/lydia/Models/Http/requestTarget";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";

/**
 * A transaction's request on one line: method, API name, path and query. Shared by the list and
 * the detail. `stackable` is for a list whose rows stack under 1024 px of `@container/transactions`:
 * the path and the query then take up to two lines of their own.
 */
export function RequestSummary({ transaction, stackable }: { transaction: Transaction; stackable?: boolean }) {
  const { path, query: queryString } = splitRequestTarget(transaction.url);

  const target = (
    <>
      <span
        className={
          stackable
            ? "text-gray-500 font-mono text-xs ml-1 @max-[1024px]/transactions:ml-0"
            : "text-gray-500 font-mono text-xs ml-1"
        }
        title={transaction.url}
      >
        {path}
      </span>
      {queryString && (
        <span className="text-gray-500 font-mono text-xs" title={transaction.url}>
          {queryString}
        </span>
      )}
    </>
  );

  return (
    <span className="font-normal">
      <RequestMethodBadge method={transaction.method} />
      {transaction.apiName && (
        <span
          className={
            stackable
              ? "inline-flex items-center bg-gray-50 px-1 ml-2 py-0.5 text-xs font-medium text-gray-700 ring-1 ring-inset ring-gray-600/20 @max-[1024px]/transactions:break-all"
              : "inline-flex items-center bg-gray-50 px-1 ml-2 py-0.5 text-xs font-medium text-gray-700 ring-1 ring-inset ring-gray-600/20"
          }
        >
          {transaction.apiName}
        </span>
      )}
      {stackable ? (
        <span className="@max-[1024px]/transactions:mt-2 @max-[1024px]/transactions:line-clamp-2 @max-[1024px]/transactions:break-all @max-[1024px]/transactions:text-xs @max-[1024px]/transactions:font-mono">
          {target}
        </span>
      ) : (
        target
      )}
    </span>
  );
}
