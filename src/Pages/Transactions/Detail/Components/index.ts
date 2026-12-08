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

// Interfaces stay interfaces, so a consumer's declaration merging keeps merging. A type-only re-export
// (`export type { X } from`) would resolve to the original declaration and lose the `@deprecated` tag,
// hence an empty extending interface.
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
