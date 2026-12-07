import { JsonTreeView, type JsonTreeViewProps } from "@msqd/lydia/Components/Formatter";
import { twMerge } from "tailwind-merge";

export interface SystemSettingsProps extends Omit<JsonTreeViewProps, "data"> {
  /**
   * Settings as plain JSON values. Every value appears as given, and the tree walks an object's own keys: `toJSON` and
   * `toString` are not applied. Masking is the consumer's job: replace the value itself (`"****"`), not a wrapper.
   */
  data: Record<string, unknown>;
}

/** The settings tree scrolls sideways inside its box, so a long value never widens the page. Whitespace in values is kept. */
export function SystemSettings({ data, className, ...props }: SystemSettingsProps) {
  return <JsonTreeView data={data} className={twMerge("overflow-x-auto whitespace-pre", className)} {...props} />;
}
