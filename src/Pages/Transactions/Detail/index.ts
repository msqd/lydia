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

/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export type BodyPreviewProps = ElementsBodyPreviewProps;
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export const BodyPreview = ElementsBodyPreview;
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export type ContentRendererProps = ElementsContentRendererProps;
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export type ContentSource = ElementsContentSource;
/** @deprecated Import from `@msqd/lydia/Elements/Transactions` instead. */
export const ContentRenderer = ElementsContentRenderer;
