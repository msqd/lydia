import { TransactionDetail, type TransactionDetailProps } from "@msqd/lydia/Elements/Transactions";

export interface TransactionsDetailPageProps extends TransactionDetailProps {}

export function TransactionsDetailPage(props: TransactionsDetailPageProps) {
  return <TransactionDetail {...props} />;
}
