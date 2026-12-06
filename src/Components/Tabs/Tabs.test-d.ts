import type { TabChangeDetails, TabChangeSource, TabsProps } from "./index";

/**
 * `onChange` is always called with its details by `Tabs`, but both sides stay compatible with the
 * one-argument form: a wrapper may call the prop with the index alone, a handler may take the index alone.
 * Checked by the compiler (`pnpm types`).
 */
declare const props: TabsProps;
props.onChange?.(1);
props.onChange?.(1, { source: "select" });

const indexOnly: TabsProps["onChange"] = (index: number) => void index;
indexOnly satisfies TabsProps["onChange"];

declare const source: TabChangeSource;
source satisfies TabChangeDetails["source"];
