import type {
  ClientSideTransactions as ElementsClientSideTransactions,
  ClientSideTransactionsOptions as ElementsClientSideTransactionsOptions,
} from "@msqd/lydia/Elements/Transactions";
import { useClientSideTransactions as elementsUseClientSideTransactions } from "@msqd/lydia/Elements/Transactions";

/** @deprecated Import from `@msqd/lydia/Elements/Transactions` (or the package root) instead. */
export type ClientSideTransactions = ElementsClientSideTransactions;
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` (or the package root) instead. */
export type ClientSideTransactionsOptions = ElementsClientSideTransactionsOptions;
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` (or the package root) instead. */
export const useClientSideTransactions = elementsUseClientSideTransactions;
export type { TransactionsListPageProps } from "./TransactionsListPage";
export { TransactionsListPage } from "./TransactionsListPage";
