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

// Interfaces stay interfaces, so a consumer's declaration merging keeps merging. A type-only re-export
// (`export type { X } from`) would resolve to the original declaration and lose the `@deprecated` tag,
// hence an empty extending interface.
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
