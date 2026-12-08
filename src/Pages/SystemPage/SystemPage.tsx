import { getTabPanelProps, Tabs } from "@msqd/lydia/Components/Tabs";
import { H2, HeadingLevel, P, Section } from "@msqd/lydia/Components/Typography";
import {
  NetworkMap,
  type NetworkTopology,
  SystemDependencies,
  type SystemDependency,
  SystemSettings,
  SystemStorage,
  type SystemStorageProps,
} from "@msqd/lydia/Elements/System";
import { type ComponentProps, type KeyboardEvent, type MouseEvent, type ReactNode, useId, useState } from "react";

export type SystemTab = "topology" | "settings" | "storage" | "dependencies";

export interface SystemPageProps extends ComponentProps<"div"> {
  /** Network topology to render in the architecture map. */
  topology: NetworkTopology;
  /** Settings tree. The settings tab is not rendered without it. */
  settings?: Record<string, unknown>;
  /** Storage backend and its counts. The storage tab is not rendered without it. */
  storage?: Pick<SystemStorageProps, "backend" | "url" | "counts">;
  /** Installed packages. The dependencies tab is not rendered without it. */
  dependencies?: SystemDependency[];
  /** Selected tab; the page selects by itself when omitted. A tab that is not rendered selects the first one. */
  selectedTab?: SystemTab;
  onSelectTab?: (tab: SystemTab) => void;
  className?: string;
}

interface TabView {
  value: SystemTab;
  name: string;
  content: ReactNode;
}

/**
 * The system page: the topology map, and the settings, storage and dependencies views as tabs.
 *
 * Only the selected view is rendered. Switching tabs unmounts the others, so coming back to the topology drops the
 * circuit breaker edits made in `NetworkMap`, and coming back to the settings drops the rows revealed by "Show more"
 * and collapses the settings tree back to its default depth.
 *
 * Every value the page receives appears in it, as given or formatted (the proxy implementation is upper-cased, failure
 * rates are rounded, a breaker status is an icon), and stays in the DOM even when it is cut visually. Likely carriers of
 * a secret: an endpoint `url`, an entrypoint `path`, a dependency `version`, `storage.url` and the `settings` tree. The
 * consumer masks them (passwords, tokens) before passing them. `settings` are plain JSON values: masking replaces the
 * value itself (`"****"`), a wrapper redacting through `toJSON` or `toString` is not applied.
 *
 * A connection whose node is missing is skipped, with `Missing node for connection: <from> -> <to>` in the console.
 */
export function SystemPage({
  topology,
  settings,
  storage,
  dependencies,
  selectedTab,
  onSelectTab,
  className = "",
  ...props
}: SystemPageProps) {
  const idPrefix = useId();
  const [internalTab, setInternalTab] = useState<SystemTab>("topology");

  const views: TabView[] = [
    {
      value: "topology",
      name: "Topology",
      content: (
        <>
          <P className="text-gray-600 mb-6">
            Network topology showing traffic flow from ingresses through proxies to endpoints.
          </P>
          <HeadingLevel level={2}>
            <NetworkMap topology={topology} />
          </HeadingLevel>
        </>
      ),
    },
  ];
  if (settings) views.push({ value: "settings", name: "Settings", content: <SystemSettings data={settings} /> });
  if (storage) views.push({ value: "storage", name: "Storage", content: <SystemStorage {...storage} /> });
  if (dependencies) {
    views.push({
      value: "dependencies",
      name: "Dependencies",
      content: <SystemDependencies dependencies={dependencies} />,
    });
  }

  const requested = selectedTab ?? internalTab;
  const selectedIndex = Math.max(
    0,
    views.findIndex((view) => view.value === requested),
  );
  const selectedView = views[selectedIndex];

  const select = (index: number) => {
    const { value } = views[index];
    setInternalTab(value);
    onSelectTab?.(value);
  };

  // Headless UI reports no change when the tab shown as fallback is activated: report it here,
  // so that the requested tab, hidden for now, does not come back against the user's choice.
  const isFallback = requested !== selectedView.value;
  const reportFallback = (event: MouseEvent | KeyboardEvent) => {
    if (isFallback && (event.target as Element).closest('[role="tab"][aria-selected="true"]')) select(selectedIndex);
  };
  const tabbed = views.length > 1;

  return (
    <div className={`space-y-6 ${className}`} {...props}>
      <Section>
        {tabbed ? (
          <div className="mb-6 flex flex-col gap-4 border-b border-gray-200 sm:flex-row sm:items-end sm:justify-between">
            <H2 className="sm:pb-4">System Architecture</H2>
            <Tabs
              tabs={views.map(({ value, name }) => ({ id: value, name }))}
              idPrefix={idPrefix}
              aria-label="System views"
              selectLabel="System views"
              selectedIndex={selectedIndex}
              onChange={select}
              onClick={reportFallback}
              onKeyDownCapture={(event: KeyboardEvent) =>
                (event.key === "Enter" || event.key === " ") && reportFallback(event)
              }
              className="mx-0 w-full max-w-none sm:w-auto"
              tabListClassName="w-auto justify-end border-b-0 space-x-2"
            />
          </div>
        ) : (
          <H2>System Architecture</H2>
        )}
        {tabbed ? (
          <div {...getTabPanelProps(idPrefix, selectedView.value)}>{selectedView.content}</div>
        ) : (
          selectedView.content
        )}
      </Section>
    </div>
  );
}
