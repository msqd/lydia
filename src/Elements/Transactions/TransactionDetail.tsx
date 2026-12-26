import { contentPaddingClassName } from "@msqd/lydia/Components/Cards";
import { Foldable } from "@msqd/lydia/Components/Utilities/Foldable";
import type { DetailedTransaction } from "@msqd/lydia/Models/Transactions/types";
import type { ComponentProps } from "react";
import { twMerge } from "tailwind-merge";
import { TransactionMessage } from "./TransactionMessage";
import { TransactionMetadata } from "./TransactionMetadata";

export interface TransactionDetailProps extends ComponentProps<"div"> {
  className?: string;
  /** The detailed transaction to display. */
  transaction: DetailedTransaction;
}

/** One transaction in full: its metadata, then its request and its response. It has no title of its own. */
export function TransactionDetail({ className, transaction, ...props }: TransactionDetailProps) {
  const { response } = transaction;

  return (
    <div className={twMerge("h-full", className)} {...props}>
      <div className="h-full divide-y divide-gray-100 overflow-hidden">
        <TransactionMetadata transaction={transaction} tags={transaction.tags} defaultOpen={false} />
        <TransactionMessage title="Request" message={transaction.request} defaultOpen={true} />
        {typeof response === "object" && response !== null && !Array.isArray(response) ? (
          <TransactionMessage title="Response" message={response} defaultOpen={true} />
        ) : (
          <div className={contentPaddingClassName}>
            <Foldable title="Response" defaultOpen={true}>
              <p className="text-sm text-gray-500">
                {transaction.status === "Pending" ? "No response yet." : "No response was recorded."}
              </p>
            </Foldable>
          </div>
        )}
      </div>
    </div>
  );
}
