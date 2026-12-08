import { TransactionDetail, type TransactionDetailProps } from "@msqd/lydia/Elements/Transactions";

export type TransactionsDetailPageProps = TransactionDetailProps;

export function TransactionsDetailPage(props: TransactionsDetailPageProps) {
  return <TransactionDetail {...props} />;
}
