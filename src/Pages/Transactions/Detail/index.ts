import type {
  BodyPreviewProps as ElementsBodyPreviewProps,
  ContentRendererProps as ElementsContentRendererProps,
  ContentSource as ElementsContentSource,
} from "@msqd/lydia/Elements/Transactions";
import {
  BodyPreview as ElementsBodyPreview,
  ContentRenderer as ElementsContentRenderer,
} from "@msqd/lydia/Elements/Transactions";

export type { TransactionsDetailPageProps } from "./TransactionsDetailPage";
export { TransactionsDetailPage } from "./TransactionsDetailPage";

// Interfaces stay interfaces, so a consumer's augmentation through the old path still compiles (an alias would not
// merge) and stays flagged: an empty extending interface keeps the `@deprecated` tag, which a type-only
// re-export (`export type { X } from`) would lose.
// An augmentation through this old path merges into the deprecated subinterface only. It does not reach the
// props the component reads: augment `@msqd/lydia/Elements/Transactions` for that.
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export interface BodyPreviewProps extends ElementsBodyPreviewProps {}
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export const BodyPreview = ElementsBodyPreview;
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export interface ContentRendererProps extends ElementsContentRendererProps {}
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export interface ContentSource extends ElementsContentSource {}
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export const ContentRenderer = ElementsContentRenderer;
