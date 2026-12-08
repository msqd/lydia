import type {
  DownloadButtonProps as ElementsDownloadButtonProps,
  TransactionMessageProps as ElementsTransactionMessageProps,
  TransactionMetadataProps as ElementsTransactionMetadataProps,
} from "@msqd/lydia/Elements/Transactions";
import {
  DownloadButton as ElementsDownloadButton,
  TransactionMessage as ElementsTransactionMessage,
  TransactionMetadata as ElementsTransactionMetadata,
} from "@msqd/lydia/Elements/Transactions";

// Interfaces stay interfaces, so a consumer's augmentation through the old path still compiles (an alias would not
// merge) and stays flagged: an empty extending interface keeps the `@deprecated` tag, which a type-only
// re-export (`export type { X } from`) would lose.
// An augmentation through this old path merges into the deprecated subinterface only. It does not reach the
// props the component reads: augment `@msqd/lydia/Elements/Transactions` for that.
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export interface DownloadButtonProps extends ElementsDownloadButtonProps {}
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export const DownloadButton = ElementsDownloadButton;
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export interface TransactionMessageProps extends ElementsTransactionMessageProps {}
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export const TransactionMessage = ElementsTransactionMessage;
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export interface TransactionMetadataProps extends ElementsTransactionMetadataProps {}
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export const TransactionMetadata = ElementsTransactionMetadata;
