import { JsonTreeView, type JsonTreeViewProps } from "@msqd/lydia/Components/Formatter";
import { twMerge } from "tailwind-merge";

export interface SystemSettingsProps extends Omit<JsonTreeViewProps, "data"> {
  /** Settings as the server sends them. Values render verbatim: masking is the consumer's job. */
  data: Record<string, unknown>;
}

/** The settings tree scrolls sideways inside its box, so a long value never widens the page. Whitespace in values is kept. */
export function SystemSettings({ data, className, ...props }: SystemSettingsProps) {
  return <JsonTreeView data={data} className={twMerge("overflow-x-auto whitespace-pre", className)} {...props} />;
}
