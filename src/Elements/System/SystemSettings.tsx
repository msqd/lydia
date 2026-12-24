import { JsonTreeView, type JsonTreeViewProps } from "@msqd/lydia/Components/Formatter";
import { twMerge } from "tailwind-merge";

export interface SystemSettingsProps extends Omit<JsonTreeViewProps, "data"> {
  /**
   * Settings as plain JSON values. They appear as given, so mask a secret by replacing the value itself (`"****"`): a
   * wrapper redacting through `toJSON` or `toString` is not applied.
   */
  data: Record<string, unknown>;
}

/** The settings tree scrolls sideways inside its box, so a long value never widens the page. Whitespace in values is kept. */
export function SystemSettings({ data, className, ...props }: SystemSettingsProps) {
  return <JsonTreeView data={data} className={twMerge("overflow-x-auto whitespace-pre", className)} {...props} />;
}
